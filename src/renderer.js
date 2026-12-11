/**
 * renderer.js - Visual rendering (pitch, goals, HUD, menus, effects).
 * Z.ai can evolve visuals here; main.js calls render(game, ctx).
 */
import { W, H, FIELD, GOAL } from './physics.js';
import { drawPuppet, drawFlag, shade } from './players.js';
import { drawPickup, drawGumTrap } from './powerups.js';

export function render(game, ctx) {
  ctx.clearRect(0, 0, W, H);

  if (game.state === 'MENU') {
    drawMenu(game, ctx);
    return;
  }
  if (game.state === 'TOURNAMENT_BRACKET') {
    drawMenu(game, ctx); // menu draws bracket overlay too
    drawBracket(game, ctx);
    return;
  }

  drawSkyAndCrowd(ctx);
  drawPitch(ctx);
  drawGoals(ctx, game);
  drawGumTraps(ctx, game);
  drawCoinsAndPowerups(ctx, game);
  drawBall(ctx, game);
  drawPlayers(ctx, game);
  drawParticles(ctx, game);
  drawFloaters(ctx, game);
  drawHUD(ctx, game);

  if (game.state === 'GOAL') drawGoalBanner(ctx, game);
  if (game.state === 'MATCH_END') drawMatchEnd(ctx, game);
  if (game.state === 'PAUSED') drawPaused(ctx, game);
}

