/**
 * physics.js - Simple 2D physics for Puppet Soccer 2026.
 */

export const W = 1280;
export const H = 720;

export const FIELD = {
  left: 60,
  right: W - 60,
  top: 80,
  groundY: 590, // ground line
  width: W - 120,
  centerX: W / 2
};

export const GOAL = {
  width: 42,
  height: 190,
  depth: 70,
  crossbarR: 8,
  topY: FIELD.groundY - 190
};

export const GRAVITY = 1800; // px/s^2
export const AIR_DRAG = 0.995;
export const GROUND_FRICTION = 0.82;
export const BALL_RADIUS = 28;
export const HEAD_RADIUS = 52;
export const MAX_BALL_SPEED = 1400;

export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function rand(min, max) { return Math.random() * (max - min) + min; }

export function dist(ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  return Math.hypot(dx, dy);
}

export function circleCircle(ax, ay, ar, bx, by, br) {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy);
  const minD = ar + br;
  if (d === 0 || d >= minD) return null;
  const overlap = minD - d;
  const nx = dx / d;
  const ny = dy / d;
  return { nx, ny, overlap, d };
}

/**
 * Resolve circle vs circle with velocity response.
 * Returns true if collided.
 */
export function resolveCircleCircle(a, b, restitution = 0.7) {
  const hit = circleCircle(a.x, a.y, a.r, b.x, b.y, b.r);
  if (!hit) return false;
  const { nx, ny, overlap } = hit;
  // separate (proportional to inverse mass)
  const ma = a.mass ?? 1;
  const mb = b.mass ?? 1;
  const total = ma + mb;
  a.x -= nx * overlap * (mb / total);
  a.y -= ny * overlap * (mb / total);
  b.x += nx * overlap * (ma / total);
  b.y += ny * overlap * (ma / total);

  // relative velocity
  const rvx = (b.vx || 0) - (a.vx || 0);
  const rvy = (b.vy || 0) - (a.vy || 0);
  const velAlongNormal = rvx * nx + rvy * ny;
  if (velAlongNormal > 0) return true; // separating
  const j = -(1 + restitution) * velAlongNormal / (1 / ma + 1 / mb);
  const ix = j * nx;
  const iy = j * ny;
  a.vx = (a.vx || 0) - ix / ma;
  a.vy = (a.vy || 0) - iy / ma;
  b.vx = (b.vx || 0) + ix / mb;
  b.vy = (b.vy || 0) + iy / mb;
  return true;
}

/**
 * Circle vs vertical/horizontal line segment (for goalposts/crossbar).
 */
export function resolveCircleSegment(ball, x1, y1, x2, y2, radius = GOAL.crossbarR, restitution = 0.75) {
  // closest point on segment
  const vx = x2 - x1;
  const vy = y2 - y1;
  const len2 = vx * vx + vy * vy;
  let t = 0;
  if (len2 > 0) t = clamp(((ball.x - x1) * vx + (ball.y - y1) * vy) / len2, 0, 1);
  const cx = x1 + vx * t;
  const cy = y1 + vy * t;
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const d = Math.hypot(dx, dy);
  const minD = ball.r + radius;
  if (d >= minD || d === 0) return false;
  const nx = dx / d;
  const ny = dy / d;
  const overlap = minD - d;
  ball.x += nx * overlap;
  ball.y += ny * overlap;
  const velN = ball.vx * nx + ball.vy * ny;
  if (velN < 0) {
    ball.vx -= (1 + restitution) * velN * nx;
    ball.vy -= (1 + restitution) * velN * ny;
  }
  return true;
}

/**
 * Step ball physics.
 */
