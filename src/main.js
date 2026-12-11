/**
 * main.js - Puppet Soccer 2026 core loop/state.
 * Owned by Iceman (core/physics). Integrates renderer/players/powerups/audio.
 */
import { W, H, FIELD, GOAL, GRAVITY, BALL_RADIUS, HEAD_RADIUS, clamp, rand, circleCircle, resolveCircleCircle, resolveCircleSegment, stepBall, stepPuppet } from './physics.js';
import { TEAMS, TEAM_LIST, getTeam } from './players.js';
import { SFX } from './audio.js';
import { createCoin, spawnRandomPowerup, stepPickup, applyPowerup, drawGumTrap } from './powerups.js';
import { render, getTeamCardRects, getUpgradeRects, getMenuButtons, upgradeCost } from './renderer.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sfx = new SFX();

// ---------------- Input ----------------
const keys = new Set();
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k) || e.code === 'Space') e.preventDefault();
  sfx.ensure();

  if (k === 'p' || k === 'escape') {
    if (game.state === 'PLAYING') game.state = 'PAUSED';
    else if (game.state === 'PAUSED') game.state = 'PLAYING';
  }
  if (k === 'm' && (game.state === 'PAUSED' || game.state === 'MATCH_END')) {
    goMenu();
  }
  if (k === 'enter') handleEnter();
  if (k === 'r' && game.state === 'MATCH_END') rematch();
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

// touch buttons
const touch = { left:false, right:false, jump:false, kick:false };
function bindTouchBtn(id, prop) {
  const el = document.getElementById(id);
  if (!el) return;
  const on = (v) => (ev) => { ev.preventDefault(); touch[prop] = v; el.classList.toggle('pressed', v); sfx.ensure(); };
  el.addEventListener('pointerdown', on(true));
  el.addEventListener('pointerup', on(false));
  el.addEventListener('pointerleave', on(false));
  el.addEventListener('pointercancel', on(false));
}
bindTouchBtn('btn-left', 'left');
bindTouchBtn('btn-right', 'right');
bindTouchBtn('btn-jump', 'jump');
bindTouchBtn('btn-kick', 'kick');

function isTouchDevice() {
  return matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
}
function updateTouchVisibility() {
  const el = document.getElementById('touch-controls');
  el.classList.toggle('visible', isTouchDevice() && (game.state === 'PLAYING' || game.state === 'GOAL'));
}
window.addEventListener('resize', updateTouchVisibility);

// ---------------- Profile / persistence ----------------
const STORAGE_KEY = 'puppet_soccer_2026_profile_v1';
function loadProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { coins: 0, selectedTeam: 'argentina', upgrades: { shot: 0, jump: 0, speed: 0 } };
}
function saveProfile() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(game.profile)); } catch {}
}

// ---------------- Game state ----------------
const game = {
  state: 'MENU', // MENU | PLAYING | GOAL | MATCH_END | PAUSED | TOURNAMENT_BRACKET
  timeLeft: 90,
  score: [0, 0],
  players: [],
  ball: null,
  pickups: [],
  gumTraps: [],
  particles: [],
  floaters: [],
  goalNetDeform: { left: 0, right: 0 },
  goalMods: { left: { heightMul: 1, timer: 0 }, right: { heightMul: 1, timer: 0 } },
  tournament: null,
  profile: loadProfile(),
  teams: TEAM_LIST,
  sfx,
  _timers: [],
  _disposed: false,
  lastTick: 0,
  accumulator: 0
};
window.game = game; // debug

function resetTransient() {
  game._timers.forEach(clearTimeout);
  game._timers = [];
  game.pickups = [];
  game.gumTraps = [];
  game.particles = [];
  game.floaters = [];
  game.goalNetDeform = { left: 0, right: 0 };
  game.goalMods = { left: { heightMul: 1, timer: 0 }, right: { heightMul: 1, timer: 0 } };
}