function drawSkyAndCrowd(ctx) {
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
  sky.addColorStop(0, '#7ec8f2');
  sky.addColorStop(0.6, '#c9ebff');
  sky.addColorStop(1, '#dff5d8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, FIELD.groundY);

  // sun glow
  const sun = ctx.createRadialGradient(W * 0.78, 90, 10, W * 0.78, 90, 90);
  sun.addColorStop(0, 'rgba(255,245,180,0.9)');
  sun.addColorStop(1, 'rgba(255,245,180,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(W * 0.78 - 100, 0, 200, 200);

  // clouds
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  drawCloud(ctx, 180, 90, 1.0);
  drawCloud(ctx, 520, 60, 0.7);
  drawCloud(ctx, 980, 100, 0.9);

  // stadium crowd (simple paper-cut style)
  const crowdY = FIELD.top - 10;
  ctx.fillStyle = '#4a6a3a';
  ctx.fillRect(0, crowdY, W, 50);
  // crowd dots/heads
  const colors = ['#e74c3c', '#3498db', '#f1c40f', '#2ecc71', '#ffffff', '#ff8fcf'];
  for (let i = 0; i < 120; i++) {
    const x = 10 + i * 11;
    const y = crowdY + 10 + (i % 3) * 12;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shade(colors[i % colors.length], -30);
    ctx.fillRect(x - 4, y + 4, 8, 10);
  }
  // stadium banner line
  ctx.fillStyle = '#6b3f1f';
  ctx.fillRect(0, crowdY + 45, W, 8);
}

function drawCloud(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.arc(28, -8, 26, 0, Math.PI * 2);
  ctx.arc(58, 0, 22, 0, Math.PI * 2);
  ctx.arc(28, 8, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPitch(ctx) {
  // grass
  const grass = ctx.createLinearGradient(0, FIELD.top + 40, 0, H);
  grass.addColorStop(0, '#5fb85a');
  grass.addColorStop(0.3, '#4aa84a');
  grass.addColorStop(1, '#2f7a32');
  ctx.fillStyle = grass;
  ctx.fillRect(0, FIELD.top + 40, W, H - (FIELD.top + 40));

  // grass stripes
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(i * (W / 12), FIELD.top + 40, W / 12, FIELD.groundY - (FIELD.top + 40));
  }

  // ground / dirt wall
  ctx.fillStyle = '#8a5a35';
  ctx.fillRect(0, FIELD.groundY, W, H - FIELD.groundY);
  ctx.fillStyle = '#6f4528';
  ctx.fillRect(0, FIELD.groundY, W, 10);
  // dirt texture
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 60; i++) {
    ctx.fillRect((i * 97) % W, FIELD.groundY + 20 + (i * 37) % 90, 18, 4);
  }

  // field lines
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 4;
  // mid line
  ctx.beginPath();
  ctx.moveTo(FIELD.centerX, FIELD.top + 50);
  ctx.lineTo(FIELD.centerX, FIELD.groundY);
  ctx.stroke();
  // center circle
  ctx.beginPath();
  ctx.arc(FIELD.centerX, FIELD.groundY - 120, 70, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.arc(FIELD.centerX, FIELD.groundY - 120, 5, 0, Math.PI * 2); ctx.fill();

  // penalty boxes (simple)
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  // left
  ctx.strokeRect(FIELD.left, GOAL.topY - 30, 140, FIELD.groundY - (GOAL.topY - 30));
  // right
  ctx.strokeRect(FIELD.right - 140, GOAL.topY - 30, 140, FIELD.groundY - (GOAL.topY - 30));

  // paper border around play area (subtle)
  ctx.strokeStyle = 'rgba(107,63,31,0.25)';
  ctx.lineWidth = 6;
  ctx.strokeRect(FIELD.left - 2, FIELD.top + 40, FIELD.width + 4, FIELD.groundY - (FIELD.top + 40));
}

function drawGoals(ctx, game) {
  drawGoal(ctx, game, 'left');
  drawGoal(ctx, game, 'right');
}

function drawGoal(ctx, game, side) {
  const isLeft = side === 'left';
  const mod = game.goalMods[side];
  const h = GOAL.height * (mod.heightMul || 1);
  const topY = FIELD.groundY - h;
  const xFront = isLeft ? FIELD.left : FIELD.right;
  const xBack = isLeft ? FIELD.left - GOAL.depth : FIELD.right + GOAL.depth;
  const dir = isLeft ? -1 : 1;

  // net
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.5;
  // back shape
  ctx.beginPath();
  ctx.moveTo(xFront, topY);
  ctx.lineTo(xBack, topY + 10);
  ctx.lineTo(xBack, FIELD.groundY);
  ctx.lineTo(xFront, FIELD.groundY);
  ctx.closePath();
  ctx.fill();

  // net grid (deform when goal scored)
  const deform = (game.goalNetDeform[side] || 0);
  const cols = 6;
  const rows = 8;
  for (let i = 0; i <= cols; i++) {
    const t = i / cols;
    const bx = xFront + (xBack - xFront) * t;
    const byTop = topY + (10 * t);
    const sway = deform * Math.sin(t * Math.PI) * dir * 18;
    ctx.beginPath();
    ctx.moveTo(bx, byTop);
    ctx.quadraticCurveTo(bx + sway * 0.3, (byTop + FIELD.groundY) / 2, bx + sway * 0.1, FIELD.groundY);
    ctx.stroke();
  }
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    const y = topY + 10 + (FIELD.groundY - (topY + 10)) * t;
    const backY = topY + 10 + (FIELD.groundY - (topY + 10)) * t;
    const sway = deform * Math.sin(t * Math.PI) * dir * 10;
    ctx.beginPath();
    ctx.moveTo(xFront, topY + (FIELD.groundY - topY) * t);
    ctx.quadraticCurveTo((xFront + xBack) / 2 + sway, (topY + (FIELD.groundY - topY) * t + backY) / 2, xBack, backY);
    ctx.stroke();
  }
  ctx.restore();

  // posts (front)
  ctx.strokeStyle = '#f5f5f0';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  // upright
  ctx.beginPath();
  ctx.moveTo(xFront, FIELD.groundY);
  ctx.lineTo(xFront, topY);
  ctx.stroke();
  // crossbar
  ctx.beginPath();
  ctx.moveTo(xFront, topY);
  ctx.lineTo(xBack, topY + 10);
  ctx.stroke();
  // back post
  ctx.beginPath();
  ctx.moveTo(xBack, topY + 10);
  ctx.lineTo(xBack, FIELD.groundY);
  ctx.stroke();

  // post shading
  ctx.strokeStyle = 'rgba(0,0,0,0.15)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(xFront + dir * 2, FIELD.groundY);
  ctx.lineTo(xFront + dir * 2, topY + 2);
  ctx.lineTo(xBack, topY + 12);
  ctx.stroke();
}

function drawGumTraps(ctx, game) {
  for (const g of game.gumTraps) drawGumTrap(ctx, g);
}

function drawCoinsAndPowerups(ctx, game) {
  for (const p of game.pickups) drawPickup(ctx, p);
}

function drawBall(ctx, game) {
  const b = game.ball;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle || 0);

  // shadow
  ctx.save();
  ctx.setTransform(1,0,0,1,0,0);
  const sh = clamp((FIELD.groundY - b.y) / 300, 0, 1);
  ctx.fillStyle = `rgba(0,0,0,${0.2 * sh})`;
  ctx.beginPath();
  ctx.ellipse(b.x, FIELD.groundY + 6, b.r * (0.9 + (1-sh)*0.4), 6, 0, 0, Math.PI*2);
  ctx.fill();
  ctx.restore();

  // fireball aura
  if (b.fireball > 0) {
    const grd = ctx.createRadialGradient(0, 0, b.r * 0.5, 0, 0, b.r * 1.8);
    grd.addColorStop(0, 'rgba(255,220,80,0.8)');
    grd.addColorStop(0.5, 'rgba(255,100,30,0.5)');
    grd.addColorStop(1, 'rgba(255,50,0,0)');
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.arc(0, 0, b.r * 1.8, 0, Math.PI * 2); ctx.fill();
  }

  // ball base
  const grad = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.3, b.r * 0.2, 0, 0, b.r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.8, '#e8e8e8');
  grad.addColorStop(1, '#bdbdbd');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5a5a5a';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // pentagon pattern
  ctx.fillStyle = '#3a3a3a';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * b.r * 0.45;
    const py = Math.sin(a) * b.r * 0.45;
    drawPentagon(ctx, px, py, b.r * 0.22);
  }
  drawPentagon(ctx, 0, 0, b.r * 0.22);

  ctx.restore();
}

