'use strict';
// =====================================================================
// Monster, minion, ally and boss painters. Every painter supports all
// six animations; evolved variants (v=1) get new palettes & features.
// =====================================================================

function genPose(anim, t) {
  const s = Math.sin(t * TAU);
  const o = { s, bob: 0, squash: 1, lean: 0, atk: 0, fall: 0, alpha: 1, step: s, hurt: anim === 'hurt' };
  if (anim === 'idle') { o.bob = s * 0.8; o.squash = 1 + s * 0.04; o.step = s * 0.2; }
  if (anim === 'walk') { o.bob = Math.abs(s) * 1.5; o.squash = 1 + s * 0.08; }
  if (anim === 'run') { o.bob = Math.abs(s) * 2.5; o.squash = 1 + s * 0.12; o.step = s * 1.6; o.lean = 0.12; }
  if (anim === 'attack') { const f = Math.round(t * 4) % 4; o.atk = [0.3, 1, 0.6, 0.2][f]; o.lean = [-0.1, 0.2, 0.15, 0][f]; }
  if (anim === 'hurt') { o.lean = -0.2; o.squash = 0.9; }
  if (anim === 'death') { o.fall = easeOut(Math.min(1, t * 1.4)); o.alpha = 1 - Math.max(0, (t - 0.5) / 0.5) * 0.9; o.squash = 1 - o.fall * 0.5; }
  return o;
}

// ---------- quadruped (wolves, ice beast, spirit beasts) ----------
function drawQuad(ctx, s, anim, t) {
  const o = genPose(anim, t), sc = s.scale || 1;
  ctx.save(); ctx.scale(sc, sc);
  P.shadow(ctx, 15, 4);
  if (s.aura) P.glow(ctx, 0, -6, 24, s.aura, 0.4);
  ctx.globalAlpha *= o.alpha;
  if (o.fall) { ctx.rotate(-o.fall * 0.5); ctx.scale(1, 1 - o.fall * 0.35); }
  ctx.rotate(o.lean * 0.5);
  const by = -11 - o.bob, c = s.color, d = shade(c, -0.25);
  const legs = [[-8, o.step * 3.5, true], [6, -o.step * 3.5, true], [-6, -o.step * 3.5, false], [8, o.step * 3.5, false]];
  for (const [lx, off, back] of legs) if (back) P.line(ctx, lx, by + 3, lx + off, -1, d, 3.6);
  if (s.tail) P.blob(ctx, [-12, by - 1, -20, by - 6 + o.s * 2, -23, by - 2 + o.s * 3, -12, by + 3], s.tail, { line: 1.2 });
  P.ell(ctx, 0, by, 14, 7.5, c, { line: 1.5 });
  if (s.mane) P.blob(ctx, [3, by - 7, 10, by - 9, 14, by - 3, 11, by + 4, 4, by + 2], s.mane, { line: 1.2 });
  if (s.spikes) for (let i = 0; i < 4; i++) P.poly(ctx, [-8 + i * 4, by - 6, -6 + i * 4, by - 12 - (i % 2) * 2, -4 + i * 4, by - 6], s.spikes, { line: 1 });
  for (const [lx, off, back] of legs) if (!back) P.line(ctx, lx, by + 3, lx + off, -1, c, 4);
  const hx = 13 + o.atk * 4, hy = by - 5;
  P.ell(ctx, hx, hy, 6.5, 6, c, { line: 1.4 });
  P.ell(ctx, hx + 6, hy + 2, 4, 3, s.snout || shade(c, 0.15), { line: 1.2 });
  P.ell(ctx, hx + 9.5, hy + 1, 1.3, 1.1, '#1a1020', { line: 0, flat: true });
  P.poly(ctx, [hx - 4, hy - 4, hx - 3, hy - 11, hx + 1, hy - 5], c, { line: 1.1 });
  P.poly(ctx, [hx, hy - 5, hx + 2, hy - 11, hx + 4, hy - 4], c, { line: 1.1 });
  P.eye(ctx, hx + 3, hy - 1, 1.3, '#1a1020', s.eye);
  if (o.atk > 0.5) { ctx.fillStyle = '#fff'; P.poly(ctx, [hx + 6, hy + 4, hx + 8, hy + 7, hx + 10, hy + 4], '#fff', { line: 0.6 }); }
  ctx.restore();
}

