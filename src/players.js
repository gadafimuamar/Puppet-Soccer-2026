/**
 * players.js - Team definitions and caricature puppet rendering.
 * Puppets are ONLY a big head + a boot attached directly under the jaw.
 */

export const TEAMS = {
  argentina: {
    id: 'argentina',
    name: 'Argentina',
    short: 'ARG',
    colors: { primary: '#74c0f2', secondary: '#ffffff', accent: '#f4c542', dark: '#2b5c8a' },
    flag: { type: 'stripes', colors: ['#74c0f2', '#ffffff', '#74c0f2'], emblem: 'sun' },
    skin: '#f2c9a0',
    hair: '#3a2314',
    hairStyle: 'messy',
    eyeColor: '#5a3a22',
    beard: 'light',
    headScale: 1.0,
    bootColor: '#141414',
    stats: { shot: 1.15, jump: 1.0, speed: 1.1 } // subtle identity
  },
  francia: {
    id: 'francia',
    name: 'Francia',
    short: 'FRA',
    colors: { primary: '#1f3d8a', secondary: '#ffffff', accent: '#d9392b', dark: '#0f1f4a' },
    flag: { type: 'vertical', colors: ['#1f3d8a', '#ffffff', '#d9392b'] },
    skin: '#8a5a3a',
    hair: '#1a120d',
    hairStyle: 'short',
    eyeColor: '#2a1a12',
    beard: 'none',
    headScale: 1.02,
    bootColor: '#1a1a6a',
    stats: { shot: 1.05, jump: 1.1, speed: 1.15 }
  },
  espana: {
    id: 'espana',
    name: 'España',
    short: 'ESP',
    colors: { primary: '#d9392b', secondary: '#f4c542', accent: '#d9392b', dark: '#8a1a12' },
    flag: { type: 'stripes', colors: ['#c62828', '#f4c542', '#c62828'], emblem: 'crest' },
    skin: '#e8be96',
    hair: '#3b2416',
    hairStyle: 'swept',
    eyeColor: '#4a2f1a',
    beard: 'stubble',
    headScale: 0.98,
    bootColor: '#2a1a1a',
    stats: { shot: 1.1, jump: 1.0, speed: 1.05 }
  },
  brasil: {
    id: 'brasil',
    name: 'Brasil',
    short: 'BRA',
    colors: { primary: '#f4c542', secondary: '#2e8b3a', accent: '#1f4ea3', dark: '#a67c00' },
    flag: { type: 'brasil', colors: ['#2e8b3a', '#f4c542', '#1f4ea3'] },
    skin: '#c98a5a',
    hair: '#1a120b',
    hairStyle: 'curly',
    eyeColor: '#2a1a12',
    beard: 'none',
    headScale: 1.0,
    bootColor: '#1a3a8a',
    stats: { shot: 1.1, jump: 1.15, speed: 1.05 }
  }
};

export const TEAM_LIST = Object.values(TEAMS);

export function getTeam(id) {
  return TEAMS[id] || TEAMS.argentina;
}

/** Draw a flag icon (for UI/scoreboard). */
export function drawFlag(ctx, x, y, w, h, team) {
  ctx.save();
  ctx.translate(x, y);
  // rounded clip
  roundRect(ctx, 0, 0, w, h, 4);
  ctx.clip();
  const f = team.flag;
  if (f.type === 'stripes') {
    const sh = h / f.colors.length;
    f.colors.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * sh, w, sh + 1); });
  } else if (f.type === 'vertical') {
    const sw = w / f.colors.length;
    f.colors.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(i * sw, 0, sw + 1, h); });
  } else if (f.type === 'brasil') {
    ctx.fillStyle = '#2e8b3a'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f4c542';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 3); ctx.lineTo(w - 3, h * 0.5); ctx.lineTo(w * 0.5, h - 3); ctx.lineTo(3, h * 0.5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1f4ea3';
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, h * 0.22, 0, Math.PI * 2); ctx.fill();
  }
  // emblem
  if (f.emblem === 'sun') {
    ctx.fillStyle = '#f4c542';
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, h * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e09a1a'; ctx.lineWidth = 1;
    ctx.stroke();
  } else if (f.emblem === 'crest') {
    ctx.fillStyle = '#8a1a12';
    ctx.fillRect(w * 0.25, h * 0.35, w * 0.18, h * 0.3);
  }
  ctx.restore();
  // border
  ctx.save();
  ctx.strokeStyle = '#5a3218';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 4);
  ctx.stroke();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Draw a puppet (big caricature head + boot). No body, no shirt, no legs.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} p - puppet state {x,y,facing,team,bootAngle,kickAnim,squash,blink,frozen,slimed}
 * @param {number} radius - head radius
 */
