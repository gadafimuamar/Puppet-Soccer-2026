/**
 * powerups.js - Powerups and collectible coins.
 */
import { FIELD, GOAL, rand, clamp } from './physics.js';

export const POWERUP_TYPES = [
  { id: 'ice',     label: 'Hielo',     color: '#7fd4ff', icon: '❄️', weight: 1 },
  { id: 'gum',     label: 'Chicle',    color: '#ff8fcf', icon: '🍬', weight: 1 },
  { id: 'slime',   label: 'Baba',      color: '#7ed957', icon: '🫧', weight: 1 },
  { id: 'spring',  label: 'Resorte',   color: '#ffd34a', icon: '🌀', weight: 1 },
  { id: 'biggoal', label: 'Arco+',     color: '#ff9a5a', icon: '🥅', weight: 0.7 },
  { id: 'smallgoal',label:'Arco-',     color: '#b38cff', icon: '🤏', weight: 0.7 },
  { id: 'fireball',label: 'Fuego',     color: '#ff6a3a', icon: '🔥', weight: 0.8 }
];

export function createPowerup(typeId) {
  const def = POWERUP_TYPES.find(t => t.id === typeId) || POWERUP_TYPES[0];
  return {
    kind: 'powerup',
    type: def.id,
    def,
    x: rand(FIELD.left + 200, FIELD.right - 200),
    y: FIELD.top - 30,
    vy: rand(60, 100),
    vx: rand(-20, 20),
    r: 26,
    phase: rand(0, Math.PI * 2),
    dead: false,
    age: 0
  };
}

export function spawnRandomPowerup() {
  // weighted pick
  const total = POWERUP_TYPES.reduce((s, t) => s + t.weight, 0);
  let r = Math.random() * total;
  for (const t of POWERUP_TYPES) {
    r -= t.weight;
    if (r <= 0) return createPowerup(t.id);
  }
  return createPowerup('ice');
}

export function createCoin() {
  return {
    kind: 'coin',
    x: rand(FIELD.left + 120, FIELD.right - 120),
    y: FIELD.top - 20,
    vy: rand(90, 140),
    vx: rand(-15, 15),
    r: 18,
    phase: rand(0, Math.PI * 2),
    dead: false,
    age: 0,
    value: 1
  };
}

export function stepPickup(p, dt) {
  p.age += dt;
  p.phase += dt * 3;
  p.x += p.vx * dt + Math.sin(p.phase) * 0.4;
  p.y += p.vy * dt;
  // settle on ground
  const groundY = FIELD.groundY - p.r;
  if (p.y > groundY) {
    p.y = groundY;
    p.vy = 0;
    p.vx *= 0.9;
  }
  // expire after some time
  if (p.age > 12) p.dead = true;
}

export function drawPickup(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const bob = Math.sin(p.phase * 1.5) * 3;
  ctx.translate(0, bob);

  if (p.kind === 'coin') {
    drawCoin(ctx, p.r, p.phase);
  } else {
    drawPowerupBubble(ctx, p);
  }
  ctx.restore();
}

function drawCoin(ctx, r, phase) {
  // golden coin
  const squeeze = 0.75 + Math.abs(Math.cos(phase * 1.2)) * 0.25;
  ctx.save();
  ctx.scale(squeeze, 1);
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
  g.addColorStop(0, '#fff59a');
  g.addColorStop(0.4, '#ffd54a');
  g.addColorStop(1, '#d89a1a');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a86a0a';
  ctx.lineWidth = 3;
  ctx.stroke();
  // inner ring
  ctx.strokeStyle = '#f6e27a';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2); ctx.stroke();
  // $/star mark
  ctx.fillStyle = '#b87a10';
  ctx.font = `bold ${Math.floor(r * 1.1)}px Nunito, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', 1, 1);
  ctx.restore();
}

function drawPowerupBubble(ctx, p) {
  const r = p.r;
  const def = p.def;
  // bubble
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.2, 0, 0, r + 6);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.35, def.color);
  g.addColorStop(1, shade(def.color, -25));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = shade(def.color, -35);
  ctx.lineWidth = 2;
  ctx.stroke();

  // highlight
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.3, -r * 0.35, r * 0.28, r * 0.18, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // icon
  ctx.font = `${Math.floor(r * 1.1)}px serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(def.icon, 0, 2);
}

function shade(hex, percent) {
  const f = hex.startsWith('#') ? hex.slice(1) : hex;
  const t = percent < 0 ? 0 : 255;
  const p = Math.abs(percent) / 100;
  const R = parseInt(f.substring(0, 2), 16);
  const G = parseInt(f.substring(2, 4), 16);
  const B = parseInt(f.substring(4, 6), 16);
  const nR = Math.round((t - R) * p) + R;
  const nG = Math.round((t - G) * p) + G;
  const nB = Math.round((t - B) * p) + B;
  return `#${(0x1000000 + (nR << 16) + (nG << 8) + nB).toString(16).slice(1)}`;
}

/**
 * Apply a powerup to the player who collected it.
 * `game` is the main game state object.
 */
export function applyPowerup(game, player, opponent, powerup) {
  const type = powerup.type;
  game.addFloater(powerup.x, powerup.y - 30, powerup.def.label, powerup.def.color);

  switch (type) {
    case 'ice':
      opponent.frozen = 3.0;
      game.sfx.play('freeze');
      break;
    case 'gum': {
      // place gum trap on opponent's side ground
      game.gumTraps.push({
        x: opponent.x + opponent.facing * 60,
        y: FIELD.groundY - 8,
        r: 28,
        life: 8,
        dead: false
      });
      game.sfx.play('splat');
      break;
    }
    case 'slime':
      player.slimed = 7; // slime on boot for 7s
      game.sfx.play('splat');
      break;
    case 'spring':
      player.springed = 8;
      player.statsMod.jump *= 1.55; // temporary multiplier (will be managed)
      player._springBoosted = true;
      game.sfx.play('spring');
      // remove boost after duration via timeout in update
      setTimeoutSafe(game, () => {
        if (player._springBoosted) {
          player.statsMod.jump /= 1.55;
          player._springBoosted = false;
        }
      }, 8000);
      break;
    case 'biggoal':
      // enlarge opponent goal for a while
      {
        const target = opponent.side; // 'left' or 'right'
        game.goalMods[target].heightMul = 1.45;
        game.goalMods[target].timer = 8;
        game.sfx.play('power');
      }
      break;
    case 'smallgoal':
      {
        // shrink own goal (good for you)
        const target = player.side;
        game.goalMods[target].heightMul = 0.6;
        game.goalMods[target].timer = 8;
        game.sfx.play('power');
      }
      break;
    case 'fireball':
      game.ball.fireball = 5; // 5 seconds of fireball
      game.ball.lastTouchedBy = player.id;
      game.sfx.play('fire');
      break;
  }
}

// small helper to avoid piling timers when game resets; stores on game
function setTimeoutSafe(game, fn, ms) {
  const t = setTimeout(() => {
    if (game._disposed) return;
    fn();
  }, ms);
  game._timers.push(t);
}

export function drawGumTrap(ctx, g) {
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.fillStyle = '#ff7fc4';
  ctx.strokeStyle = '#d44a96';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, g.r, g.r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  // sticky highlight
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(-g.r * 0.25, -g.r * 0.1, g.r * 0.35, g.r * 0.12, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // stretch string
  ctx.strokeStyle = '#ff9fd6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(g.r * 0.2, -g.r * 0.2);
  ctx.quadraticCurveTo(g.r * 0.4, -g.r * 0.9, g.r * 0.1, -g.r * 1.1);
  ctx.stroke();
  ctx.restore();
}