function makePlayer(teamId, side) {
  const team = getTeam(teamId);
  const isLeft = side === 'left';
  const up = game.profile.upgrades;
  // base stats blended with team identity; upgrades only for human player
  const base = { shot: 1, jump: 1, speed: 1 };
  const upgradeBonus = side === 'left' ? {
    shot: 1 + up.shot * 0.07,
    jump: 1 + up.jump * 0.06,
    speed: 1 + up.speed * 0.06
  } : { shot: 1, jump: 1, speed: 1 };
  const statsMod = {
    shot: base.shot * (team.stats.shot || 1) * upgradeBonus.shot,
    jump: base.jump * (team.stats.jump || 1) * upgradeBonus.jump,
    speed: base.speed * (team.stats.speed || 1) * upgradeBonus.speed
  };
  return {
    id: side,
    side,
    team,
    x: isLeft ? FIELD.left + 180 : FIELD.right - 180,
    y: FIELD.groundY - 120,
    vx: 0, vy: 0,
    r: HEAD_RADIUS,
    facing: isLeft ? 1 : -1,
    onGround: true,
    kicking: false,
    kickTimer: 0,
    kickCooldown: 0,
    bootAngle: 0,
    frozen: 0,
    gummed: 0,
    slimed: 0,
    springed: 0,
    blink: 0,
    blinkTimer: rand(1, 2.5),
    squash: 1,
    statsMod,
    isAI: side === 'right',
    ai: { think: 0, dir: 0, jump: false, kick: false }
  };
}

function makeBall() {
  return { x: FIELD.centerX, y: FIELD.groundY - 220, vx: rand(-80,80), vy: 0, r: BALL_RADIUS, angle: 0, fireball: 0, lastTouchedBy: null, mass: 0.45 };
}

function startMatch(teamA, teamB, tournamentMode = false) {
  resetTransient();
  game.score = [0, 0];
  game.timeLeft = 90;
  game.players = [makePlayer(teamA, 'left'), makePlayer(teamB, 'right')];
  game.ball = makeBall();
  game.state = 'PLAYING';
  game.matchInfo = { teamA, teamB, tournamentMode };
  game.spawnTimers = { coin: 1.5, power: 4.0 };
  updateTouchVisibility();
  sfx.play('whistle');
}

function goMenu() {
  resetTransient();
  game.state = 'MENU';
  game.tournament = null;
  updateTouchVisibility();
}

function rematch() {
  if (game.matchInfo) startMatch(game.matchInfo.teamA, game.matchInfo.teamB, game.matchInfo.tournamentMode);
  else goMenu();
}

function handleEnter() {
  if (game.state === 'MENU') {
    // default quick match
    startQuickMatch();
  } else if (game.state === 'MATCH_END') {
    if (game.tournament && game.tournament.active) advanceTournament();
    else goMenu();
  } else if (game.state === 'TOURNAMENT_BRACKET') {
    playTournamentNext();
  }
}

function startQuickMatch() {
  const playerTeam = game.profile.selectedTeam;
  const opponents = TEAM_LIST.filter(t => t.id !== playerTeam);
  const opp = opponents[Math.floor(Math.random() * opponents.length)];
  startMatch(playerTeam, opp.id, false);
}

function startTournament() {
  const playerTeam = getTeam(game.profile.selectedTeam);
  const others = TEAM_LIST.filter(t => t.id !== playerTeam.id).map(t => ({...t}));
  // shuffle others
  for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(Math.random()*(i+1)); [others[i],others[j]]=[others[j],others[i]]; }
  const semis = [
    { a: playerTeam, b: others[0], scoreA: null, scoreB: null, winner: null },
    { a: others[1], b: others[2], scoreA: null, scoreB: null, winner: null }
  ];
  const final = { a: null, b: null, scoreA: null, scoreB: null, winner: null };
  game.tournament = { active: true, matches: [semis[0], semis[1], final], stage: 0, champion: null };
  game.state = 'TOURNAMENT_BRACKET';
}

function playTournamentNext() {
  const t = game.tournament;
  if (!t || t.champion) { goMenu(); return; }
  const m = t.matches[t.stage];
  if (!m || !m.a || !m.b) return;
  // If match involves player's selected team, player is left; else simulate? We'll let player play only their matches.
  const playerId = game.profile.selectedTeam;
  if (m.a.id === playerId) {
    startMatch(m.a.id, m.b.id, true);
  } else if (m.b.id === playerId) {
    // swap so player is left
    startMatch(m.b.id, m.a.id, true);
  } else {
    // simulate AI vs AI quickly
    simulateMatch(m);
    advanceTournament();
  }
}

function simulateMatch(m) {
  // simple random score
  let a = Math.floor(rand(0,4));
  let b = Math.floor(rand(0,4));
  if (a === b) a += 1;
  m.scoreA = a; m.scoreB = b;
  m.winner = a > b ? m.a : m.b;
}