// ---------- slime ----------
function drawSlime(ctx, s, anim, t) {
  const o = genPose(anim, t), sc = s.scale || 1, c = s.color;
  ctx.save(); ctx.scale(sc, sc);
  const hop = anim === 'walk' || anim === 'run' ? Math.max(0, Math.sin(t * TAU)) * 7 : 0;
  P.shadow(ctx, 12 - hop * 0.4, 3.5);
  ctx.globalAlpha *= o.alpha;
  const sq = anim === 'walk' || anim === 'run' ? 1 + Math.cos(t * TAU) * 0.18 : o.squash;
  const w = 13 / Math.sqrt(sq), h = 11 * sq * (1 - o.fall * 0.6);
  const y = -hop;
  ctx.globalAlpha *= 0.92;
  P.blob(ctx, [-w, y, -w * 0.8, y - h, 0, y - h * 1.25, w * 0.8, y - h, w, y, 0, y + 1], c, { line: 1.6, amt: 0.45 });
  ctx.globalAlpha /= 0.92;
  if (s.crown) P.poly(ctx, [-5, y - h * 1.1, -6, y - h * 1.1 - 7, -2, y - h * 1.1 - 3, 0, y - h * 1.1 - 8, 2, y - h * 1.1 - 3, 6, y - h * 1.1 - 7, 5, y - h * 1.1], '#f0c040', { line: 1 });
  if (s.core) { P.glow(ctx, -2, y - h * 0.4, 6, s.core, 0.8); }
  P.highlight(ctx, -w * 0.45, y - h * 0.8, w * 0.28, h * 0.18, 0.6);
  if (o.fall < 0.6) { P.eye(ctx, 2, y - h * 0.55, 2, '#14301a', s.eye); P.eye(ctx, 7, y - h * 0.55, 1.8, '#14301a', s.eye); }
  if (o.atk > 0.5) { ctx.fillStyle = '#300'; ctx.beginPath(); ctx.ellipse(5, y - h * 0.25, 3, 2, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ---------- bat ----------
function drawBat(ctx, s, anim, t) {
  const o = genPose(anim, t), sc = s.scale || 1, c = s.color;
  ctx.save(); ctx.scale(sc, sc);
  P.shadow(ctx, 9, 2.5, 0.22);
  ctx.globalAlpha *= o.alpha;
  const fl = anim === 'death' ? 0 : Math.sin(t * TAU * 2);
  ctx.translate(0, -22 - Math.sin(t * TAU) * 2 + o.fall * 18);
  ctx.rotate(o.fall * 1.2);
  for (const dir of [-1, 1]) {
    const up = 6 + fl * 8;
    P.poly(ctx, [dir * 3, -2, dir * 10, -up - 2, dir * 19, -up + 2, dir * 16, 2, dir * 12, 0, dir * 9, 4, dir * 4, 3], s.wing || shade(c, -0.15), { line: 1.3 });
  }
  P.ell(ctx, 0, 0, 6, 6.5, c, { line: 1.4 });
  P.poly(ctx, [-4, -4, -5, -11, -1, -6], c, { line: 1 }); P.poly(ctx, [4, -4, 5, -11, 1, -6], c, { line: 1 });
  P.eye(ctx, -2, -1, 1.4, null, s.eye || '#ff3040'); P.eye(ctx, 2.5, -1, 1.4, null, s.eye || '#ff3040');
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-1.5, 2.5); ctx.lineTo(-0.8, 4.5); ctx.lineTo(0, 2.5); ctx.moveTo(0.8, 2.5); ctx.lineTo(1.5, 4.5); ctx.lineTo(2.2, 2.5); ctx.fill();
  ctx.restore();
}

// ---------- exploder (bloated volatile creature) ----------
function drawExploder(ctx, s, anim, t) {
  const o = genPose(anim, t), sc = s.scale || 1, c = s.color;
  ctx.save(); ctx.scale(sc, sc);
  P.shadow(ctx, 11, 3.5);
  ctx.globalAlpha *= o.alpha;
  const step = Math.sin(t * TAU) * (anim === 'run' || anim === 'walk' ? 3 : 0.5);
  P.ell(ctx, -4 + step, -2, 3, 2.2, shade(c, -0.3), { line: 1.2 }); P.ell(ctx, 4 - step, -2, 3, 2.2, shade(c, -0.3), { line: 1.2 });
  const pulse = 1 + (anim === 'attack' ? o.atk * 0.25 : Math.sin(t * TAU * 2) * 0.04);
  const r = 11 * pulse;
  P.ell(ctx, 0, -14 - o.bob, r, r * 0.95 * o.squash, c, { line: 1.6, amt: 0.4 });
  // glowing cracks
  ctx.strokeStyle = s.glow || '#ffb030'; ctx.lineWidth = 1.4; ctx.beginPath();
  ctx.moveTo(-6, -18); ctx.lineTo(-2, -14); ctx.lineTo(-5, -9); ctx.moveTo(4, -21); ctx.lineTo(2, -16); ctx.lineTo(7, -12); ctx.stroke();
  P.glow(ctx, 0, -14, r * 1.5, s.glow || '#ffb030', anim === 'attack' ? 0.7 : 0.25);
  P.eye(ctx, 2, -17 - o.bob, 1.8, null, '#fff3a0'); P.eye(ctx, 7, -17 - o.bob, 1.6, null, '#fff3a0');
  // fuse
  P.line(ctx, -2, -25 - o.bob, -5, -31 - o.bob, '#5a4030', 1.6);
  P.glow(ctx, -5, -32 - o.bob, 5 + Math.sin(t * TAU * 4) * 2, '#ffd040', 0.9);
  ctx.restore();
}

// ---------- spider (crawlers, spiderlings, spider queen) ----------
function drawSpider(ctx, s, anim, t) {
  const o = genPose(anim, t), sc = s.scale || 1, c = s.color;
  ctx.save(); ctx.scale(sc, sc);
  P.shadow(ctx, 17, 5);
  if (s.aura) P.glow(ctx, 0, -6, 28, s.aura, 0.35);
  ctx.globalAlpha *= o.alpha;
  if (o.fall) ctx.scale(1, 1 - o.fall * 0.4);
  const by = -9 - o.bob * 0.5, d = shade(c, -0.3);
  for (let side = 0; side < 2; side++) for (let i = 0; i < 4; i++) {
    const back = side === 0, ph = Math.sin(t * TAU * (anim === 'run' ? 2 : 1) + i * 1.6 + side * Math.PI) * (anim === 'idle' ? 0.5 : 3);
    const ax = -5 + i * 4, kx = ax - 5 + i * 3 + ph, ky = by - 9 + (back ? -2 : 0), fx = ax - 8 + i * 5.5 + ph * 1.3, fy = back ? -3 : 1;
    const col = back ? d : shade(c, -0.1), lw = s.legW || 2.4;
    P.line(ctx, ax, by, kx, ky, col, lw); P.line(ctx, kx, ky, fx, fy + (o.fall ? -o.fall * 5 : 0), col, lw * 0.85);
  }
  P.ell(ctx, -9, by - 2, 10, 8.5, s.abdomen || c, { line: 1.5 });
  if (s.mark) { P.poly(ctx, [-12, by - 6, -9, by - 1, -6, by - 6, -9, by + 3], s.mark, { line: 0.8 }); }
  if (s.glowSpots) { for (const [x, y] of [[-14, by - 2], [-6, by - 6], [-10, by + 3]]) P.glow(ctx, x, y, 3.5, s.glowSpots, 0.9); }
  P.ell(ctx, 4, by - 1, 7, 6, c, { line: 1.4 });
  if (s.crown) P.poly(ctx, [0, by - 6, -1, by - 13, 2, by - 9, 4, by - 14, 6, by - 9, 9, by - 13, 8, by - 6], '#f0c040', { line: 1 });
  for (const [x, y, r] of [[7, by - 3, 1.5], [9.5, by - 2, 1.2], [6, by - 0.5, 1.1], [9, by + 0.5, 0.9]]) P.eye(ctx, x, y, r, null, s.eye || '#ff3040');
  const m = o.atk * 2;
  P.poly(ctx, [10, by + 1, 13 + m, by + 3, 10, by + 4], '#2a1a20', { line: 0.8 });
  ctx.restore();
}

// ---------- void monster (tentacled eye) ----------
function drawVoid(ctx, s, anim, t) {
  const o = genPose(anim, t), sc = s.scale || 1, c = s.color;
  ctx.save(); ctx.scale(sc, sc);
  P.shadow(ctx, 15, 4, 0.4);
  P.glow(ctx, 0, -16, 30, s.aura || '#8a3aff', 0.35);
  ctx.globalAlpha *= o.alpha;
  ctx.translate(0, -16 - Math.sin(t * TAU) * 2);
  if (o.fall) ctx.scale(1 + o.fall * 0.4, 1 - o.fall * 0.6);
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * 0.2 + i / 5 * Math.PI * 0.6, w = Math.sin(t * TAU + i) * 4;
    const x1 = Math.cos(a) * 10, y1 = Math.sin(a) * 9, x2 = Math.cos(a) * 18 + w, y2 = Math.sin(a) * 18 + 2;
    ctx.lineCap = 'round'; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 5.5; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(x2 - w, y2 - 6, x2, y2); ctx.stroke();
    ctx.strokeStyle = shade(c, -0.15); ctx.lineWidth = 3.2; ctx.stroke();
  }
  P.blob(ctx, [-14, 0, -12, -11, 0, -15, 12, -11, 14, 0, 9, 9, -9, 9], c, { line: 1.6, amt: 0.45 });
  const er = 6 + o.atk * 1.5;
  P.ell(ctx, 1, -2, er, er * 0.9, '#f4ecff', { line: 1.3 });
  P.glow(ctx, 2, -2, er * 1.3, s.eye || '#c040ff', 0.6);
  P.ell(ctx, 2.5, -2, er * 0.45, er * 0.7, s.eye || '#c040ff', { line: 0 });
  ctx.fillStyle = '#100018'; ctx.beginPath(); ctx.ellipse(2.5, -2, 1, er * 0.5, 0, 0, TAU); ctx.fill();
  if (s.spikes) for (let i = 0; i < 5; i++) P.poly(ctx, [-10 + i * 5, -10 + Math.abs(i - 2) * 2, -8 + i * 5, -19 + Math.abs(i - 2) * 3, -6 + i * 5, -10 + Math.abs(i - 2) * 2], s.spikes, { line: 1 });
  ctx.restore();
}

// ---------- spirit wisp (soul reaper summons, protective spirit) ----------
function drawSpirit(ctx, s, anim, t) {
  const o = genPose(anim, t), sc = s.scale || 1, c = s.color;
  ctx.save(); ctx.scale(sc, sc);
  P.shadow(ctx, 6, 2, 0.15);
  ctx.globalAlpha *= o.alpha * 0.9;
  ctx.translate(0, -18 - Math.sin(t * TAU) * 2.5);
  P.glow(ctx, 0, 0, 18, c, 0.5);
  const w = Math.sin(t * TAU) * 3;
  P.blob(ctx, [-7, 0, -5, -8, 0, -10, 5, -8, 7, 0, 3 + w, 8, 0, 14 + w, -3 + w, 8], c, { line: 1.2, amt: 0.5 });
  P.eye(ctx, -2, -3, 1.5, null, s.eye || '#ffffff'); P.eye(ctx, 2.5, -3, 1.5, null, s.eye || '#ffffff');
  ctx.restore();
}

// ---------- stone golem (boss) ----------
function drawGolem(ctx, s, anim, t) {
  const o = genPose(anim, t), sc = s.scale || 1, c = s.color, d = shade(c, -0.25);
  ctx.save(); ctx.scale(sc, sc);
  P.shadow(ctx, 26, 7, 0.4);
  if (s.aura) P.glow(ctx, 0, -20, 40, s.aura, 0.3);
  ctx.globalAlpha *= o.alpha;
  if (o.fall) { ctx.translate(0, o.fall * 6); ctx.scale(1 + o.fall * 0.2, 1 - o.fall * 0.5); }
  const by = -o.bob, st = o.step * 3;
  P.rr(ctx, -15 + st, -16 + by, 11, 17, 4, d, { line: 1.6 }); P.rr(ctx, 4 - st, -16 + by, 11, 17, 4, c, { line: 1.6 });
  P.blob(ctx, [-22, -22 + by, -20, -46 + by, 0, -52 + by, 20, -46 + by, 23, -22 + by, 10, -12 + by, -10, -12 + by], c, { line: 1.8, amt: 0.4 });
  // cracks / runes
  ctx.strokeStyle = s.rune || '#5ad0ff'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-8, -40 + by); ctx.lineTo(-3, -33 + by); ctx.lineTo(-8, -26 + by); ctx.moveTo(6, -44 + by); ctx.lineTo(9, -36 + by); ctx.lineTo(5, -30 + by); ctx.stroke();
  P.glow(ctx, 0, -34 + by, 10, s.rune || '#5ad0ff', 0.6);
  if (s.moss) { P.blob(ctx, [-18, -44 + by, -8, -50 + by, 2, -47 + by, -10, -42 + by], s.moss, { line: 1 }); }
  // head
  P.rr(ctx, -6, -62 + by, 16, 13, 4, shade(c, 0.05), { line: 1.6 });
  P.glow(ctx, 3, -56 + by, 5, s.eye || '#5ad0ff', 1); P.glow(ctx, 8, -56 + by, 4, s.eye || '#5ad0ff', 1);
  if (s.crystals) for (const [x, y] of [[-16, -50], [14, -52], [-2, -64]]) P.poly(ctx, [x - 3, y + by, x, y - 9 + by, x + 3, y + by], s.crystals, { line: 1.1 });
  // arms
  const atk = o.atk;
  const armY = -44 + by - atk * 14;
  P.blob(ctx, [-24, -44 + by, -32, armY + 10, -30, armY + 24, -20, armY + 22, -18, -36 + by], d, { line: 1.6 });
  P.blob(ctx, [20, -44 + by, 30, armY + 10, 30 + atk * 4, armY + 26, 20, armY + 24, 17, -36 + by], c, { line: 1.6 });
  P.ell(ctx, 26 + atk * 3, armY + 27, 8, 7, shade(c, 0.05), { line: 1.5 });
  P.ell(ctx, -26, armY + 25, 7, 6, d, { line: 1.5 });
  if (s.shielded) { P.glow(ctx, 0, -32, 40, '#a0d8ff', 0.4); }
  ctx.restore();
}