export function drawPuppet(ctx, p, radius) {
  const team = p.team;
  const r = radius * (team.headScale || 1);
  const facing = p.facing; // 1 = right, -1 = left
  const squash = p.squash || 1;
  const stretch = 2 - squash;

  ctx.save();
  ctx.translate(p.x, p.y);

  // shadow on ground (drawn relative, but caller may handle; small local shadow)
  // boot pivot point is just below jaw
  const jawY = r * 0.78 * squash;
  const bootPivotY = jawY + r * 0.08;

  // --- BOOT (behind when kicking forward?) drawn attached to jaw ---
  drawBoot(ctx, 0, bootPivotY, r, facing, p.bootAngle || 0, team, p);

  // --- HEAD ---
  ctx.save();
  ctx.scale(1 / squash * 0.98 + 0.02, squash);

  // neck stub (tiny, just connection) - very small, not a body
  ctx.fillStyle = shade(team.skin, -18);
  ctx.beginPath();
  ctx.ellipse(0, r * 0.62, r * 0.28, r * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();

  // head shape (caricature: big cranium, slightly wider top)
  const headGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.2, 0, 0, r * 1.05);
  headGrad.addColorStop(0, shade(team.skin, 18));
  headGrad.addColorStop(0.7, team.skin);
  headGrad.addColorStop(1, shade(team.skin, -22));
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  // custom head contour using bezier for caricature feel
  ctx.moveTo(0, -r * 1.02);
  ctx.bezierCurveTo(r * 0.65, -r * 1.05, r * 0.98, -r * 0.55, r * 0.95, r * 0.05);
  ctx.bezierCurveTo(r * 0.95, r * 0.45, r * 0.75, r * 0.78, r * 0.35, r * 0.88);
  // chin/jaw
  ctx.bezierCurveTo(r * 0.15, r * 0.98, -r * 0.15, r * 0.98, -r * 0.35, r * 0.88);
  ctx.bezierCurveTo(-r * 0.75, r * 0.78, -r * 0.95, r * 0.45, -r * 0.95, r * 0.05);
  ctx.bezierCurveTo(-r * 0.98, -r * 0.55, -r * 0.65, -r * 1.05, 0, -r * 1.02);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = shade(team.skin, -35);
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // cheek blush / shading
  ctx.fillStyle = 'rgba(255,120,100,0.10)';
  ctx.beginPath(); ctx.ellipse(-r * 0.45, r * 0.25, r * 0.22, r * 0.14, -0.2, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(r * 0.45, r * 0.25, r * 0.22, r * 0.14, 0.2, 0, Math.PI*2); ctx.fill();

  // ear
  drawEar(ctx, -facing * r * 0.92, r * 0.05, r * 0.18, facing, team.skin);
  drawEar(ctx, facing * r * 0.92, r * 0.05, r * 0.18, -facing, team.skin);

  // hair
  drawHair(ctx, r, team);

  // face features (directional)
  drawFace(ctx, r, facing, team, p);

  // headband / team accent (small detail)
  ctx.strokeStyle = team.colors.primary;
  ctx.lineWidth = r * 0.08;
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(0, -r * 0.15, r * 0.92, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.restore(); // head scale

  // frozen effect overlay
  if (p.frozen > 0) {
    drawIceOverlay(ctx, r);
  }

  ctx.restore();
}

function drawEar(ctx, x, y, s, side, skin) {
  ctx.save();
  ctx.fillStyle = skin;
  ctx.strokeStyle = shade(skin, -30);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(x, y, s * 0.55, s, side * 0.2, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x + side * s * 0.05, y, s * 0.25, s * 0.55, side * 0.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawHair(ctx, r, team) {
  const h = team.hair;
  ctx.save();
  ctx.fillStyle = h;
  ctx.strokeStyle = shade(h, -30);
  ctx.lineWidth = 2;

  if (team.hairStyle === 'messy') {
    // Messi-like messy dark top
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, -r * 0.15);
    ctx.bezierCurveTo(-r * 0.95, -r * 0.75, -r * 0.55, -r * 1.15, 0, -r * 1.12);
    ctx.bezierCurveTo(r * 0.55, -r * 1.15, r * 0.95, -r * 0.75, r * 0.85, -r * 0.15);
    ctx.bezierCurveTo(r * 0.75, -r * 0.45, r * 0.55, -r * 0.72, r * 0.25, -r * 0.78);
    ctx.bezierCurveTo(r * 0.05, -r * 0.95, -r * 0.2, -r * 0.7, -r * 0.45, -r * 0.82);
    ctx.bezierCurveTo(-r * 0.7, -r * 0.65, -r * 0.78, -r * 0.45, -r * 0.85, -r * 0.15);
    ctx.closePath();
    ctx.fill();
    // tufts
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      const tx = i * r * 0.22;
      ctx.moveTo(tx - r * 0.1, -r * 0.85);
      ctx.quadraticCurveTo(tx + i * r * 0.05, -r * 1.18 - Math.abs(i) * r * 0.02, tx + r * 0.12, -r * 0.86);
      ctx.fill();
    }
  } else if (team.hairStyle === 'short') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.88, -r * 0.1);
    ctx.bezierCurveTo(-r * 0.95, -r * 0.7, -r * 0.5, -r * 1.08, 0, -r * 1.08);
    ctx.bezierCurveTo(r * 0.5, -r * 1.08, r * 0.95, -r * 0.7, r * 0.88, -r * 0.1);
    ctx.bezierCurveTo(r * 0.78, -r * 0.45, r * 0.4, -r * 0.72, 0, -r * 0.78);
    ctx.bezierCurveTo(-r * 0.4, -r * 0.72, -r * 0.78, -r * 0.45, -r * 0.88, -r * 0.1);
    ctx.closePath(); ctx.fill();
  } else if (team.hairStyle === 'swept') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.88, -r * 0.05);
    ctx.bezierCurveTo(-r * 0.98, -r * 0.7, -r * 0.5, -r * 1.1, 0.05, -r * 1.1);
    ctx.bezierCurveTo(r * 0.6, -r * 1.1, r * 0.95, -r * 0.65, r * 0.85, -r * 0.05);
    ctx.bezierCurveTo(r * 0.7, -r * 0.35, r * 0.5, -r * 0.6, r * 0.1, -r * 0.82);
    ctx.bezierCurveTo(-r * 0.2, -r * 0.6, -r * 0.6, -r * 0.75, -r * 0.88, -r * 0.05);
    ctx.closePath(); ctx.fill();
    // side sweep
    ctx.beginPath();
    ctx.moveTo(r * 0.1, -r * 0.9);
    ctx.quadraticCurveTo(r * 0.75, -r * 0.95, r * 0.82, -r * 0.35);
    ctx.quadraticCurveTo(r * 0.55, -r * 0.7, r * 0.1, -r * 0.85);
    ctx.fillStyle = shade(h, 10);
    ctx.fill();
  } else if (team.hairStyle === 'curly') {
    // curly top
    for (let i = 0; i < 18; i++) {
      const a = Math.PI + (i / 17) * Math.PI;
      const cx = Math.cos(a) * r * 0.82;
      const cy = Math.sin(a) * r * 0.82 - r * 0.15;
      ctx.fillStyle = h;
      ctx.beginPath();
      ctx.arc(cx, cy * 0.9 - r * 0.15, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = h;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.6, r * 0.78, r * 0.45, 0, Math.PI, 0);
    ctx.fill();
  }

  // eyebrows
  ctx.strokeStyle = shade(h, -10);
  ctx.lineWidth = r * 0.07;
  ctx.lineCap = 'round';
  const bx = r * 0.28;
  const by = -r * 0.22;
  ctx.beginPath();
  ctx.moveTo(-bx - r * 0.18, by + r * 0.02);
  ctx.quadraticCurveTo(-bx, by - r * 0.1, -bx + r * 0.18, by);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(bx - r * 0.18, by);
  ctx.quadraticCurveTo(bx, by - r * 0.1, bx + r * 0.18, by + r * 0.02);
  ctx.stroke();

  ctx.restore();
}