function advanceTournament() {
  const t = game.tournament;
  if (!t) { goMenu(); return; }
  const m = t.matches[t.stage];
  // record result from last match
  if (game.matchInfo && game.matchInfo.tournamentMode) {
    const playerId = game.profile.selectedTeam;
    const sLeft = game.score[0];
    const sRight = game.score[1];
    const leftTeam = getTeam(game.matchInfo.teamA);
    const rightTeam = getTeam(game.matchInfo.teamB);
    // map back to match
    if (m.a.id === leftTeam.id && m.b.id === rightTeam.id) {
      m.scoreA = sLeft; m.scoreB = sRight; m.winner = sLeft >= sRight ? m.a : m.b;
    } else if (m.b.id === leftTeam.id && m.a.id === rightTeam.id) {
      m.scoreB = sLeft; m.scoreA = sRight; m.winner = sLeft >= sRight ? m.b : m.a;
    } else {
      // fallback
      m.scoreA = sLeft; m.scoreB = sRight; m.winner = sLeft >= sRight ? m.a : m.b;
    }
    // award coins
    const won = (m.winner.id === playerId);
    game.profile.coins += won ? 30 : 10;
    saveProfile();
  }

  // progress
  if (t.stage === 0) {
    t.stage = 1;
    // if player lost semi 1, we still simulate/show semi2
    game.state = 'TOURNAMENT_BRACKET';
  } else if (t.stage === 1) {
    // set final participants
    const w0 = t.matches[0].winner;
    const w1 = t.matches[1].winner;
    t.matches[2].a = w0; t.matches[2].b = w1;
    t.stage = 2;
    // if player not in final, simulate final
    const playerId = game.profile.selectedTeam;
    if (w0.id !== playerId && w1.id !== playerId) {
      simulateMatch(t.matches[2]);
      t.champion = t.matches[2].winner;
      game.state = 'TOURNAMENT_BRACKET';
    } else {
      game.state = 'TOURNAMENT_BRACKET';
    }
  } else if (t.stage === 2) {
    t.champion = t.matches[2].winner;
    const playerId = game.profile.selectedTeam;
    if (t.champion && t.champion.id === playerId) { game.profile.coins += 50; saveProfile(); }
    game.state = 'TOURNAMENT_BRACKET';
  }
}

// ---------------- Input mapping ----------------
function getHumanInput() {
  const left = keys.has('arrowleft') || keys.has('a') || touch.left;
  const right = keys.has('arrowright') || keys.has('d') || touch.right;
  const jump = keys.has('arrowup') || keys.has('w') || touch.jump;
  const kick = keys.has(' ') || keys.has('space') || touch.kick;
  return { left, right, jump, kick };
}

// ---------------- Kick / boot ----------------
function triggerKick(p) {
  if (p.kickCooldown > 0 || p.frozen > 0) return;
  p.kicking = true;
  p.kickTimer = 0.18; // swing duration
  p.kickCooldown = 0.28;
  sfx.play('kick');
}

function updateBootAngle(p, dt) {
  // default angle: slight rest
  const rest = p.facing === 1 ? 0.35 : -0.35;
  const kickForward = p.facing === 1 ? -1.05 : 1.05; // whip forward/upward
  if (p.kicking) {
    // quick swing: first half forward, second half back
    const t = 1 - (p.kickTimer / 0.18);
    const swing = t < 0.5 ? (t / 0.5) : (1 - (t - 0.5) / 0.5);
    const target = rest + (kickForward - rest) * Math.sin(swing * Math.PI);
    p.bootAngle = target;
  } else {
    p.bootAngle += (rest - p.bootAngle) * Math.min(1, dt * 12);
  }
}

function getBootContactPoint(p) {
  // approximate foot position based on boot angle and facing
  const r = p.r;
  const jawY = r * 0.78 * (p.squash || 1);
  const pivotY = p.y + jawY + r * 0.08;
  const pivotX = p.x;
  const len = r * 0.95;
  const dir = p.facing;
  // angle 0 means boot points down-forward depending on our drawing; our draw uses rotation
  // In drawBoot we drew pointing in facing dir with local coords; rotation pivots at (px,py)
  // approximate tip position:
  const ang = p.bootAngle;
  // tip roughly at (dir*len*0.8, r*0.35) rotated by ang
  const localX = dir * len * 0.75;
  const localY = r * 0.35;
  const cos = Math.cos(ang), sin = Math.sin(ang);
  return {
    x: pivotX + localX * cos - localY * sin,
    y: pivotY + localX * sin + localY * cos,
    r: r * 0.32
  };
}