// ---------- ancient dragon (boss) ----------
function drawDragon(ctx, s, anim, t) {
  const o = genPose(anim, t), sc = s.scale || 1, c = s.color, d = shade(c, -0.3), belly = s.belly || '#e8c070';
  ctx.save(); ctx.scale(sc, sc);
  P.shadow(ctx, 30, 8, 0.4);
  ctx.globalAlpha *= o.alpha;
  if (o.fall) { ctx.translate(0, o.fall * 4); ctx.rotate(-o.fall * 0.25); ctx.scale(1, 1 - o.fall * 0.3); }
  const fl = anim === 'death' ? -0.5 : Math.sin(t * TAU), by = -18 - o.bob;
  // tail
  P.blob(ctx, [-12, by + 2, -30, by + 4 + fl * 2, -46, by - 2 + fl * 4, -50, by + 2 + fl * 4, -32, by + 10, -10, by + 8], d, { line: 1.6 });
  P.poly(ctx, [-48, by + fl * 4 - 3, -58, by + fl * 4, -49, by + fl * 4 + 5], s.spike || '#e04030', { line: 1.2 });
  // far wing
  const wy = by - 14, up = 22 + fl * 14;
  P.poly(ctx, [-4, wy, -14, wy - up, -40, wy - up + 8, -36, wy - 4, -28, wy + 2, -18, wy - 1, -12, wy + 6], shade(s.wing || c, -0.25), { line: 1.5 });
  // legs back
  P.rr(ctx, -12 - o.step * 3, by + 4, 7, 14, 3, d, { line: 1.4 });
  P.ell(ctx, 0, by, 24, 14, c, { line: 1.8, amt: 0.4 });
  P.ell(ctx, 2, by + 5, 16, 6, belly, { line: 1.2 });
  for (let i = 0; i < 5; i++) P.poly(ctx, [-14 + i * 6, by - 12, -11 + i * 6, by - 20 + Math.abs(i - 2), -8 + i * 6, by - 12], s.spike || '#e04030', { line: 1 });
  P.rr(ctx, 8 + o.step * 3, by + 6, 7, 13, 3, c, { line: 1.4 });
  // neck & head
  const atk = o.atk;
  const nx = 22, ny = by - 10 - atk * 2;
  P.blob(ctx, [14, by - 6, 22, ny - 10, 30, ny - 14, 34, ny - 6, 24, by + 4], c, { line: 1.6 });
  const hx = 36 + atk * 4, hy = ny - 12;
  P.blob(ctx, [hx - 9, hy - 6, hx + 2, hy - 9, hx + 15, hy - 4, hx + 16, hy + 1, hx + 4 + atk * 2, hy + 3 + atk * 4, hx - 8, hy + 5], c, { line: 1.6 });
  if (atk > 0.4) P.poly(ctx, [hx + 2, hy + 2, hx + 14, hy + 2 + atk * 3, hx + 3, hy + 6 + atk * 4], '#5a1018', { line: 1 });
  P.poly(ctx, [hx - 6, hy - 5, hx - 16, hy - 15, hx - 3, hy - 8], s.horn || '#efe0c0', { line: 1.2 });
  P.poly(ctx, [hx - 1, hy - 7, hx - 7, hy - 18, hx + 2, hy - 9], s.horn || '#efe0c0', { line: 1.2 });
  P.eye(ctx, hx + 4, hy - 3, 1.8, null, s.eye || '#ffd040');
  if (atk > 0.5) P.glow(ctx, hx + 18, hy + 2, 12, '#ff8020', 0.9);
  // near wing
  P.poly(ctx, [6, wy + 2, 0, wy - up - 6, 30, wy - up + 2, 34, wy - 2, 26, wy + 2, 18, wy - 1, 12, wy + 8], s.wing || c, { line: 1.6 });
  ctx.strokeStyle = shade(s.wing || c, -0.4); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(6, wy + 2); ctx.lineTo(30, wy - up + 2); ctx.moveTo(6, wy + 2); ctx.lineTo(34, wy - 2); ctx.stroke();
  if (s.aura) P.glow(ctx, 0, by, 50, s.aura, 0.2);
  ctx.restore();
}