function drawPentagon(ctx, x, y, s) {
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * s;
    const py = y + Math.sin(a) * s;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawPlayers(ctx, game) {
  // shadows
  for (const p of game.players) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(p.x, FIELD.groundY + 6, p.r * 0.7, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // draw back then front (by x?) just draw both
  for (const p of game.players) {
    drawPuppet(ctx, p, p.r);
  }
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, game) {
  for (const f of game.floaters) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.fillStyle = f.color;
    ctx.strokeStyle = '#3b2a1a';
    ctx.lineWidth = 4;
    ctx.font = "900 28px 'Lilita One', cursive";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawHUD(ctx, game) {
  // Top green banner
  const bannerW = 520;
  const bannerH = 62;
  const bx = W / 2 - bannerW / 2;
  const by = 8;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRectFill(ctx, bx + 4, by + 5, bannerW, bannerH, 10);
  // banner
  const g = ctx.createLinearGradient(0, by, 0, by + bannerH);
  g.addColorStop(0, '#3da84a');
  g.addColorStop(1, '#237a2f');
  ctx.fillStyle = g;
  roundRectFill(ctx, bx, by, bannerW, bannerH, 10);
  ctx.strokeStyle = '#4a2a14';
  ctx.lineWidth = 5;
  roundRectStroke(ctx, bx, by, bannerW, bannerH, 10);
  // inner line
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  roundRectStroke(ctx, bx + 6, by + 6, bannerW - 12, bannerH - 12, 6);

  // title text
  ctx.save();
  ctx.font = "400 38px 'Lilita One', cursive";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#1a1a1a';
  ctx.strokeText('Puppet Soccer 2026', W / 2, by + bannerH / 2 + 2);
  ctx.fillStyle = '#ffd84a';
  ctx.fillText('Puppet Soccer 2026', W / 2, by + bannerH / 2 + 2);
  ctx.restore();

  // Clock top center (below banner)
  const clockY = by + bannerH + 18;
  drawPaperPanel(ctx, W / 2 - 70, clockY - 22, 140, 44, '#f6ecd2');
  ctx.font = "800 26px 'Nunito', sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#6b3f1f';
  // clock icon
  ctx.fillText('⏱ ' + formatTime(game.timeLeft), W / 2, clockY + 1);

  // Coins top right
  drawPaperPanel(ctx, W - 170, 14, 150, 50, '#f6ecd2');
  // coin icon
  drawMiniCoin(ctx, W - 145, 39, 14);
  ctx.font = "900 28px 'Nunito', sans-serif";
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#7a4a10';
  ctx.fillText(String(game.profile.coins), W - 122, 40);

  // Scoreboard with flags bottom center
  const sbW = 360;
  const sbH = 64;
  const sx = W / 2 - sbW / 2;
  const sy = H - sbH - 12;
  // board
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  roundRectFill(ctx, sx + 3, sy + 4, sbW, sbH, 12);
  drawPaperPanel(ctx, sx, sy, sbW, sbH, '#f3e7c9');

  const leftTeam = game.players[0].team;
  const rightTeam = game.players[1].team;
  // flags
  drawFlag(ctx, sx + 16, sy + 14, 54, 36, leftTeam);
  drawFlag(ctx, sx + sbW - 70, sy + 14, 54, 36, rightTeam);

  // names
  ctx.font = "800 14px 'Nunito', sans-serif";
  ctx.fillStyle = '#5a3a1f';
  ctx.textAlign = 'center';
  ctx.fillText(leftTeam.short, sx + 43, sy + 58);
  ctx.fillText(rightTeam.short, sx + sbW - 43, sy + 58);

  // score
  ctx.font = "400 42px 'Lilita One', cursive";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#3b2a1a';
  const scoreText = `${game.score[0]}  -  ${game.score[1]}`;
  ctx.strokeText(scoreText, W / 2, sy + 32);
  ctx.fillStyle = '#f6ecd2';
  ctx.fillText(scoreText, W / 2, sy + 32);

  // powerup indicator (active effects)
  drawActiveEffects(ctx, game);
}

function drawActiveEffects(ctx, game) {
  const p = game.players[0];
  let x = 20;
  const y = 18;
  const items = [];
  if (p.frozen > 0) items.push({ icon: '❄️', t: p.frozen, c: '#7fd4ff' });
  if (p.slimed > 0) items.push({ icon: '🫧', t: p.slimed, c: '#7ed957' });
  if (p.springed > 0) items.push({ icon: '🌀', t: p.springed, c: '#ffd34a' });
  if (game.ball.fireball > 0 && game.ball.lastTouchedBy === p.id) items.push({ icon: '🔥', t: game.ball.fireball, c: '#ff6a3a' });
  for (const it of items) {
    drawPaperPanel(ctx, x, y, 64, 44, '#f6ecd2');
    ctx.font = '22px serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(it.icon, x + 8, y + 22);
    ctx.font = "800 14px 'Nunito', sans-serif";
    ctx.fillStyle = '#5a3a1f';
    ctx.fillText(Math.ceil(it.t) + 's', x + 32, y + 23);
    x += 72;
  }
}

function drawMiniCoin(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r);
  g.addColorStop(0, '#fff59a'); g.addColorStop(0.5, '#ffd54a'); g.addColorStop(1, '#d89a1a');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a86a0a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#b87a10';
  ctx.font = `bold ${Math.floor(r * 1.2)}px Nunito`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('$', x, y + 1);
}

function formatTime(t) {
  t = Math.max(0, Math.ceil(t));
  const m = Math.floor(t / 60);
  const s = t % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function drawGoalBanner(ctx, game) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, H * 0.35, W, H * 0.22);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = "400 96px 'Lilita One', cursive";
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#2a1a10';
  ctx.strokeText('¡GOOOL!', W / 2, H * 0.46);
  ctx.fillStyle = '#ffd84a';
  ctx.fillText('¡GOOOL!', W / 2, H * 0.46);
  ctx.restore();
}

function drawPaused(ctx, game) {
  overlay(ctx);
  paperCard(ctx, W/2 - 220, H/2 - 120, 440, 240, 'PAUSA');
  ctx.font = "800 20px 'Nunito', sans-serif";
  ctx.fillStyle = '#5a3a1f';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('P / ESC: continuar', W/2, H/2 + 10);
  ctx.fillText('M: volver al menú', W/2, H/2 + 50);
}

function drawMatchEnd(ctx, game) {
  overlay(ctx);
  const w = 560, h = 340;
  const x = W/2 - w/2, y = H/2 - h/2;
  paperCard(ctx, x, y, w, h, 'FINAL DEL PARTIDO');
  const s0 = game.score[0], s1 = game.score[1];
  let msg = '¡Empate!';
  if (s0 > s1) msg = `¡Ganó ${game.players[0].team.name}!`;
  if (s1 > s0) msg = `Ganó ${game.players[1].team.name}`;
  ctx.font = "400 34px 'Lilita One', cursive";
  ctx.fillStyle = '#2f7a32';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(msg, W/2, y + 130);
  ctx.font = "900 54px 'Nunito', sans-serif";
  ctx.fillStyle = '#3b2a1a';
  ctx.fillText(`${s0}  -  ${s1}`, W/2, y + 195);

  ctx.font = "800 20px 'Nunito', sans-serif";
  ctx.fillStyle = '#5a3a1f';
  ctx.fillText('ENTER: volver al menú   |   R: revancha', W/2, y + 265);

  if (game.tournament && game.tournament.active) {
    ctx.fillStyle = '#7a4a10';
    ctx.fillText('ENTER para continuar el torneo', W/2, y + 300);
  }
}

function overlay(ctx) {
  ctx.fillStyle = 'rgba(40,25,15,0.45)';
  ctx.fillRect(0,0,W,H);
}

function paperCard(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  roundRectFill(ctx, x+5, y+6, w, h, 16);
  drawPaperPanel(ctx, x, y, w, h, '#f3e7c9');
  // title ribbon
  const rw = w * 0.7;
  const rx = x + (w-rw)/2;
  const ry = y - 18;
  ctx.fillStyle = '#2f8a3a';
  roundRectFill(ctx, rx, ry, rw, 44, 8);
  ctx.strokeStyle = '#4a2a14';
  ctx.lineWidth = 4;
  roundRectStroke(ctx, rx, ry, rw, 44, 8);
  ctx.font = "400 28px 'Lilita One', cursive";
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 5; ctx.strokeStyle = '#1a1a1a';
  ctx.strokeText(title, x + w/2, ry + 24);
  ctx.fillStyle = '#ffd84a';
  ctx.fillText(title, x + w/2, ry + 24);
}

// ---------------- MENU ----------------

export function drawMenu(game, ctx) {
  // background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#8ed0f5');
  bg.addColorStop(0.55, '#dff5d8');
  bg.addColorStop(0.55, '#6ab35f');
  bg.addColorStop(1, '#3f7a3a');
  ctx.fillStyle = bg;
  ctx.fillRect(0,0,W,H);

  // decorative clouds
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  drawCloud(ctx, 160, 90, 1); drawCloud(ctx, 980, 80, 0.8); drawCloud(ctx, 620, 130, 0.6);

  // paper panel
  drawPaperPanel(ctx, 70, 70, W - 140, H - 120, '#f3e7c9');

  // title banner
  const bannerW = 620, bannerH = 80;
  const bx = W/2 - bannerW/2, by = 30;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  roundRectFill(ctx, bx+5, by+6, bannerW, bannerH, 12);
  const g = ctx.createLinearGradient(0, by, 0, by + bannerH);
  g.addColorStop(0, '#3da84a'); g.addColorStop(1, '#237a2f');
  ctx.fillStyle = g;
  roundRectFill(ctx, bx, by, bannerW, bannerH, 12);
  ctx.strokeStyle = '#4a2a14'; ctx.lineWidth = 6;
  roundRectStroke(ctx, bx, by, bannerW, bannerH, 12);
  ctx.font = "400 50px 'Lilita One', cursive";
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 8; ctx.strokeStyle = '#1a1a1a';
  ctx.strokeText('Puppet Soccer 2026', W/2, by + bannerH/2 + 2);
  ctx.fillStyle = '#ffd84a';
  ctx.fillText('Puppet Soccer 2026', W/2, by + bannerH/2 + 2);

  // coins
  drawPaperPanel(ctx, W - 210, 90, 120, 48, '#f6ecd2');
  drawMiniCoin(ctx, W - 186, 114, 13);
  ctx.font = "900 24px 'Nunito', sans-serif";
  ctx.fillStyle = '#7a4a10'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(String(game.profile.coins), W - 166, 115);

  // left: team selection
  ctx.font = "400 30px 'Lilita One', cursive";
  ctx.fillStyle = '#5a3218'; ctx.textAlign = 'left';
  ctx.fillText('Elegí tu selección', 130, 150);

  const teamCards = getTeamCardRects();
  teamCards.forEach((r, i) => {
    const team = game.teams[i];
    const selected = game.profile.selectedTeam === team.id;
    drawTeamCard(ctx, r, team, selected);
  });

  // right: upgrades
  ctx.font = "400 30px 'Lilita One', cursive";
  ctx.fillStyle = '#5a3218'; ctx.textAlign = 'left';
  ctx.fillText('Mejoras (monedas)', 760, 150);

  const stats = [
    { key: 'shot', label: 'Tiro', icon: '👟' },
    { key: 'jump', label: 'Salto', icon: '⬆️' },
    { key: 'speed', label: 'Velocidad', icon: '💨' }
  ];
  const upRects = getUpgradeRects();
  stats.forEach((s, i) => {
    const r = upRects[i];
    const level = game.profile.upgrades[s.key] || 0;
    drawUpgradeRow(ctx, r, s, level, game.profile.coins);
  });

  // mode buttons
  const btns = getMenuButtons();
  for (const b of btns) {
    drawButton(ctx, b, b.label, b.primary ? '#2f8a3a' : '#c97a2a');
  }

  // preview del personaje seleccionado (para que se vea el "monito" en menú)
  const previewTeam = game.teams.find(t => t.id === game.profile.selectedTeam) || game.teams[0];
  const preview = {
    x: 1015, y: 455, facing: -1, team: previewTeam,
    bootAngle: 0.35, kickAnim: 0, squash: 1, blink: 0, kicking: false,
    frozen: 0, slimed: 0
  };
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.beginPath(); ctx.ellipse(preview.x, 520, 70, 12, 0, 0, Math.PI*2); ctx.fill();
  ctx.restore();
  drawPuppet(ctx, preview, 72);
  ctx.font = "800 18px 'Nunito', sans-serif";
  ctx.fillStyle = '#5a3218';
  ctx.textAlign = 'center';
  ctx.fillText(previewTeam.name, 1015, 545);

  // footer hint
  ctx.font = "700 16px 'Nunito', sans-serif";
  ctx.fillStyle = '#6b4a2f';
  ctx.textAlign = 'center';
  ctx.fillText('Controles: A/D o ←/→ mover · W/↑ saltar · ESPACIO patear · En celular usá los botones táctiles', W/2, H - 30);
}

function drawTeamCard(ctx, r, team, selected) {
  ctx.save();
  ctx.fillStyle = selected ? '#fff6d8' : '#efe2bf';
  roundRectFill(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.strokeStyle = selected ? '#d89a1a' : '#7a4a28';
  ctx.lineWidth = selected ? 5 : 3;
  roundRectStroke(ctx, r.x, r.y, r.w, r.h, 12);

  drawFlag(ctx, r.x + 14, r.y + 16, 58, 38, team);
  ctx.font = "900 22px 'Nunito', sans-serif";
  ctx.fillStyle = '#3b2a1a';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(team.name, r.x + 86, r.y + 26);
  ctx.font = "700 13px 'Nunito', sans-serif";
  ctx.fillStyle = '#6b4a2f';
  ctx.fillText(`Tiro ${fmtStat(team.stats.shot)}  Salto ${fmtStat(team.stats.jump)}  Vel ${fmtStat(team.stats.speed)}`, r.x + 86, r.y + 50);

  if (selected) {
    ctx.fillStyle = '#2f8a3a';
    ctx.font = "900 16px 'Nunito', sans-serif";
    ctx.textAlign = 'right';
    ctx.fillText('ELEGIDO', r.x + r.w - 12, r.y + 24);
  }
  ctx.restore();
}

function fmtStat(v) { return (v * 100).toFixed(0); }

function drawUpgradeRow(ctx, r, stat, level, coins) {
  drawPaperPanel(ctx, r.x, r.y, r.w, r.h, '#efe2bf');
  ctx.font = "900 22px 'Nunito', sans-serif";
  ctx.fillStyle = '#3b2a1a';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`${stat.icon} ${stat.label}`, r.x + 16, r.y + 28);

  // pips
  for (let i = 0; i < 5; i++) {
    const px = r.x + 170 + i * 34;
    const py = r.y + 28;
    ctx.fillStyle = i < level ? '#f4c542' : '#d8c9a8';
    ctx.beginPath(); ctx.arc(px, py, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7a4a28'; ctx.lineWidth = 2; ctx.stroke();
  }

  // cost / button
  const cost = upgradeCost(level);
  const can = level < 5 && coins >= cost;
  const bx = r.x + r.w - 110;
  const by = r.y + 10;
  const bw = 96, bh = 38;
  ctx.fillStyle = level >= 5 ? '#9a8a7a' : (can ? '#2f8a3a' : '#b8a88a');
  roundRectFill(ctx, bx, by, bw, bh, 8);
  ctx.strokeStyle = '#4a2a14'; ctx.lineWidth = 3;
  roundRectStroke(ctx, bx, by, bw, bh, 8);
  ctx.font = "800 16px 'Nunito', sans-serif";
  ctx.fillStyle = '#fff8e6';
  ctx.textAlign = 'center';
  ctx.fillText(level >= 5 ? 'MAX' : `+ $${cost}`, bx + bw/2, by + bh/2 + 1);
}

export function upgradeCost(level) {
  return [10, 20, 35, 55, 80][level] || 999;
}

export function getTeamCardRects() {
  const rects = [];
  const startX = 120, startY = 175, w = 520, h = 72, gap = 12;
  for (let i = 0; i < 4; i++) {
    rects.push({ x: startX, y: startY + i * (h + gap), w, h, index: i });
  }
  return rects;
}

export function getUpgradeRects() {
  const rects = [];
  const startX = 700, startY = 175, w = 440, h = 60, gap = 18;
  for (let i = 0; i < 3; i++) {
    rects.push({ x: startX, y: startY + i * (h + gap), w, h, index: i });
  }
  return rects;
}

export function getMenuButtons() {
  return [
    { id: 'quick', label: '⚽ PARTIDO RÁPIDO', x: 260, y: 520, w: 320, h: 68, primary: true },
    { id: 'tournament', label: '🏆 TORNEO', x: 620, y: 520, w: 260, h: 68, primary: false },
    { id: 'reset', label: 'Reset progreso', x: 920, y: 540, w: 170, h: 40, primary: false, small: true }
  ];
}

function drawButton(ctx, b, label, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  roundRectFill(ctx, b.x + 4, b.y + 5, b.w, b.h, 12);
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  g.addColorStop(0, shade(color, 15));
  g.addColorStop(1, shade(color, -10));
  ctx.fillStyle = g;
  roundRectFill(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.strokeStyle = '#4a2a14';
  ctx.lineWidth = 4;
  roundRectStroke(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.font = b.small ? "800 16px 'Nunito', sans-serif" : "400 30px 'Lilita One', cursive";
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff6dc';
  ctx.lineWidth = b.small ? 0 : 4;
  if (!b.small) { ctx.strokeStyle = '#2a1a10'; ctx.strokeText(label, b.x + b.w/2, b.y + b.h/2 + 2); }
  ctx.fillText(label, b.x + b.w/2, b.y + b.h/2 + 2);
}

export function drawBracket(game, ctx) {
  if (!game.tournament || !game.tournament.active) return;
  overlay(ctx);
  const w = 760, h = 420;
  const x = W/2 - w/2, y = H/2 - h/2;
  paperCard(ctx, x, y, w, h, 'TORNEO MUNDIAL 2026');
  const t = game.tournament;

  ctx.font = "800 20px 'Nunito', sans-serif";
  ctx.fillStyle = '#5a3a1f';
  ctx.textAlign = 'center';
  ctx.fillText('Semifinales y Final', W/2, y + 70);

  const box = (bx, by, label, teamA, teamB, scoreA, scoreB, highlight) => {
    ctx.fillStyle = highlight ? '#fff6d8' : '#efe2bf';
    roundRectFill(ctx, bx, by, 280, 86, 10);
    ctx.strokeStyle = highlight ? '#d89a1a' : '#7a4a28';
    ctx.lineWidth = 3;
    roundRectStroke(ctx, bx, by, 280, 86, 10);
    ctx.font = "800 14px 'Nunito', sans-serif";
    ctx.fillStyle = '#6b4a2f'; ctx.textAlign = 'left';
    ctx.fillText(label, bx + 10, by + 18);
    ctx.font = "900 20px 'Nunito', sans-serif";
    ctx.fillStyle = '#3b2a1a';
    const line = (name, sc, yy) => { ctx.textAlign='left'; ctx.fillText(name, bx+12, yy); ctx.textAlign='right'; ctx.fillText(sc ?? '-', bx+265, yy); };
    line(teamA ? teamA.name : '---', scoreA, by + 44);
    line(teamB ? teamB.name : '---', scoreB, by + 68);
  };

  const m0 = t.matches[0];
  const m1 = t.matches[1];
  const m2 = t.matches[2];
  box(x + 40, y + 110, 'Semi 1', m0.a, m0.b, m0.scoreA, m0.scoreB, t.stage === 0);
  box(x + 40, y + 240, 'Semi 2', m1.a, m1.b, m1.scoreA, m1.scoreB, t.stage === 1);
  box(x + 430, y + 175, 'Final', m2.a, m2.b, m2.scoreA, m2.scoreB, t.stage === 2);

  ctx.strokeStyle = '#7a4a28'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x+320, y+153); ctx.lineTo(x+380, y+153); ctx.lineTo(x+380, y+218); ctx.lineTo(x+430, y+218); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x+320, y+283); ctx.lineTo(x+380, y+283); ctx.lineTo(x+380, y+218); ctx.stroke();

  ctx.font = "800 20px 'Nunito', sans-serif";
  ctx.fillStyle = '#2f7a32';
  ctx.textAlign = 'center';
  if (t.champion) ctx.fillText(`Campeón: ${t.champion.name} 🏆`, W/2, y + 370);
  else ctx.fillText('ENTER para jugar el próximo partido', W/2, y + 370);
}

// --- shared drawing helpers ---
function drawPaperPanel(ctx, x, y, w, h, fill) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  roundRectFill(ctx, x+4, y+5, w, h, 14);
  ctx.fillStyle = fill;
  roundRectFill(ctx, x, y, w, h, 14);
  ctx.strokeStyle = '#6b3f1f';
  ctx.lineWidth = 4;
  roundRectStroke(ctx, x, y, w, h, 14);
  // inner paper line
  ctx.strokeStyle = 'rgba(107,63,31,0.18)';
  ctx.lineWidth = 2;
  roundRectStroke(ctx, x+7, y+7, w-14, h-14, 10);
  ctx.restore();
}

function roundRectFill(ctx, x, y, w, h, r) {
  r = Math.min(r, w/2, h/2);
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r);
  ctx.closePath(); ctx.fill();
}
function roundRectStroke(ctx, x, y, w, h, r) {
  r = Math.min(r, w/2, h/2);
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r);
  ctx.closePath(); ctx.stroke();
}