// ---------------- AI ----------------
function updateAI(p, game, dt) {
  const ai = p.ai;
  ai.think -= dt;
  const ball = game.ball;
  const goalX = FIELD.left + 40; // AI defends right goal, attacks left
  const defendX = FIELD.right - 200;

  if (ai.think <= 0) {
    ai.think = rand(0.05, 0.12);
    // basic logic: get behind ball on its right side, then push toward left goal
    const targetX = ball.x + 70; // stand to the right of ball to kick left
    const dx = targetX - p.x;
    ai.dir = Math.abs(dx) < 10 ? 0 : Math.sign(dx);
    // if ball is behind AI (towards right goal) move to defend
    if (ball.x > p.x + 20 && ball.x > FIELD.centerX) {
      ai.dir = ball.x > p.x ? 1 : -1;
    }
    // jump if ball is above
    ai.jump = (ball.y < p.y - 40 && Math.abs(ball.x - p.x) < 120 && ball.vy > -200);
    // kick when close
    const foot = getBootContactPoint(p);
    const d = Math.hypot(ball.x - foot.x, ball.y - foot.y);
    ai.kick = d < ball.r + foot.r + 28 || (Math.abs(ball.x - p.x) < 90 && Math.abs(ball.y - p.y) < 90);
  }

  // don't wander too far right
  if (p.x < FIELD.centerX - 50 && ball.x < p.x) ai.dir = 1;

  return { left: ai.dir < 0, right: ai.dir > 0, jump: ai.jump, kick: ai.kick };
}

// ---------------- Collisions & game mechanics ----------------
function handleBallPlayerCollisions(ball, p) {
  // head collision
  const head = { x: p.x, y: p.y, r: p.r * 0.95, vx: p.vx, vy: p.vy, mass: 2.2 };
  const b = { x: ball.x, y: ball.y, r: ball.r, vx: ball.vx, vy: ball.vy, mass: ball.mass };
  const hit = resolveCircleCircle(head, b, 0.72);
  if (hit) {
    // copy back
    ball.x = b.x; ball.y = b.y; ball.vx = b.vx; ball.vy = b.vy;
    p.vx = head.vx * 0.4; p.vy = head.vy * 0.2; // damp player reaction
    ball.lastTouchedBy = p.id;
    sfx.play('bounce');
    // if fireball, keep speed high
    if (ball.fireball > 0) { ball.vx *= 1.05; ball.vy *= 1.05; }
  }

  // boot collision (stronger when kicking)
  const foot = getBootContactPoint(p);
  const dx = ball.x - foot.x;
  const dy = ball.y - foot.y;
  const d = Math.hypot(dx, dy);
  const minD = ball.r + foot.r;
  if (d < minD) {
    const nx = d === 0 ? p.facing : dx / d;
    const ny = d === 0 ? -0.5 : dy / d;
    const overlap = minD - d;
    ball.x += nx * overlap;
    ball.y += ny * overlap;

    const power = (520 + 260 * p.statsMod.shot) * (p.kicking ? 1.0 : 0.35);
    const upBoost = p.kicking ? -520 * p.statsMod.shot : -120;
    // base impulse from boot
    let ivx = nx * power + p.facing * (p.kicking ? 260 * p.statsMod.shot : 40);
    let ivy = ny * power * 0.35 + upBoost * (p.kicking ? 1 : 0.2);

    // slime effect: crazy spin/slide
    if (p.slimed > 0) {
      ivx *= 0.7;
      ivy += rand(-250, 120);
      ball.vx += rand(-180, 180);
    }
    // fireball shot boost
    if (p.kicking) {
      ball.lastTouchedBy = p.id;
      if (ball.fireball > 0) { ivx *= 1.25; ivy *= 1.1; }
    }

    ball.vx = ball.vx * 0.25 + ivx;
    ball.vy = ball.vy * 0.25 + ivy;

    // cap
    const sp = Math.hypot(ball.vx, ball.vy);
    const max = 1600 * (ball.fireball > 0 ? 1.2 : 1);
    if (sp > max) { ball.vx = ball.vx / sp * max; ball.vy = ball.vy / sp * max; }
    sfx.play(p.kicking ? 'kick' : 'bounce');
  }
}