function drawFace(ctx, r, facing, team, p) {
  const eyeY = -r * 0.02;
  const eyeX = r * 0.3;
  const eyeR = r * 0.16;
  const look = facing * r * 0.04;
  const blink = p.blink > 0;

  // eyes
  [-1, 1].forEach(side => {
    const ex = side * eyeX;
    // white
    ctx.fillStyle = '#fffaf5';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, eyeR * 1.05, blink ? eyeR * 0.15 : eyeR, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = shade(team.skin, -45);
    ctx.lineWidth = 1.8;
    ctx.stroke();
    if (!blink) {
      // iris
      ctx.fillStyle = team.eyeColor;
      ctx.beginPath();
      ctx.arc(ex + look, eyeY + r * 0.01, eyeR * 0.55, 0, Math.PI * 2);
      ctx.fill();
      // pupil
      ctx.fillStyle = '#1a120d';
      ctx.beginPath();
      ctx.arc(ex + look + facing * r * 0.015, eyeY + r * 0.01, eyeR * 0.28, 0, Math.PI * 2);
      ctx.fill();
      // highlight
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + look - r * 0.03, eyeY - r * 0.04, eyeR * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // nose (caricature)
  ctx.strokeStyle = shade(team.skin, -35);
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(facing * r * 0.02, -r * 0.15);
  ctx.quadraticCurveTo(facing * r * 0.18, r * 0.1, facing * r * 0.02, r * 0.18);
  ctx.quadraticCurveTo(-facing * r * 0.06, r * 0.2, -facing * r * 0.08, r * 0.14);
  ctx.stroke();

  // mouth
  const mx = facing * r * 0.05;
  const my = r * 0.42;
  ctx.strokeStyle = '#6a3a2a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (p.kicking) {
    // open mouth when kicking
    ctx.fillStyle = '#7a2a1a';
    ctx.ellipse(mx, my + r * 0.04, r * 0.18, r * 0.12, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f2f2f2';
    ctx.fillRect(mx - r * 0.1, my - r * 0.02, r * 0.2, r * 0.04);
  } else {
    ctx.moveTo(mx - r * 0.2, my);
    ctx.quadraticCurveTo(mx, my + r * 0.12, mx + r * 0.2, my - r * 0.02);
    ctx.stroke();
  }

  // beard/stubble
  if (team.beard === 'stubble') {
    ctx.fillStyle = 'rgba(60,35,20,0.12)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.55, r * 0.42, r * 0.28, 0, 0, Math.PI);
    ctx.fill();
  } else if (team.beard === 'light') {
    ctx.fillStyle = 'rgba(60,35,20,0.10)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.58, r * 0.38, r * 0.22, 0, 0, Math.PI);
    ctx.fill();
  }
}

function drawBoot(ctx, px, py, r, facing, angle, team, p) {
  ctx.save();
  ctx.translate(px, py);
  // pivot at top of boot (ankle area attached to jaw)
  ctx.rotate(angle);

  const bw = r * 0.95; // boot length
  const bh = r * 0.42; // boot height
  const dir = facing;

  // leg nub (very small sock, not a leg)
  ctx.fillStyle = '#f5f0e6';
  ctx.strokeStyle = '#b8a888';
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, -r * 0.12, -r * 0.05, r * 0.24, r * 0.22, 4);
  ctx.fill(); ctx.stroke();

  // boot body
  const bootGrad = ctx.createLinearGradient(0, 0, 0, bh);
  bootGrad.addColorStop(0, shade(team.bootColor, 25));
  bootGrad.addColorStop(1, shade(team.bootColor, -20));
  ctx.fillStyle = bootGrad;
  ctx.strokeStyle = shade(team.bootColor, -35);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  // boot shape pointing in facing direction
  const toe = dir * bw;
  const heel = -dir * bw * 0.25;
  ctx.moveTo(heel, r * 0.05);
  ctx.lineTo(heel, r * 0.28);
  ctx.quadraticCurveTo(heel, bh, dir * bw * 0.2, bh);
  ctx.lineTo(toe * 0.85, bh);
  ctx.quadraticCurveTo(toe, bh, toe, bh * 0.72);
  ctx.quadraticCurveTo(toe * 0.95, r * 0.18, dir * bw * 0.25, r * 0.08);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // sole
  ctx.fillStyle = '#e8dcc8';
  ctx.beginPath();
  ctx.moveTo(heel - dir * 2, bh);
  ctx.lineTo(toe * 0.88, bh);
  ctx.quadraticCurveTo(toe + dir * 2, bh, toe, bh + r * 0.1);
  ctx.lineTo(heel, bh + r * 0.1);
  ctx.quadraticCurveTo(heel - dir * 4, bh + r * 0.08, heel - dir * 2, bh);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a7a60';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // studs / tapones
  ctx.fillStyle = '#d8ccb8';
  const studY = bh + r * 0.1;
  for (let i = 0; i < 4; i++) {
    const sx = heel + dir * (r * 0.12 + i * bw * 0.26);
    ctx.beginPath();
    ctx.moveTo(sx - r * 0.05, studY);
    ctx.lineTo(sx + r * 0.05, studY);
    ctx.lineTo(sx + r * 0.035, studY + r * 0.1);
    ctx.lineTo(sx - r * 0.035, studY + r * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a7a60';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // stripes / detail
  ctx.strokeStyle = team.colors.secondary === '#ffffff' ? 'rgba(255,255,255,0.8)' : team.colors.accent;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(dir * bw * 0.05, r * 0.2);
  ctx.lineTo(dir * bw * 0.45, r * 0.28);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(dir * bw * 0.05, r * 0.32);
  ctx.lineTo(dir * bw * 0.4, r * 0.4);
  ctx.stroke();

  // laces
  ctx.strokeStyle = '#f0e8d8';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const lx = dir * bw * (0.0 + i * 0.1);
    ctx.beginPath();
    ctx.moveTo(lx - dir * r * 0.04, r * 0.12);
    ctx.lineTo(lx + dir * r * 0.04, r * 0.28);
    ctx.stroke();
  }

  // slime effect on boot
  if (p.slimed > 0) {
    ctx.fillStyle = 'rgba(120, 220, 80, 0.75)';
    for (let i = 0; i < 5; i++) {
      const gx = heel + dir * (r * 0.2 + i * bw * 0.2);
      ctx.beginPath();
      ctx.ellipse(gx, bh + r * 0.02, r * 0.1, r * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      // drip
      ctx.beginPath();
      ctx.moveTo(gx - r * 0.04, bh + r * 0.05);
      ctx.quadraticCurveTo(gx, bh + r * 0.28 + (i % 2) * r * 0.1, gx + r * 0.04, bh + r * 0.05);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawIceOverlay(ctx, r) {
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#a8dcff';
  roundRectPath(ctx, -r * 1.1, -r * 1.2, r * 2.2, r * 2.5, 18);
  ctx.fill();
  ctx.globalAlpha = 0.7;
  ctx.strokeStyle = '#d8f4ff';
  ctx.lineWidth = 4;
  ctx.stroke();
  // shine
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-r * 0.7, -r * 0.9);
  ctx.lineTo(-r * 0.5, -r * 0.2);
  ctx.moveTo(-r * 0.45, -r * 0.1);
  ctx.lineTo(-r * 0.35, 0.1 * r);
  ctx.stroke();
  // cracks
  ctx.globalAlpha = 0.25;
  ctx.strokeStyle = '#6ab8e8';
  ctx.beginPath();
  ctx.moveTo(r * 0.2, -r * 1.0); ctx.lineTo(r * 0.0, -r * 0.2); ctx.lineTo(r * 0.3, r * 0.4);
  ctx.stroke();
  ctx.restore();
}

function roundRectPath(ctx, x, y, w, h, rad) {
  rad = Math.min(rad, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function shade(hex, percent) {
  // hex like #rrggbb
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