// ---------- totems & ward crystals (stationary objective targets) ----------
function drawTotem(ctx, s, anim, t) {
  const o = genPose(anim, t), c = s.color, g = s.glow;
  ctx.save(); ctx.globalAlpha *= o.alpha;
  P.shadow(ctx, 15, 4, 0.35);
  const bob = Math.sin(t * TAU) * 1.5;
  P.glow(ctx, 0, -26 + bob, 26, g, 0.35 + 0.15 * Math.sin(t * TAU));
  if (s.crystal) {
    P.poly(ctx, [0, -52 + bob, 11, -30 + bob, 6, -4, -6, -4, -11, -30 + bob], c, { line: 1.6, amt: 0.5 });
    P.poly(ctx, [0, -52 + bob, 4, -30 + bob, 0, -8, -4, -30 + bob], shade(c, 0.45), { line: 0, flat: true });
    P.poly(ctx, [-13, -2, -16, -16, -9, -10], c, { line: 1.1, amt: 0.4 }); P.poly(ctx, [13, -2, 16, -18, 9, -10], c, { line: 1.1, amt: 0.4 });
  } else {
    P.rr(ctx, -11, -44, 22, 42, 4, c, { line: 1.6 });
    P.rr(ctx, -14, -8, 28, 8, 3, shade(c, -0.2), { line: 1.4 });
    P.rr(ctx, -13, -50, 26, 10, 4, shade(c, 0.1), { line: 1.4 });
    P.poly(ctx, [-13, -46, -21, -56, -9, -50], s.horn || '#e8dcc0', { line: 1.1 }); P.poly(ctx, [13, -46, 21, -56, 9, -50], s.horn || '#e8dcc0', { line: 1.1 });
    P.eye(ctx, -4.5, -36, 2.2, null, g); P.eye(ctx, 4.5, -36, 2.2, null, g);
    ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-6, -26); ctx.lineTo(0, -18); ctx.lineTo(6, -26); ctx.moveTo(0, -18); ctx.lineTo(0, -10); ctx.stroke();
  }
  ctx.restore();
}