function handleGoalPosts(ball, game) {
  const leftX = FIELD.left;
  const rightX = FIELD.right;
  const leftTop = FIELD.groundY - GOAL.height * (game.goalMods.left.heightMul || 1);
  const rightTop = FIELD.groundY - GOAL.height * (game.goalMods.right.heightMul || 1);
  const backL = leftX - GOAL.depth;
  const backR = rightX + GOAL.depth;

  // front posts / crossbars
  const hitL = resolveCircleSegment(ball, leftX, FIELD.groundY, leftX, leftTop, GOAL.crossbarR, 0.75)
    || resolveCircleSegment(ball, leftX, leftTop, backL, leftTop + 10, GOAL.crossbarR, 0.75);
  const hitR = resolveCircleSegment(ball, rightX, FIELD.groundY, rightX, rightTop, GOAL.crossbarR, 0.75)
    || resolveCircleSegment(ball, rightX, rightTop, backR, rightTop + 10, GOAL.crossbarR, 0.75);

  // back top bars (small)
  const hitBL = resolveCircleSegment(ball, backL, leftTop + 10, backL, FIELD.groundY, 5, 0.5);
  const hitBR = resolveCircleSegment(ball, backR, rightTop + 10, backR, FIELD.groundY, 5, 0.5);

  if (hitL || hitR || hitBL || hitBR) sfx.play('post');
}

function checkGoal(game) {
  const b = game.ball;
  const leftTop = FIELD.groundY - GOAL.height * (game.goalMods.left.heightMul || 1);
  const rightTop = FIELD.groundY - GOAL.height * (game.goalMods.right.heightMul || 1);

  // ball fully crossed left line and is below crossbar => goal for right player
  if (b.x - b.r < FIELD.left - 10 && b.y > leftTop + b.r * 0.3 && b.y < FIELD.groundY - b.r * 0.2) {
    // make sure it's in mouth, not above
    return 'right';
  }
  if (b.x + b.r > FIELD.right + 10 && b.y > rightTop + b.r * 0.3 && b.y < FIELD.groundY - b.r * 0.2) {
    return 'left';
  }
  return null;
}

function awardGoal(game, scorerSide) {
  if (game.state !== 'PLAYING') return;
  if (scorerSide === 'left') game.score[0] += 1;
  else game.score[1] += 1;

  game.state = 'GOAL';
  game.goalNetDeform[scorerSide === 'left' ? 'right' : 'left'] = 1; // deform net that was scored on
  sfx.play('goal');
  spawnGoalParticles(game, scorerSide);
  game.profile.coins += (scorerSide === 'left') ? 5 : 0; // reward player for scoring
  saveProfile();

  // reset after delay
  setTimeout(() => {
    if (game._disposed) return;
    if (game.state !== 'GOAL') return;
    resetAfterGoal(game, scorerSide);
  }, 1400);
}

function spawnGoalParticles(game, scorerSide) {
  const x = scorerSide === 'left' ? FIELD.right - 20 : FIELD.left + 20;
  for (let i = 0; i < 18; i++) {
    game.particles.push({
      x, y: GOAL.topY + 40, vx: rand(-250,250), vy: rand(-350,-80),
      r: rand(3,7), life: rand(0.6,1.1), maxLife: 1.1,
      color: ['#ffd54a','#fff6d8','#7ed957','#ff8fcf'][Math.floor(rand(0,4))]
    });
  }
  // coin shower on goal
  for (let i = 0; i < 6; i++) {
    game.pickups.push({
      kind:'coin', x: rand(FIELD.left+150, FIELD.right-150), y: FIELD.top - rand(10, 120),
      vy: rand(100,180), vx: rand(-30,30), r:18, phase: rand(0,Math.PI*2), dead:false, age:0, value:1
    });
  }
}

function resetAfterGoal(game, scorerSide) {
  game.ball = makeBall();
  // kick off toward conceding side slightly
  game.ball.vx = scorerSide === 'left' ? -120 : 120;
  // reset players positions
  const t0 = game.players[0].team.id;
  const t1 = game.players[1].team.id;
  const keep0 = game.players[0].statsMod;
  const keep1 = game.players[1].statsMod;
  game.players[0].x = FIELD.left + 180; game.players[0].y = FIELD.groundY - 120; game.players[0].vx=0; game.players[0].vy=0; game.players[0].frozen=0;
  game.players[1].x = FIELD.right - 180; game.players[1].y = FIELD.groundY - 120; game.players[1].vx=0; game.players[1].vy=0; game.players[1].frozen=0;
  game.state = 'PLAYING';
  sfx.play('whistle');
}