export function stepBall(ball, dt) {
  ball.vy += GRAVITY * dt;
  ball.vx *= Math.pow(AIR_DRAG, dt * 60);
  ball.vy *= Math.pow(AIR_DRAG, dt * 60);

  // cap speed
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > MAX_BALL_SPEED) {
    const s = MAX_BALL_SPEED / sp;
    ball.vx *= s; ball.vy *= s;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.angle += ball.vx * dt * 0.02;

  // ground
  if (ball.y + ball.r > FIELD.groundY) {
    ball.y = FIELD.groundY - ball.r;
    ball.vy *= -0.65;
    ball.vx *= 0.985;
    if (Math.abs(ball.vy) < 40) ball.vy = 0;
  }
  // ceiling
  if (ball.y - ball.r < FIELD.top) {
    ball.y = FIELD.top + ball.r;
    ball.vy *= -0.7;
  }
  // side walls (above goal mouth only - goals handled separately)
  const inGoalMouthY = ball.y + ball.r * 0.3 > GOAL.topY;
  if (!inGoalMouthY) {
    if (ball.x - ball.r < FIELD.left) { ball.x = FIELD.left + ball.r; ball.vx *= -0.75; }
    if (ball.x + ball.r > FIELD.right) { ball.x = FIELD.right - ball.r; ball.vx *= -0.75; }
  } else {
    // allow into goal but clamp to back net
    const leftNetX = FIELD.left - GOAL.depth;
    const rightNetX = FIELD.right + GOAL.depth;
    if (ball.x - ball.r < leftNetX) { ball.x = leftNetX + ball.r; ball.vx *= -0.4; }
    if (ball.x + ball.r > rightNetX) { ball.x = rightNetX - ball.r; ball.vx *= -0.4; }
    // bounce off top wall outside field if above crossbar? (no)
  }
}

/**
 * Step puppet physics (movement, jump, gravity).
 */
export function stepPuppet(p, dt, input, world) {
  const stats = p.statsMod;
  const speed = 420 * stats.speed;
  const jumpV = 920 * stats.jump;

  if (p.frozen > 0) {
    p.frozen -= dt;
    p.vx *= 0.8;
    // frozen puppet can't move
  } else {
    // horizontal movement
    let move = 0;
    if (input.left) move -= 1;
    if (input.right) move += 1;

    // gum slow
    const gumSlow = p.gummed > 0 ? 0.15 : 1;
    if (p.gummed > 0) p.gummed -= dt;

    if (move !== 0) {
      p.vx += move * speed * 6 * dt * gumSlow;
      p.facing = move;
    } else {
      p.vx *= Math.pow(GROUND_FRICTION, dt * 60);
    }
    // clamp horizontal speed
    const maxVx = speed * gumSlow;
    p.vx = clamp(p.vx, -maxVx, maxVx);

    // jump
    if (input.jump && p.onGround) {
      p.vy = -jumpV;
      p.onGround = false;
    }
  }

  // gravity
  p.vy += GRAVITY * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  // ground
  const footY = FIELD.groundY;
  const headR = p.r;
  // puppet y is head center; boot hangs below. limit so boot touches ground.
  const bottomY = p.y + headR * 0.78 + headR * 0.65; // approx boot bottom
  if (bottomY > footY) {
    const dy = bottomY - footY;
    p.y -= dy;
    p.vy = 0;
    p.onGround = true;
  } else {
    p.onGround = false;
  }

  // bounds (keep within half field for own side mostly, but allow some freedom)
  const minX = FIELD.left + headR + 10;
  const maxX = FIELD.right - headR - 10;
  p.x = clamp(p.x, minX, maxX);

  // kick animation timer
  if (p.kickTimer > 0) {
    p.kickTimer -= dt;
    if (p.kickTimer <= 0) { p.kickTimer = 0; p.kicking = false; }
  }
  // kick cooldown
  if (p.kickCooldown > 0) p.kickCooldown -= dt;

  // blink
  p.blinkTimer -= dt;
  if (p.blinkTimer <= 0) {
    p.blink = p.blink > 0 ? 0 : 0.12;
    p.blinkTimer = p.blink > 0 ? 0.12 : rand(1.5, 3.5);
  }

  // slimed timer
  if (p.slimed > 0) p.slimed -= dt;
  if (p.springed > 0) p.springed -= dt;

  // squash/stretch based on vertical velocity
  const targetSquash = p.onGround ? 1 : clamp(1 - p.vy * 0.00025, 0.82, 1.18);
  p.squash = lerp(p.squash || 1, targetSquash, 0.2);
}