// Data-driven enemy looks: humanoid specs reuse the hero rig
const ENEMY_LOOKS = {
  slime: { p: drawSlime, w: 40, h: 40, s: { color: '#5ccf4a' }, e: { color: '#3aa8a0', core: '#c0fff0', crown: true } },
  slimelet: { p: drawSlime, w: 30, h: 30, s: { color: '#7ade5c', scale: 0.6 }, e: { color: '#4ac8c0', scale: 0.6 } },
  zombie: { p: drawHumanoid, w: 48, h: 56, s: { skin: '#8fb07a', hair: '#3a3020', hairStyle: 'short', torso: '#5a6a4a', torsoStyle: 'rags', pants: '#4a3a30', boots: '#2a2018', eyeGlow: '#e8ff60', mouth: true, blush: false, attackStyle: 'stab', weapon: { type: 'none' }, body: 'normal' }, e: { skin: '#7a90a0', torso: '#3a3a5a', eyeGlow: '#60e0ff', shoulders: '#5a5a6a', horns: '#aab' } },
  goblin: { p: drawHumanoid, w: 48, h: 52, s: { skin: '#7cc04a', hairStyle: 'none', ears: true, torso: '#8a5a30', torsoStyle: 'leather', trim: '#c09040', pants: '#5a4028', boots: '#3a2818', eyeColor: '#300', fangs: true, blush: false, weapon: { type: 'dagger', color: '#c0c4cc' }, attackStyle: 'stab', body: 'slim', scale: 0.85, headR: 8.8 }, e: { skin: '#c05a3a', torso: '#3a2a3a', helmet: 'mask', helmColor: '#202030', weapon: { type: 'dagger', color: '#e04040', glow: '#ff4040' } } },
  skeleton: { p: drawHumanoid, w: 50, h: 56, s: { skin: '#e8e0cc', skull: true, hairStyle: 'none', torsoStyle: 'bones', pants: '#2a2030', boots: '#4a4050', eyeGlow: '#60d0ff', weapon: { type: 'sword', color: '#b0b4bc', hilt: '#6a5a40' }, offhand: { type: 'shield', color: '#6a5040', trim: '#9a9aa0' }, attackStyle: 'swing', body: 'slim', neck: false, blush: false }, e: { eyeGlow: '#ff4040', helmet: 'horned', helmColor: '#3a3040', weapon: { type: 'greatsword', color: '#c0b8ff', glow: '#8060ff' }, offhand: { type: 'shield', color: '#2a2040', trim: '#8060ff' } } },
  skelminion: { p: drawHumanoid, w: 48, h: 56, s: { skin: '#e8e0cc', skull: true, hairStyle: 'none', torsoStyle: 'bones', pants: '#2a2030', boots: '#4a4050', eyeGlow: '#80ff80', weapon: { type: 'sword', color: '#a0a4ac', size: 0.8 }, attackStyle: 'swing', body: 'slim', neck: false, scale: 0.9 }, e: { eyeGlow: '#ff4040' } },
  orc: { p: drawHumanoid, w: 60, h: 64, s: { skin: '#6a9a50', hairStyle: 'mohawk', hair: '#2a2018', torso: '#6a4a30', torsoStyle: 'leather', trim: '#a08050', shoulders: '#7a7a80', shoulderSpikes: '#d0d0d0', pants: '#4a3828', boots: '#2a2018', belt: '#3a2818', fangs: true, eyeColor: '#400', blush: false, weapon: { type: 'club', size: 1.15 }, attackStyle: 'heavy', body: 'huge', scale: 1.15 }, e: { skin: '#9a5040', hair: '#e8e8e8', torso: '#3a2a2a', shoulders: '#4a3a3a', shoulderSpikes: '#e04030', weapon: { type: 'axe', double: true, size: 1.3, color: '#e04030' }, helmet: 'horned', helmColor: '#4a3a3a' } },
  bat: { p: drawBat, w: 44, h: 44, oy: 40, s: { color: '#5a3a6a', wing: '#3a2448', eye: '#ff3040' }, e: { color: '#8a1a2a', wing: '#5a0a1a', eye: '#ffd040' } },
  darkmage: { p: drawHumanoid, w: 50, h: 70, s: { skin: '#b0a0c0', hairStyle: 'none', helmet: 'hood', helmColor: '#3a2050', hoodTrim: '#b060ff', torso: '#3a2050', torsoStyle: 'robe', trim: '#b060ff', eyeGlow: '#c060ff', weapon: { type: 'staff', gem: '#c060ff', hilt: '#3a2a30' }, attackStyle: 'cast', robeRunes: '#c060ff' }, e: { helmColor: '#5a1020', torso: '#5a1020', trim: '#ff6040', hoodTrim: '#ff6040', eyeGlow: '#ff6040', weapon: { type: 'staff', gem: '#ff6040', head: 'skull' }, robeRunes: '#ff6040' } },
  exploder: { p: drawExploder, w: 40, h: 50, s: { color: '#a0604a', glow: '#ffb030' }, e: { color: '#5a4a8a', glow: '#c060ff' } },
  darkknight: { p: drawHumanoid, w: 60, h: 66, s: { skin: '#aaa', helmet: 'greathelm', helmColor: '#3a3a48', helmTrim: '#8a2030', eyeGlow: '#ff3030', plume: '#8a2030', torso: '#3a3a48', torsoStyle: 'plate', trim: '#8a2030', shoulders: '#4a4a58', shoulderSpikes: '#8a8a98', pants: '#2a2a34', boots: '#2a2a34', gloves: '#3a3a48', cape: '#6a1020', weapon: { type: 'greatsword', color: '#a0a4b4', hilt: '#8a2030' }, attackStyle: 'heavy', body: 'bulky', scale: 1.15 }, e: { helmColor: '#1a1a24', torso: '#1a1a24', trim: '#40ffb0', helmTrim: '#40ffb0', eyeGlow: '#40ffb0', plume: '#40ffb0', cape: '#0a3a2a', weapon: { type: 'greatsword', color: '#60ffc0', glow: '#40ffb0' } } },
  stalker: { p: drawHumanoid, w: 50, h: 60, s: { skin: '#2a2438', hairStyle: 'none', helmet: 'hood', helmColor: '#1a1428', torso: '#1a1428', torsoStyle: 'shadow', noLegs: true, floating: true, eyeGlow: '#ff40a0', weapon: { type: 'claws', color: '#d0c0e0', glow: '#ff40a0' }, offhand: { type: 'claws', color: '#d0c0e0' }, attackStyle: 'stab', blush: false }, e: { eyeGlow: '#40e0ff', weapon: { type: 'claws', color: '#a0f0ff', glow: '#40e0ff' }, aura: '#40e0ff' } },
  venom: { p: drawSpider, w: 56, h: 40, s: { color: '#4a6a2a', abdomen: '#5a8a2a', mark: '#c0ff40', eye: '#e0ff40', legW: 2.2, scale: 0.9 }, e: { color: '#2a3a5a', abdomen: '#3a2a6a', mark: '#ff40c0', eye: '#ff40c0', glowSpots: '#ff40c0', scale: 1 } },
  spiderling: { p: drawSpider, w: 40, h: 30, s: { color: '#4a3a3a', abdomen: '#6a3a3a', eye: '#ff4040', scale: 0.5, legW: 2 }, e: { color: '#2a2a3a', abdomen: '#3a2a5a', eye: '#c060ff', scale: 0.55 } },
  reaper: { p: drawHumanoid, w: 60, h: 72, s: { skin: '#e8e0cc', skull: true, hairStyle: 'none', helmet: 'hood', helmColor: '#202028', torso: '#202028', torsoStyle: 'shadow', noLegs: true, wisp: true, floating: true, eyeGlow: '#60ffd0', weapon: { type: 'scythe', color: '#b0c0c8', glow: '#60ffd0' }, attackStyle: 'swing', blush: false, neck: false }, e: { eyeGlow: '#ff3040', helmColor: '#3a0a10', torso: '#3a0a10', weapon: { type: 'scythe', color: '#ff8080', glow: '#ff3040' }, aura: '#ff3040' } },
  firedemon: { p: drawHumanoid, w: 60, h: 66, s: { skin: '#d0402a', hairStyle: 'none', horns: '#3a2018', torso: '#7a2018', torsoStyle: 'rags', pants: '#3a1810', boots: '#2a1008', eyeGlow: '#ffd040', fangs: true, tail: '#b0302a', wings: { style: 'bat', color: '#6a1a14', span: 18, up: 12 }, weapon: { type: 'none' }, attackStyle: 'cast', aura: '#ff6020', body: 'bulky', blush: false }, e: { skin: '#3a2a5a', torso: '#1a1030', tail: '#3a2a5a', eyeGlow: '#40ffff', aura: '#40a0ff', wings: { style: 'bat', color: '#1a1040', span: 20, up: 14 } } },
  icebeast: { p: drawQuad, w: 56, h: 44, s: { color: '#b8d8f0', mane: '#e8f4ff', snout: '#d8ecff', spikes: '#80c8ff', eye: '#40a0ff', tail: '#a0c8e8', scale: 1.3 }, e: { color: '#4a6aa0', mane: '#c0e0ff', spikes: '#e0f8ff', eye: '#ffffff', aura: '#80e0ff', scale: 1.4 } },
  necro: { p: drawHumanoid, w: 50, h: 72, s: { skin: '#c8c0b0', hairStyle: 'long', hair: '#e0e0e0', helmet: 'hood', helmColor: '#1a2a1a', hoodTrim: '#60ff80', torso: '#1a2a1a', torsoStyle: 'robe', trim: '#60ff80', eyeGlow: '#60ff80', weapon: { type: 'staff', head: 'skull', gem: '#60ff80', hilt: '#2a2020' }, attackStyle: 'cast', robeRunes: '#60ff80', shoulders: '#d8d0c0' }, e: { helmColor: '#2a0a2a', torso: '#2a0a2a', trim: '#ff40ff', hoodTrim: '#ff40ff', eyeGlow: '#ff40ff', weapon: { type: 'staff', head: 'skull', gem: '#ff40ff' }, aura: '#ff40ff' } },
  voidm: { p: drawVoid, w: 56, h: 60, oy: 52, s: { color: '#2a1a4a', eye: '#c040ff', aura: '#8a3aff' }, e: { color: '#0a0a1a', eye: '#ff3060', aura: '#ff3060', spikes: '#ff3060' } },
  spirit: { p: drawSpirit, w: 36, h: 44, oy: 40, s: { color: '#80ffe0' }, e: { color: '#ff8080' } },
  imp: { p: drawHumanoid, w: 44, h: 50, s: { skin: '#e0502a', hairStyle: 'none', horns: '#2a1a10', torso: '#8a2a18', torsoStyle: 'rags', pants: '#3a1810', boots: '#2a1008', eyeGlow: '#ffe040', fangs: true, tail: '#c0402a', weapon: { type: 'spear', size: 0.6, color: '#ffb040' }, attackStyle: 'stab', body: 'slim', scale: 0.75, blush: false, wings: { style: 'bat', color: '#5a1a14', span: 12, up: 8 } }, e: { skin: '#5a3a8a', tail: '#5a3a8a', eyeGlow: '#40ffff' } },
  whelp: { p: drawDragon, w: 64, h: 50, s: { color: '#c0402a', wing: '#e0603a', belly: '#f0c080', scale: 0.45 }, e: { color: '#3a2a6a', wing: '#6a4aa0', belly: '#c0a0ff', scale: 0.5 } },
  totem: { p: drawTotem, w: 50, h: 66, s: { color: '#6a5a50', glow: '#ff4060' }, e: { color: '#3a3040', glow: '#c060ff' } },
  wardcrystal: { p: drawTotem, w: 44, h: 62, s: { color: '#70b8ff', glow: '#80e0ff', crystal: true }, e: { color: '#c080ff', glow: '#e0a0ff', crystal: true } },
  treasuregob: { p: drawHumanoid, w: 50, h: 54, s: { skin: '#7cc04a', hairStyle: 'none', ears: true, helmet: 'hood', helmColor: '#c89a30', hoodTrim: '#ffe070', torso: '#c89a30', torsoStyle: 'leather', trim: '#ffe070', pants: '#5a4028', boots: '#3a2818', eyeColor: '#300', fangs: true, blush: false, weapon: { type: 'none' }, offhand: { type: 'none' }, cape: '#8a5a20', capeLen: 10, attackStyle: 'stab', body: 'slim', scale: 0.9, headR: 8.8, aura: '#ffd040' }, e: { torso: '#e0c040' } },
  // bosses
  lich: { p: drawHumanoid, w: 130, h: 150, oy: 140, R: 1.6, s: { skin: '#d8e0e8', skull: true, hairStyle: 'none', helmet: 'spikecrown', helmColor: '#3a4a6a', crownGem: '#80e8ff', torso: '#1a2a4a', torsoStyle: 'robe', trim: '#80e8ff', robeRunes: '#80e8ff', shoulders: '#c8d0d8', shoulderSpikes: '#80e8ff', cape: '#0e1a34', capeTrim: '#80e8ff', noLegs: true, floating: true, wisp: true, eyeGlow: '#80e8ff', weapon: { type: 'staff', head: 'skull', gem: '#80e8ff', hilt: '#2a3040', size: 1.2 }, attackStyle: 'cast', aura: '#60c8ff', auraSize: 8, body: 'normal', scale: 2.0, neck: false, blush: false }, e: { helmColor: '#2a0a3a', torso: '#1a0a2a', trim: '#ff60ff', robeRunes: '#ff60ff', crownGem: '#ff60ff', shoulderSpikes: '#ff60ff', capeTrim: '#ff60ff', eyeGlow: '#ff60ff', aura: '#c040ff', weapon: { type: 'staff', head: 'skull', gem: '#ff60ff', size: 1.25 } } },
  demonlord: { p: drawHumanoid, w: 170, h: 140, oy: 130, R: 1.6, s: { skin: '#b02a20', hairStyle: 'none', helmet: 'spikecrown', helmColor: '#2a1418', crownGem: '#ffd040', horns: '#2a1418', torso: '#3a1418', torsoStyle: 'plate', trim: '#ff8030', shoulders: '#2a1418', shoulderSpikes: '#ff8030', pants: '#2a0e10', boots: '#1a0a0a', gloves: '#2a1418', cape: '#5a0a0a', capeTrim: '#ff8030', eyeGlow: '#ffd040', fangs: true, tail: '#9a2a20', wings: { style: 'bat', color: '#4a0e10', span: 30, up: 20 }, weapon: { type: 'greatsword', color: '#ff6030', glow: '#ff4010', hilt: '#2a1418' }, attackStyle: 'heavy', aura: '#ff4010', auraSize: 10, body: 'huge', scale: 2.2, blush: false }, e: { skin: '#3a1a5a', torso: '#14081e', cape: '#2a0a4a', trim: '#c040ff', capeTrim: '#c040ff', shoulderSpikes: '#c040ff', eyeGlow: '#40ffff', aura: '#a040ff', wings: { style: 'bat', color: '#1a0a2e', span: 34, up: 24 }, weapon: { type: 'greatsword', color: '#c080ff', glow: '#a040ff' } } },
  golem: { p: drawGolem, w: 120, h: 130, R: 1.5, s: { color: '#8a8478', rune: '#5ad0ff', eye: '#5ad0ff', moss: '#5a8a3a', scale: 1.8 }, e: { color: '#4a4048', rune: '#ff6030', eye: '#ff6030', crystals: '#ff8040', aura: '#ff6030', scale: 1.9 } },
  spiderqueen: { p: drawSpider, w: 180, h: 120, oy: 86, R: 1.5, s: { color: '#3a2438', abdomen: '#5a2a4a', mark: '#e04060', crown: true, eye: '#ff3040', legW: 2.6, scale: 2.6, glowSpots: '#ff60a0' }, e: { color: '#14203a', abdomen: '#1a3a4a', mark: '#40ffc0', crown: true, eye: '#40ffc0', glowSpots: '#40ffc0', aura: '#40ffc0', scale: 2.8, legW: 2.6 } },
  hollowking: { p: drawHumanoid, w: 130, h: 150, oy: 140, R: 1.6, s: { skin: '#1a1024', hairStyle: 'none', helmet: 'spikecrown', helmColor: '#d8a830', crownGem: '#d060ff', torso: '#2a1a3a', torsoStyle: 'armor', trim: '#d8a830', shoulders: '#3a2a4a', shoulderSpikes: '#d8a830', cape: '#120a1c', capeTrim: '#d060ff', eyeGlow: '#ff60ff', weapon: { type: 'sword', color: '#3a2050', hilt: '#d8a830', size: 1.5 }, attackStyle: 'slash', aura: '#a040ff', auraSize: 10, body: 'bulky', scale: 2.1, neck: false, blush: false, wisp: true, floating: true, noLegs: true }, e: { helmColor: '#ffe070', crownGem: '#ffffff', trim: '#ffe070', eyeGlow: '#ffffff', aura: '#ffd040', capeTrim: '#ffe070' } },
  dragon: { p: drawDragon, w: 150, h: 120, R: 1.4, oy: 105, s: { color: '#a0302a', wing: '#c04a30', belly: '#f0c070', spike: '#ffcf60', eye: '#ffd040', scale: 1.7 }, e: { color: '#2a2a3a', wing: '#3a3a5a', belly: '#8090b0', spike: '#40e0ff', eye: '#40e0ff', horn: '#c0e0ff', aura: '#40a0ff', scale: 1.8 } },
  // allies
  wolf: { p: drawQuad, w: 50, h: 40, s: { color: '#8a8a96', mane: '#b0b0bc', tail: '#7a7a86', scale: 0.9 }, e: { color: '#8a8a96' } },
  spiritwolf: { p: drawQuad, w: 50, h: 40, s: { color: '#70d0ff', mane: '#c0f0ff', tail: '#a0e8ff', aura: '#60d0ff', eye: '#ffffff', scale: 1.0 }, e: { color: '#ffd060', mane: '#fff0c0', aura: '#ffd060', eye: '#fff', scale: 1.2 } },
  guardian: { p: drawSpirit, w: 36, h: 44, oy: 40, s: { color: '#ffe080', eye: '#fff' }, e: { color: '#ffe080' } },
  allyskel: { p: drawHumanoid, w: 48, h: 56, s: { skin: '#e8e8f0', skull: true, hairStyle: 'none', torsoStyle: 'bones', pants: '#1a2a3a', boots: '#3a4a5a', eyeGlow: '#60ff90', weapon: { type: 'sword', color: '#a0ffc0', glow: '#60ff90', size: 0.9 }, offhand: { type: 'shield', color: '#2a3a2a', trim: '#60ff90', size: 0.8 }, attackStyle: 'swing', body: 'slim', neck: false }, e: { eyeGlow: '#ff60ff' } },
};

function enemySheet(type, evo) {
  const key = 'en_' + type + (evo ? '_e' : '');
  return Art.sheet(key, () => {
    const L = ENEMY_LOOKS[type];
    const spec = evo ? { ...L.s, ...L.e } : L.s;
    const oy = L.oy || L.h - 6;
    return new SpriteSheet(L.w, L.h, oy, (c, a, t) => L.p(c, spec, a, t), L.R || 2);
  });
}