function spawnFloatingText(game, x, y, text, color) {
  game.floaters.push({ x, y, text, color, life: 1.2, vy: -60 });
}
game.addFloater = (x,y,text,color) => spawnFloatingText(game,x,y,text,color);

function updatePickups(game, dt) {
  // spawn
  game.spawnTimers.coin -= dt;
  game.spawnTimers.power -= dt;
  if (game.spawnTimers.coin <= 0) {
    game.spawnTimers.coin = rand(2.5, 4.5);
    game.pickups.push(createCoin());
  }
  if (game.spawnTimers.power <= 0) {
    game.spawnTimers.power = rand(7, 11);
    game.pickups.push(spawnRandomPowerup());
  }

  for (const p of game.pickups) stepPickup(p, dt);

  // collect
  for (const pickup of game.pickups) {
    if (pickup.dead) continue;
    for (const player of game.players) {
      const dx = pickup.x - player.x;
      const dy = pickup.y - (player.y + player.r * 0.2);
      const d = Math.hypot(dx, dy);
      if (d < pickup.r + player.r * 0.7) {
        pickup.dead = true;
        if (pickup.kind === 'coin') {
          if (player.side === 'left') {
            game.profile.coins += pickup.value;
            saveProfile();
            spawnFloatingText(game, pickup.x, pickup.y, '+1', '#ffd54a');
            sfx.play('coin');
          } else {
            // AI collects coin (just disappears) - small denial
            spawnFloatingText(game, pickup.x, pickup.y, '!', '#cccccc');
          }
        } else {
          const opponent = game.players.find(pp => pp.side !== player.side);
          applyPowerup(game, player, opponent, pickup);
        }
        break;
      }
    }
  }

  game.pickups = game.pickups.filter(p => !p.dead);
}

function updateGumTraps(game, dt) {
  for (const g of game.gumTraps) {
    g.life -= dt;
    if (g.life <= 0) g.dead = true;
    // check players
    for (const p of game.players) {
      const footY = p.y + p.r * 0.78 + p.r * 0.65;
      if (Math.abs(p.x - g.x) < g.r + 20 && Math.abs(footY - FIELD.groundY) < 30) {
        p.gummed = Math.max(p.gummed, 1.2);
        // stick effect
        p.vx *= 0.7;
      }
    }
  }
  game.gumTraps = game.gumTraps.filter(g => !g.dead);
}

function updateParticles(game, dt) {
  for (const p of game.particles) {
    p.life -= dt;
    p.vy += 900 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y > FIELD.groundY - 2) { p.y = FIELD.groundY - 2; p.vy *= -0.3; p.vx *= 0.7; }
  }
  game.particles = game.particles.filter(p => p.life > 0);

  for (const f of game.floaters) {
    f.life -= dt;
    f.y += f.vy * dt;
  }
  game.floaters = game.floaters.filter(f => f.life > 0);
}

function updateGoalMods(game, dt) {
  for (const side of ['left','right']) {
    if (game.goalMods[side].timer > 0) {
      game.goalMods[side].timer -= dt;
      if (game.goalMods[side].timer <= 0) {
        game.goalMods[side].timer = 0;
        game.goalMods[side].heightMul = 1;
      }
    }
    game.goalNetDeform[side] = Math.max(0, game.goalNetDeform[side] - dt * 1.8);
  }
}

function updatePlaying(game, dt) {
  // timer
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    endMatch();
    return;
  }

  const human = getHumanInput();
  const p1 = game.players[0];
  const p2 = game.players[1];

  // kick triggers (on press edge detection)
  handleKickInput(p1, human);
  const aiInput = updateAI(p2, game, dt);
  handleKickInput(p2, aiInput);

  // step puppets
  stepPuppet(p1, dt, human, game);
  stepPuppet(p2, dt, aiInput, game);

  // boot angles
  updateBootAngle(p1, dt);
  updateBootAngle(p2, dt);

  // ball
  stepBall(game.ball, dt);
  if (game.ball.fireball > 0) game.ball.fireball -= dt;

  // collisions
  handleBallPlayerCollisions(game.ball, p1);
  handleBallPlayerCollisions(game.ball, p2);
  handleGoalPosts(game.ball, game);

  // goal check
  const scorer = checkGoal(game);
  if (scorer) {
    awardGoal(game, scorer);
  }

  // pickups/powerups
  updatePickups(game, dt);
  updateGumTraps(game, dt);
  updateParticles(game, dt);
  updateGoalMods(game, dt);

  // keep ball from getting stuck out of bounds too far
  game.ball.x = clamp(game.ball.x, FIELD.left - GOAL.depth - 30, FIELD.right + GOAL.depth + 30);
}

function handleKickInput(p, input) {
  // edge-trigger: kick when pressed and wasn't "held kicking" last frame tracked on player
  if (input.kick && !p._kickHeld) {
    triggerKick(p);
  }
  p._kickHeld = !!input.kick;

  // jump SFX on edge
  if (input.jump && !p._jumpHeld && p.onGround && p.frozen <= 0) {
    sfx.play('jump');
  }
  p._jumpHeld = !!input.jump;
}

function endMatch() {
  game.state = 'MATCH_END';
  sfx.play('whistle');
  // coins for playing
  if (!game.matchInfo || !game.matchInfo.tournamentMode) {
    const won = game.score[0] > game.score[1];
    const draw = game.score[0] === game.score[1];
    game.profile.coins += won ? 20 : (draw ? 8 : 5);
    saveProfile();
  }
}

// ---------------- Menu interaction ----------------
function getCanvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = W / rect.width;
  const scaleY = H / rect.height;
  return {
    x: (evt.clientX - rect.left) * scaleX,
    y: (evt.clientY - rect.top) * scaleY
  };
}

function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

canvas.addEventListener('pointerdown', (evt) => {
  sfx.ensure();
  const { x, y } = getCanvasPos(evt);

  if (game.state === 'MENU') {
    // team cards
    const cards = getTeamCardRects();
    for (const c of cards) {
      if (pointInRect(x, y, c)) {
        game.profile.selectedTeam = game.teams[c.index].id;
        saveProfile();
        sfx.play('button');
        return;
      }
    }
    // upgrades
    const ups = getUpgradeRects();
    const statKeys = ['shot', 'jump', 'speed'];
    for (const u of ups) {
      // button area
      const bx = u.x + u.w - 110, by = u.y + 10, bw = 96, bh = 38;
      if (pointInRect(x, y, {x:bx,y:by,w:bw,h:bh})) {
        const key = statKeys[u.index];
        const level = game.profile.upgrades[key] || 0;
        const cost = upgradeCost(level);
        if (level < 5 && game.profile.coins >= cost) {
          game.profile.coins -= cost;
          game.profile.upgrades[key] = level + 1;
          saveProfile();
          sfx.play('coin');
        } else {
          sfx.play('bounce');
        }
        return;
      }
    }
    // buttons
    for (const b of getMenuButtons()) {
      if (pointInRect(x, y, b)) {
        sfx.play('button');
        if (b.id === 'quick') startQuickMatch();
        else if (b.id === 'tournament') startTournament();
        else if (b.id === 'reset') {
          game.profile = { coins: 0, selectedTeam: 'argentina', upgrades: { shot: 0, jump: 0, speed: 0 } };
          saveProfile();
        }
        return;
      }
    }
  } else if (game.state === 'TOURNAMENT_BRACKET') {
    // click anywhere to continue
    playTournamentNext();
  } else if (game.state === 'MATCH_END') {
    // check buttons? just handle enter-like tap
    // simple: tap top half rematch/menu? We'll make two invisible zones
    // but easier: show nothing clickable; just tap to continue
    if (game.tournament && game.tournament.active) advanceTournament();
    else goMenu();
  } else if (game.state === 'PAUSED') {
    game.state = 'PLAYING';
  }
});

// ---------------- Main loop ----------------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;

  updateTouchVisibility();

  if (game.state === 'PLAYING') {
    updatePlaying(game, dt);
  } else if (game.state === 'GOAL') {
    // keep some motion during goal pause
    stepBall(game.ball, dt);
    handleGoalPosts(game.ball, game);
    updateParticles(game, dt);
    updateGoalMods(game, dt);
    game.goalNetDeform.left = Math.max(0, game.goalNetDeform.left - dt * 0.5);
    game.goalNetDeform.right = Math.max(0, game.goalNetDeform.right - dt * 0.5);
  }

  render(game, ctx);
}

requestAnimationFrame(frame);

// Expose for quick debugging
console.log('Puppet Soccer 2026 listo. Estado:', game.state);
