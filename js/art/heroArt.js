'use strict';
// =====================================================================
// Humanoid rig: one reusable, layered character painter used for every
// hero class and all humanoid monsters. Facing right; feet at (0,0).
// =====================================================================

// Per-anim pose table
function humanPose(anim, t, style) {
  const p = { bob: 0, legA: 0, legB: 0, liftA: 0, liftB: 0, armF: 0.15, armB: -0.15, wr: 0.5, lean: 0, pull: 0, glow: 0, fall: 0, alpha: 1, sway: Math.sin(t * TAU), hurt: false, wingF: Math.sin(t * TAU) };
  const s = Math.sin(t * TAU);
  if (anim === 'idle') { p.bob = s * 0.7; p.armF = 0.15 + s * 0.04; p.armB = -0.12 - s * 0.04; p.wingF = s * 0.5; }
  else if (anim === 'walk' || anim === 'run') {
    const k = anim === 'run' ? 1.6 : 1;
    p.legA = s * 4 * k; p.legB = -s * 4 * k; p.liftA = Math.max(0, s) * 1.8 * k; p.liftB = Math.max(0, -s) * 1.8 * k;
    p.bob = Math.abs(Math.cos(t * TAU)) * 1.2 * k; p.armF = -s * 0.45 * k; p.armB = s * 0.45 * k; p.lean = anim === 'run' ? 0.14 : 0.03;
  } else if (anim === 'attack') {
    const f = Math.round(t * 4) % 4;
    if (style === 'swing') { p.armF = [-2.3, -2.6, 0.4, 1.1][f]; p.wr = [-0.9, -1.25, 1.7, 2.4][f]; p.lean = [-0.06, -0.1, 0.12, 0.08][f]; }
    else if (style === 'heavy') { p.armF = [-2.6, -2.9, 0.6, 1.2][f]; p.wr = [-1.1, -1.4, 1.9, 2.6][f]; p.lean = [-0.1, -0.15, 0.18, 0.1][f]; p.armB = p.armF * 0.6; }
    else if (style === 'shoot') { p.armF = 1.5; p.armB = 1.35; p.pull = [0.5, 1, 0, 0.25][f]; p.wr = 0; }
    else if (style === 'cast') { p.armF = [0.7, 1.6, 2.0, 1.2][f]; p.wr = [0.2, 0.7, 1.1, 0.6][f]; p.glow = [0.4, 0.8, 1, 0.6][f]; p.armB = [-0.3, -0.8, -1.0, -0.5][f]; }
    else { /* stab / throw */ p.armF = [0.5, 1.6, 1.4, 0.7][f]; p.armB = [1.3, 0.3, 0.6, 1.0][f]; p.lean = [0, 0.12, 0.1, 0][f]; }
  } else if (anim === 'hurt') { p.lean = -0.22; p.armF = -0.5; p.armB = 0.6; p.hurt = true; p.bob = -1; }
  else if (anim === 'death') { p.fall = easeOut(Math.min(1, t * 1.4)); p.alpha = 1 - Math.max(0, (t - 0.55) / 0.45) * 0.85; p.armF = -1.2 * p.fall; p.armB = 1.0 * p.fall; p.hurt = true; }
  if (style === 'shoot' && anim !== 'attack' && anim !== 'death') { p.armF = 0.55 + p.armF * 0.3; p.wr = 0.25; }
  if (style === 'cast' && anim !== 'attack' && anim !== 'death') { p.armF = 0.45 + p.armF * 0.4; p.wr = 0.12 + p.armF * 0.1; }
  if ((style === 'stab' || style === 'throw') && anim !== 'attack' && anim !== 'death') { p.armF = 0.45 + p.armF * 0.5; p.armB = 0.3 + p.armB * 0.5; }
  if (style === 'swing' || style === 'heavy') { if (anim !== 'attack' && anim !== 'death') p.wr = 0.55 + p.armF * 0.3; }
  return p;
}

const BODY_W = { slim: 12.5, normal: 14.5, bulky: 18, huge: 22 };

// ---------------- Weapons (grip at origin, pointing to -y) ----------------
const WeaponArt = {
  draw(ctx, w, extra) {
    if (!w || w.type === 'none') return;
    const f = this[w.type]; if (f) f.call(this, ctx, w, extra || {});
  },
  bladeGlow(ctx, w, x, y, r) { if (w.glow) P.glow(ctx, x, y, r, w.glow, 0.55); },
  sword(ctx, w) {
    const L = 22 * (w.size || 1);
    this.bladeGlow(ctx, w, 0, -L * 0.6, L * 0.7);
    P.poly(ctx, [-2.2, -3, 2.2, -3, 1.8, -L + 3, 0, -L, -1.8, -L + 3], w.color || '#d8dde8', { line: 1.3 });
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-0.4, -4); ctx.lineTo(-0.4, -L + 4); ctx.stroke();
    P.rr(ctx, -5.5, -4, 11, 2.8, 1.2, w.hilt || '#b8862e', { line: 1.2 });
    P.rr(ctx, -1.4, -1.5, 2.8, 6, 1, '#5a3420', { line: 1.1 });
    P.ell(ctx, 0, 5.2, 1.9, 1.9, w.gem || w.hilt || '#b8862e', { line: 1 });
  },
  greatsword(ctx, w) { this.sword(ctx, { ...w, size: (w.size || 1) * 1.4 }); },
  katana(ctx, w) {
    const L = 26 * (w.size || 1);
    this.bladeGlow(ctx, w, 0, -L * 0.6, L * 0.6);
    ctx.beginPath(); ctx.moveTo(-1.4, -3); ctx.quadraticCurveTo(-2.5, -L * 0.6, 1.5, -L); ctx.quadraticCurveTo(0.8, -L * 0.6, 1.4, -3); ctx.closePath();
    P.finish(ctx, w.color || '#e4e8f0', 0, -L / 2, 4, L, { line: 1.2 });
    P.ell(ctx, 0, -3, 3.4, 1.4, w.hilt || '#c9a227', { line: 1 });
    P.rr(ctx, -1.3, -2, 2.6, 8, 1, '#2a1a3a', { line: 1 });
  },
  axe(ctx, w) {
    const L = 20 * (w.size || 1);
    P.rr(ctx, -1.5, -L, 3, L + 6, 1.2, '#6b4426', { line: 1.2 });
    this.bladeGlow(ctx, w, 5, -L + 5, 12);
    ctx.beginPath(); ctx.moveTo(1, -L + 1); ctx.quadraticCurveTo(13, -L - 3, 12, -L + 6); ctx.quadraticCurveTo(13, -L + 14, 1, -L + 10); ctx.closePath();
    P.finish(ctx, w.color || '#c9ced8', 6, -L + 5, 12, 14, { line: 1.3 });
    if (w.double) { ctx.beginPath(); ctx.moveTo(-1, -L + 1); ctx.quadraticCurveTo(-11, -L - 1, -10, -L + 6); ctx.quadraticCurveTo(-11, -L + 12, -1, -L + 10); ctx.closePath(); P.finish(ctx, w.color || '#c9ced8', -6, -L + 5, 10, 12, { line: 1.3 }); }
  },
  hammer(ctx, w) {
    const L = 20 * (w.size || 1);
    P.rr(ctx, -1.5, -L, 3, L + 6, 1.2, '#6b4426', { line: 1.2 });
    this.bladeGlow(ctx, w, 0, -L, 14);
    P.rr(ctx, -8, -L - 6, 16, 11, 2.5, w.color || '#aab2c0', { line: 1.4 });
    P.rr(ctx, -9, -L - 2.5, 18, 3.5, 1, w.hilt || '#d4a63a', { line: 1 });
  },
  club(ctx, w) {
    const L = 22 * (w.size || 1);
    ctx.beginPath(); ctx.moveTo(-2, 4); ctx.lineTo(-6, -L); ctx.quadraticCurveTo(0, -L - 8, 6, -L); ctx.lineTo(2, 4); ctx.closePath();
    P.finish(ctx, w.color || '#7a5230', 0, -L / 2, 12, L, { line: 1.4 });
    for (const [x, y] of [[-4, -L + 4], [3, -L + 2], [0, -L + 10]]) P.poly(ctx, [x - 1.5, y, x, y - 3.5, x + 1.5, y], '#d8d0c0', { line: 0.9 });
  },
  scythe(ctx, w) {
    const L = 30 * (w.size || 1);
    P.rr(ctx, -1.3, -L, 2.6, L + 8, 1.2, w.hilt || '#3a2a40', { line: 1.1 });
    this.bladeGlow(ctx, w, 8, -L, 16);
    ctx.beginPath(); ctx.moveTo(0, -L); ctx.quadraticCurveTo(16, -L - 6, 22, -L + 8); ctx.quadraticCurveTo(12, -L - 1, 0, -L + 4); ctx.closePath();
    P.finish(ctx, w.color || '#b8c0d0', 10, -L, 22, 12, { line: 1.3 });
  },
  spear(ctx, w) {
    const L = 30 * (w.size || 1);
    P.rr(ctx, -1.2, -L + 6, 2.4, L + 4, 1, w.hilt || '#7a5230', { line: 1.1 });
    this.bladeGlow(ctx, w, 0, -L, 12);
    P.poly(ctx, [-3, -L + 7, 0, -L - 6, 3, -L + 7, 0, -L + 9], w.color || '#d0d6e0', { line: 1.2 });
    if (w.flag) P.poly(ctx, [1, -L + 9, 9, -L + 12, 1, -L + 16], w.flag, { line: 1 });
  },
  dagger(ctx, w) {
    const L = 12 * (w.size || 1);
    this.bladeGlow(ctx, w, 0, -L * 0.6, 9);
    P.poly(ctx, [-1.8, -2, 1.8, -2, 0, -L], w.color || '#d8dde8', { line: 1.1 });
    P.rr(ctx, -3.5, -2.8, 7, 1.8, 0.8, w.hilt || '#7a5a30', { line: 0.9 });
    P.rr(ctx, -1, -1.2, 2, 4, 0.8, '#3a2418', { line: 0.8 });
  },
  claws(ctx, w) {
    this.bladeGlow(ctx, w, 0, -8, 10);
    for (const dx of [-2.5, 0, 2.5]) P.poly(ctx, [dx - 0.9, 0, dx + 0.9, 0, dx + 0.5 * dx, -11], w.color || '#d0d6e0', { line: 0.9 });
  },
  shuriken(ctx, w) {
    ctx.save(); ctx.translate(0, -4);
    const pts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? 2 : 6; pts.push(Math.cos(a) * r, Math.sin(a) * r); }
    P.poly(ctx, pts, w.color || '#c0c8d4', { line: 1 }); ctx.restore();
  },
  staff(ctx, w) {
    const L = 26 * (w.size || 1);
    ctx.beginPath(); ctx.moveTo(-1.4, 9); ctx.lineTo(-1.1, -L); ctx.lineTo(1.1, -L); ctx.lineTo(1.4, 9); ctx.closePath();
    P.finish(ctx, w.hilt || '#6b4426', 0, -L / 2, 3, L, { line: 1.2 });
    const gc = w.gem || '#6ad0ff';
    P.glow(ctx, 0, -L - 3, 11 + (w.glowAmt || 0) * 8, w.glow || gc, 0.5 + (w.glowAmt || 0) * 0.3);
    if (w.head === 'skull') { P.ell(ctx, 0, -L - 3, 4.6, 4.2, '#e8e0cc', { line: 1.1 }); P.ell(ctx, -1.6, -L - 3, 1.1, 1.3, '#200', { line: 0, flat: true }); P.ell(ctx, 1.6, -L - 3, 1.1, 1.3, '#200', { line: 0, flat: true }); ctx.fillStyle = gc; ctx.beginPath(); ctx.arc(-1.6, -L - 3, 0.6, 0, TAU); ctx.arc(1.6, -L - 3, 0.6, 0, TAU); ctx.fill(); }
    else if (w.head === 'crescent') { ctx.beginPath(); ctx.arc(0, -L - 4, 6, 0.6, TAU - 0.6 + Math.PI, false); ctx.arc(1.5, -L - 4, 4.5, TAU - 0.6 + Math.PI, 0.6, true); ctx.closePath(); P.finish(ctx, w.hilt2 || '#e0c060', 0, -L - 4, 12, 12, { line: 1.1 }); P.ell(ctx, 0, -L - 4, 2.6, 2.6, gc, { line: 1 }); }
    else if (w.head === 'star') { const pts = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 2.6 : 6.5; pts.push(Math.cos(a) * r, -L - 4 + Math.sin(a) * r); } P.poly(ctx, pts, gc, { line: 1.1 }); }
    else { P.poly(ctx, [-3.5, -L + 1, 0, -L - 2, 3.5, -L + 1], w.hilt2 || '#c9a227', { line: 1 }); P.ell(ctx, 0, -L - 4, 3.6, 4.2, gc, { line: 1.1 }); P.highlight(ctx, -1, -L - 5.5, 1.2, 1.6, 0.8); }
  },
  bow(ctx, w, ex) {
    const L = 17 * (w.size || 1), pull = ex.pull || 0;
    this.bladeGlow(ctx, w, 2, 0, 16);
    ctx.lineCap = 'round';
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.moveTo(-1, -L); ctx.quadraticCurveTo(8, 0, -1, L); ctx.stroke();
    ctx.strokeStyle = w.color || '#8a5a2c'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-1, -L); ctx.quadraticCurveTo(8, 0, -1, L); ctx.stroke();
    if (w.trim) { ctx.strokeStyle = w.trim; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -L + 2); ctx.quadraticCurveTo(7, 0, 0, L - 2); ctx.stroke(); }
    ctx.strokeStyle = '#eee'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-1, -L); ctx.lineTo(-1 - pull * 9, 0); ctx.lineTo(-1, L); ctx.stroke();
    if (pull > 0.2) { P.line(ctx, -1 - pull * 9, 0, 12, 0, '#c8a870', 1.2); P.poly(ctx, [12, -2, 16, 0, 12, 2], w.arrow || '#d0d6e0', { line: 0.8 }); }
  },
  crossbow(ctx, w) {
    P.rr(ctx, -2, -14, 4, 18, 1.5, w.hilt || '#6b4426', { line: 1.2 });
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-10, -8); ctx.quadraticCurveTo(0, -14, 10, -8); ctx.stroke();
    ctx.strokeStyle = w.color || '#8a8f9a'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-10, -8); ctx.quadraticCurveTo(0, -14, 10, -8); ctx.stroke();
  },
  shield(ctx, w) {
    const s = w.size || 1;
    if (w.glow) P.glow(ctx, 0, 0, 14 * s, w.glow, 0.45);
    ctx.beginPath(); ctx.moveTo(-7 * s, -8 * s); ctx.lineTo(7 * s, -8 * s); ctx.lineTo(7 * s, 1 * s); ctx.quadraticCurveTo(5 * s, 8 * s, 0, 11 * s); ctx.quadraticCurveTo(-5 * s, 8 * s, -7 * s, 1 * s); ctx.closePath();
    P.finish(ctx, w.color || '#8a8f9a', 0, 0, 14 * s, 19 * s, { line: 1.5 });
    ctx.strokeStyle = w.trim || '#d4a63a'; ctx.lineWidth = 1.3; ctx.stroke();
    if (w.emblem === 'cross') { P.rr(ctx, -1.3 * s, -5 * s, 2.6 * s, 11 * s, 0.6, w.trim || '#d4a63a', { line: 0.8 }); P.rr(ctx, -4.5 * s, -2.2 * s, 9 * s, 2.6 * s, 0.6, w.trim || '#d4a63a', { line: 0.8 }); }
    else if (w.emblem === 'sun') { P.ell(ctx, 0, 0, 3.4 * s, 3.4 * s, w.trim || '#ffd54a', { line: 0.8 }); }
    else if (w.emblem === 'dragon') { P.poly(ctx, [-3 * s, 3 * s, 0, -5 * s, 3 * s, 3 * s, 0, 0], w.trim || '#e04030', { line: 0.8 }); }
    else P.ell(ctx, 0, -1 * s, 2.2 * s, 2.2 * s, w.trim || '#d4a63a', { line: 0.8 });
  },
  orb(ctx, w) { P.glow(ctx, 0, -2, 12, w.glow || w.color || '#9a6aff', 0.7); P.ell(ctx, 0, -2, 4, 4, w.color || '#9a6aff', { line: 1 }); P.highlight(ctx, -1.3, -3.4, 1.2, 1.4, 0.8); },
  book(ctx, w) { P.rr(ctx, -5, -6, 10, 12, 1.5, w.color || '#5a2a6a', { line: 1.2 }); P.rr(ctx, -4, -5, 1.5, 10, 0.5, '#e8dcc0', { line: 0 }); P.ell(ctx, 1, 0, 2, 2, w.gem || '#6ad0ff', { line: 0.8 }); },
  torch(ctx, w) { P.rr(ctx, -1.3, -10, 2.6, 14, 1, '#6b4426', { line: 1 }); P.glow(ctx, 0, -12, 10, '#ff9a30', 0.8); P.blob(ctx, [0, -19, 3, -12, 0, -9, -3, -12], '#ffb040', { line: 0.8 }); },
};

// ----------------- Head gear -----------------
function drawHair(ctx, s, hx, hy, R) {
  const c = s.hair || '#5a3a22';
  switch (s.hairStyle) {
    case 'none': return;
    case 'long':
      P.blob(ctx, [hx - R - 1, hy - 2, hx - R + 1, hy + R + 6, hx - 2, hy + R + 3, hx - 3, hy - R], c, { line: 1.3 });
      P.blob(ctx, [hx - R - 1, hy, hx - R + 2, hy - R - 1, hx + R, hy - R + 1, hx + R + 1, hy - 2, hx + 2, hy - R * 0.4], c, { line: 1.3 }); break;
    case 'spiky': {
      const pts = [hx - R - 1, hy + 1];
      for (let i = 0; i < 6; i++) { const a = Math.PI + i / 5 * Math.PI; pts.push(hx + Math.cos(a) * (R + (i % 2 ? 2 : 6)), hy + Math.sin(a) * (R + (i % 2 ? 2 : 6)) - 1); }
      pts.push(hx + R + 1, hy + 1, hx, hy - R * 0.3);
      P.poly(ctx, pts, c, { line: 1.3 }); break;
    }
    case 'mohawk': P.blob(ctx, [hx - 3, hy - R + 1, hx - 1, hy - R - 7, hx + 4, hy - R - 5, hx + 3, hy - R + 1], c, { line: 1.3 }); break;
    case 'ponytail':
      P.blob(ctx, [hx - R, hy - 2, hx - R - 7, hy + 3, hx - R - 5, hy + 8, hx - R + 2, hy + 1], c, { line: 1.2 });
      P.blob(ctx, [hx - R - 1, hy, hx - R + 2, hy - R - 1, hx + R, hy - R + 1, hx + R + 1, hy - 2, hx + 2, hy - R * 0.4], c, { line: 1.3 }); break;
    case 'bun': P.ell(ctx, hx - R + 1, hy - R + 1, 3.6, 3.6, c, { line: 1.2 }); // falls through
    default:
      P.blob(ctx, [hx - R - 1, hy + 1, hx - R + 1, hy - R - 1, hx + 2, hy - R - 2.5, hx + R + 1, hy - R + 2, hx + R + 1, hy - 1, hx + 2, hy - R * 0.35, hx - 3, hy - 2], c, { line: 1.3 });
  }
}
function drawHelmet(ctx, s, hx, hy, R, p) {
  const c = s.helmColor || '#9aa3b2', tr = s.helmTrim || '#d4a63a';
  switch (s.helmet) {
    case 'knight':
      P.blob(ctx, [hx - R - 1.5, hy + 3, hx - R - 1, hy - R, hx + 1, hy - R - 2.5, hx + R + 1.5, hy - R + 1, hx + R + 1.5, hy + 3], c, { line: 1.4 });
      P.rr(ctx, hx - 1, hy - 1.6, R + 2.2, 2.6, 1, '#1a1424', { line: 0, flat: true });
      ctx.strokeStyle = tr; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx, hy - R - 2); ctx.lineTo(hx, hy + 3); ctx.stroke();
      if (s.plume) P.blob(ctx, [hx - 1, hy - R - 1, hx - 6, hy - R - 8, hx - 12, hy - R - 3, hx - 10, hy - R + 2], s.plume, { line: 1.2 });
      return true;
    case 'greathelm':
      P.rr(ctx, hx - R - 1.5, hy - R - 2, R * 2 + 3, R * 2 + 4, 3, c, { line: 1.4 });
      P.rr(ctx, hx - 0.5, hy - 2, R + 2, 2.4, 1, '#120c18', { line: 0, flat: true });
      if (s.eyeGlow) { P.glow(ctx, hx + 5, hy - 1, 5, s.eyeGlow, 0.9); }
      P.rr(ctx, hx - R - 1.5, hy + 1.5, R * 2 + 3, 2, 1, tr, { line: 0.9 });
      if (s.wingsHelm) { P.poly(ctx, [hx - R, hy - 3, hx - R - 9, hy - R - 6, hx - R - 2, hy - 7], s.wingsHelm, { line: 1 }); }
      if (s.plume) P.blob(ctx, [hx, hy - R - 1, hx - 3, hy - R - 9, hx - 10, hy - R - 6, hx - 6, hy - R], s.plume, { line: 1.2 });
      return true;
    case 'horned':
      P.blob(ctx, [hx - R - 1.5, hy + 2, hx - R - 1, hy - R, hx + 1, hy - R - 2.5, hx + R + 1.5, hy - R + 1, hx + R + 1.5, hy + 2], c, { line: 1.4 });
      P.poly(ctx, [hx - R + 1, hy - R + 2, hx - R - 6, hy - R - 9, hx - R - 1, hy - R - 1], s.hornColor || '#e8dcc0', { line: 1.2 });
      P.poly(ctx, [hx + R - 2, hy - R + 1, hx + R + 5, hy - R - 9, hx + R + 1, hy - R + 3], s.hornColor || '#e8dcc0', { line: 1.2 });
      return false;
    case 'dragon':
      P.blob(ctx, [hx - R - 1.5, hy + 3, hx - R - 1, hy - R, hx + 1, hy - R - 2.5, hx + R + 2, hy - R + 1, hx + R + 3, hy + 2], c, { line: 1.4 });
      P.poly(ctx, [hx - 2, hy - R - 1, hx - R - 10, hy - R - 6, hx - R - 2, hy - R + 3], s.hornColor || tr, { line: 1.2 });
      P.poly(ctx, [hx + 2, hy - R - 2, hx - 4, hy - R - 11, hx - 2, hy - R - 1], s.hornColor || tr, { line: 1.1 });
      P.rr(ctx, hx, hy - 1.5, R + 3, 2.5, 1, '#120c18', { line: 0, flat: true });
      if (s.eyeGlow) P.glow(ctx, hx + 6, hy - 0.5, 5, s.eyeGlow, 0.9);
      return true;
    case 'wizard':
      P.ell(ctx, hx, hy - R + 2, R + 5, 3, c, { line: 1.3 });
      ctx.beginPath(); ctx.moveTo(hx - R + 1, hy - R + 1); ctx.quadraticCurveTo(hx - 2, hy - R - 18, hx - 10 + p.sway, hy - R - 20); ctx.quadraticCurveTo(hx + 3, hy - R - 10, hx + R - 1, hy - R + 1); ctx.closePath();
      P.finish(ctx, c, hx, hy - R - 8, R * 2, 20, { line: 1.3 });
      P.rr(ctx, hx - R + 0.5, hy - R - 1, R * 2 - 1, 2.6, 1, tr, { line: 0.9 });
      if (s.hatStar) { ctx.fillStyle = s.hatStar; ctx.beginPath(); ctx.arc(hx - 2, hy - R - 8, 1.5, 0, TAU); ctx.fill(); }
      return false;
    case 'hood':
      P.blob(ctx, [hx - R - 2.5, hy + 5, hx - R - 2, hy - R - 1, hx + 1, hy - R - 3.5, hx + R + 2, hy - R + 1, hx + R + 2.5, hy + 2, hx + R - 1, hy - 4, hx - 1, hy - R + 1.5, hx - R + 2, hy + 4], c, { line: 1.4 });
      if (s.hoodTrim) { ctx.strokeStyle = s.hoodTrim; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx - 1, hy - R + 1); ctx.quadraticCurveTo(hx + R, hy - R + 1, hx + R + 1.5, hy + 2); ctx.stroke(); }
      return false;
    case 'mask':
      P.rr(ctx, hx - R, hy - R * 0.65, R * 2 + 0.6, 3, 1.2, s.helmColor || '#2a2438', { line: 1 });
      if (s.headband) P.blob(ctx, [hx - R, hy - R * 0.6, hx - R - 7, hy - R * 0.4 + p.sway, hx - R - 9, hy - R * 0.1 + p.sway, hx - R + 1, hy - R * 0.2], s.headband, { line: 1 });
      return false;
    case 'crown': case 'spikecrown': {
      const pts = [hx - R + 1, hy - R + 3]; const n = 5;
      for (let i = 0; i <= n * 2; i++) { const x = hx - R + 1 + (i / (n * 2)) * (R * 2 - 2); pts.push(x, hy - R + 1 - (i % 2 ? 1 : s.helmet === 'spikecrown' ? 9 : 6)); }
      pts.push(hx + R - 1, hy - R + 3);
      P.poly(ctx, pts, s.helmet === 'spikecrown' ? (s.helmColor || '#3a2a4a') : (s.helmColor || '#f0c040'), { line: 1.2 });
      ctx.fillStyle = s.crownGem || '#e0304a'; ctx.beginPath(); ctx.arc(hx, hy - R, 1.4, 0, TAU); ctx.fill();
      return false;
    }
    case 'circlet':
      ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.ellipse(hx, hy - R * 0.45, R + 0.5, 2.4, 0, Math.PI, TAU); ctx.stroke();
      ctx.strokeStyle = s.helmColor || '#e0c060'; ctx.lineWidth = 1.4; ctx.stroke();
      P.ell(ctx, hx + 2, hy - R * 0.62, 1.6, 1.6, s.crownGem || '#6ad0ff', { line: 0.7 });
      return false;
    case 'skullhelm':
      P.blob(ctx, [hx - R - 1.5, hy + 3, hx - R - 1, hy - R, hx + 1, hy - R - 3, hx + R + 1.5, hy - R + 1, hx + R + 1.5, hy + 3], c, { line: 1.4 });
      P.ell(ctx, hx + 2.5, hy - 1, 2, 2.2, '#120a14', { line: 0, flat: true }); P.ell(ctx, hx + 7, hy - 1, 1.6, 2, '#120a14', { line: 0, flat: true });
      if (s.eyeGlow) { P.glow(ctx, hx + 2.5, hy - 1, 4, s.eyeGlow, 0.9); P.glow(ctx, hx + 7, hy - 1, 3.5, s.eyeGlow, 0.9); }
      return true;
  }
  return false;
}

// ------------------ The humanoid painter ------------------
function drawHumanoid(ctx, s, anim, t) {
  const p = humanPose(anim, t, s.attackStyle || 'swing');
  const W = BODY_W[s.body || 'normal'];
  const sc = s.scale || 1;
  ctx.save();
  ctx.scale(sc, sc);
  const sh = 1 - p.fall * 0.3;
  if (!s.floating) P.shadow(ctx, W * 0.75 * sh + 2, 4 * sh, 0.3);
  // aura on ground
  if (s.aura) { const a = 0.35 + 0.15 * Math.sin(t * TAU); P.glow(ctx, 0, -2, 26 + (s.auraSize || 0), s.aura, a * (1 - p.fall)); }
  if (s.floating) { P.shadow(ctx, W * 0.7, 3.5, 0.25, 0, 0); ctx.translate(0, -6 + Math.sin(t * TAU) * 1.5); }
  ctx.globalAlpha *= p.alpha;
  // death fall: rotate backwards around feet
  if (p.fall) { ctx.translate(-p.fall * 4, -p.fall * 2); ctx.rotate(-p.fall * 1.35); }
  ctx.rotate(p.lean);
  const by = -p.bob; // body offset
  const hipY = -11 + by, shY = -25 + by, hx = 1, hy = -33.5 + by, R = s.headR || 8.3;
  const dark = (c) => shade(c, -0.25);

  // --- wings (behind everything) ---
  if (s.wings) drawWings(ctx, s.wings, 0, shY + 3, p, t);
  // --- cape back ---
  if (s.cape) {
    const sw = p.sway * 1.5 + (anim === 'run' ? -4 : anim === 'walk' ? -1.5 : 0);
    const len = s.capeLen || 22;
    P.blob(ctx, [-W * 0.45, shY, -W * 0.55 - 3 + sw, shY + len * 0.5, -W * 0.5 - 6 + sw * 1.4, shY + len, W * 0.1 - 2, shY + len - 1, W * 0.25, shY + 2], s.cape, { line: 1.4 });
    if (s.capeTrim) { ctx.strokeStyle = s.capeTrim; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-W * 0.5 - 6 + sw * 1.4, shY + len); ctx.lineTo(W * 0.1 - 2, shY + len - 1); ctx.stroke(); }
  }
  if (s.tail) { P.blob(ctx, [-W * 0.3, hipY - 1, -W - 6 + p.sway * 2, hipY + 2, -W - 10 + p.sway * 3, hipY - 4, -W * 0.3, hipY - 3], s.tail, { line: 1.2 }); }

  // --- back arm ---
  drawArm(ctx, s, -W * 0.42 + 1, shY + 2, p.armB, true, p, W);

  // --- legs ---
  const legC = s.pants || '#4a3a5a', bootC = s.boots || '#3a2a20';
  const robe = s.torsoStyle === 'robe';
  if (!s.noLegs) {
    for (const [lx, off, lift, back] of [[-W * 0.22, p.legB, p.liftB, true], [W * 0.22, p.legA, p.liftA, false]]) {
      const fx = lx + off, fy = -lift;
      const lc = back ? dark(legC) : legC, bc = back ? dark(bootC) : bootC;
      if (!robe) P.rr(ctx, (lx + fx) / 2 - 2.6, hipY - 1, 5.2, fy - hipY - 1, 2.4, lc, { line: 1.3 });
      P.ell(ctx, fx + 1.2, fy - 1.6, 3.6, 2.6, bc, { line: 1.3 });
    }
  } else if (s.wisp) {
    P.blob(ctx, [-W * 0.45, hipY - 2, -W * 0.2 + p.sway, hipY + 8, 0, hipY + 13 + p.sway, W * 0.25 - p.sway, hipY + 7, W * 0.45, hipY - 2], s.torso, { line: 1.3, amt: 0.4 });
  }

  // --- torso ---
  drawTorso(ctx, s, W, hipY, shY, p, t);

  // --- offhand item held on back side but visible (shield) ---
  if (s.offhand && s.offhand.type === 'shield') {
    ctx.save(); ctx.translate(-W * 0.35, shY + 9); ctx.rotate(-0.12); WeaponArt.draw(ctx, s.offhand); ctx.restore();
  }

  // --- head ---
  if (!s.noHead) {
    if (s.neck !== false) P.rr(ctx, hx - 2.5, hy + R - 3, 5, 4, 1.5, dark(s.skin || '#f0c8a0'), { line: 1 });
    if (s.hairStyle === 'long' || s.hairStyle === 'ponytail') { /* back hair is drawn inside drawHair */ }
    const skull = s.skull;
    P.ell(ctx, hx, hy, R, R * 0.96, s.skin || '#f0c8a0', { line: 1.5 });
    if (s.horns && s.helmet !== 'horned') {
      P.poly(ctx, [hx - R + 2, hy - R + 3, hx - R - 3, hy - R - 7, hx - R + 5, hy - R + 1], s.horns, { line: 1.2 });
      P.poly(ctx, [hx + R - 4, hy - R + 2, hx + R + 3, hy - R - 7, hx + R, hy - R + 4], s.horns, { line: 1.2 });
    }
    if (s.ears) { P.poly(ctx, [hx - R + 1, hy - 1, hx - R - 6, hy - 5, hx - R + 2, hy + 3], s.skin, { line: 1.1 }); }
    const coveredFace = s.helmet === 'knight' || s.helmet === 'greathelm' || s.helmet === 'dragon' || s.helmet === 'skullhelm';
    if (!coveredFace) {
      if (skull) {
        P.ell(ctx, hx + 2, hy - 0.5, 2.3, 2.6, '#140a14', { line: 0, flat: true }); P.ell(ctx, hx + 6.6, hy - 0.5, 1.9, 2.4, '#140a14', { line: 0, flat: true });
        if (s.eyeGlow) { P.glow(ctx, hx + 2, hy - 0.5, 4, s.eyeGlow, 0.95); P.glow(ctx, hx + 6.6, hy - 0.5, 3.5, s.eyeGlow, 0.95); }
        ctx.strokeStyle = '#3a2a30'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(hx + 1 + i * 1.6, hy + 3.5); ctx.lineTo(hx + 1 + i * 1.6, hy + 5.5); } ctx.stroke();
      } else {
        const er = 1.55, squint = p.hurt ? 0.3 : 1;
        if (s.eyeGlow) { P.eye(ctx, hx + 2, hy - 0.2, er, null, s.eyeGlow); P.eye(ctx, hx + 6.3, hy - 0.2, er * 0.9, null, s.eyeGlow); }
        else {
          ctx.save(); ctx.translate(hx + 2, hy); ctx.scale(1, squint); P.eye(ctx, 0, 0, er, s.eyeColor || '#20162a'); ctx.restore();
          ctx.save(); ctx.translate(hx + 6.3, hy); ctx.scale(1, squint); P.eye(ctx, 0, 0, er * 0.9, s.eyeColor || '#20162a'); ctx.restore();
          if (s.blush !== false) { ctx.fillStyle = 'rgba(230,90,90,0.25)'; ctx.beginPath(); ctx.ellipse(hx + 5.5, hy + 3.2, 1.8, 1, 0, 0, TAU); ctx.fill(); }
        }
        if (s.mouth) { ctx.strokeStyle = '#2a1018'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(hx + 3, hy + 4.2); ctx.lineTo(hx + 6, hy + 4); ctx.stroke(); }
        if (s.fangs) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(hx + 3, hy + 4); ctx.lineTo(hx + 3.8, hy + 6); ctx.lineTo(hx + 4.6, hy + 4); ctx.moveTo(hx + 5.5, hy + 4); ctx.lineTo(hx + 6.2, hy + 5.8); ctx.lineTo(hx + 7, hy + 4); ctx.fill(); }
        if (s.beard) P.blob(ctx, [hx - 2, hy + 2, hx + 1, hy + R + 3, hx + 6, hy + R + 1, hx + R, hy + 2, hx + 4, hy + 4.5], s.beard, { line: 1.1 });
      }
    }
    if (!coveredFace && s.helmet !== 'hood') drawHair(ctx, s, hx, hy, R);
    if (s.helmet) drawHelmet(ctx, s, hx, hy, R, p);
    if (s.halo) { ctx.save(); P.glow(ctx, hx, hy - R - 5, 10, s.halo, 0.6); ctx.strokeStyle = s.halo; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.ellipse(hx, hy - R - 5, 7, 2.2, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
  }

  // --- front arm + weapon ---
  drawArm(ctx, s, W * 0.42 - 1, shY + 2, p.armF, false, p, W);
  ctx.restore();
}

function armHand(sx, sy, a, L) { return [sx + Math.sin(a) * L, sy + Math.cos(a) * L]; }
function drawArm(ctx, s, sx, sy, a, back, p, W) {
  const L = s.body === 'huge' ? 12 : s.body === 'bulky' ? 11 : 10;
  const [hx, hy] = armHand(sx, sy, a, L);
  const sleeve = back ? shade(s.sleeve || s.torso || '#777', -0.25) : (s.sleeve || s.torso || '#777');
  const style = s.attackStyle || 'swing';
  // weapon behind hand for back arm
  if (back) {
    if (s.offhand && s.offhand.type !== 'shield') { ctx.save(); ctx.translate(hx, hy); ctx.rotate(s.offhand.type === 'dagger' || s.offhand.type === 'claws' ? Math.PI - a : 0.2); WeaponArt.draw(ctx, s.offhand); ctx.restore(); }
  }
  P.line(ctx, sx, sy, hx, hy, sleeve, s.body === 'huge' ? 6.5 : s.body === 'bulky' ? 5.5 : 4.6);
  if (s.shoulders && !back) P.ell(ctx, sx, sy - 0.5, s.body === 'bulky' || s.body === 'huge' ? 6 : 5, 4, s.shoulders, { line: 1.3 });
  if (s.shoulders && back) P.ell(ctx, sx, sy - 0.5, 4.5, 3.5, shade(s.shoulders, -0.2), { line: 1.2 });
  if (s.shoulderSpikes && !back) { P.poly(ctx, [sx - 3, sy - 3, sx - 1, sy - 10, sx + 1.5, sy - 3], s.shoulderSpikes, { line: 1 }); P.poly(ctx, [sx + 1, sy - 3, sx + 4, sy - 8, sx + 4.5, sy - 1.5], s.shoulderSpikes, { line: 1 }); }
  const handC = s.gloves || s.skin || '#f0c8a0';
  if (!back && s.weapon) {
    let r = p.wr;
    if (style === 'stab' || style === 'throw') r = Math.PI - a;
    if (style === 'shoot') r = 0;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(r);
    WeaponArt.draw(ctx, { ...s.weapon, glowAmt: p.glow }, { pull: p.pull });
    ctx.restore();
  }
  P.ell(ctx, hx, hy, 2.6, 2.6, back ? shade(handC, -0.2) : handC, { line: 1.2 });
  if (!back && s.attackStyle === 'cast' && p.glow > 0.3) P.glow(ctx, hx, hy, 8 * p.glow, (s.weapon && (s.weapon.glow || s.weapon.gem)) || '#8af', 0.6);
}

function drawTorso(ctx, s, W, hipY, shY, p, t) {
  const c = s.torso || '#4a6a9a', tr = s.trim || '#d4a63a';
  const h = hipY - shY;
  switch (s.torsoStyle) {
    case 'robe': {
      const fl = p.sway * 1.2;
      P.poly(ctx, [-W * 0.5, shY, W * 0.5, shY, W * 0.62 + 2, -1.5, W * 0.1 + fl, 0, -W * 0.62 - 2 + fl, -1.5], c, { line: 1.5 });
      ctx.strokeStyle = tr; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(W * 0.62 + 1, -2.5); ctx.lineTo(-W * 0.62 - 1 + fl, -2.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(1.5, shY + 1); ctx.lineTo(2.5, -2); ctx.stroke();
      if (s.robeRunes) { ctx.fillStyle = s.robeRunes; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-W * 0.25 + i * W * 0.25, -6, 0.9, 0, TAU); ctx.fill(); } }
      break;
    }
    case 'plate':
      P.rr(ctx, -W * 0.5, shY, W, h + 2, 4, c, { line: 1.5, amt: 0.45 });
      P.rr(ctx, -W * 0.32, shY + 2.5, W * 0.64, h * 0.45, 3, shade(c, 0.12), { line: 1.1, amt: 0.5 });
      ctx.strokeStyle = tr; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0.5, shY + 2.5); ctx.lineTo(0.5, shY + 2.5 + h * 0.45); ctx.stroke();
      if (s.emblem) { P.ell(ctx, 0.5, shY + h * 0.28, 2.2, 2.2, s.emblem, { line: 0.8 }); }
      // tassets
      P.rr(ctx, -W * 0.52, hipY - 2, W * 0.48, 5.5, 1.5, shade(c, -0.1), { line: 1.1 });
      P.rr(ctx, W * 0.04, hipY - 2, W * 0.48, 5.5, 1.5, shade(c, -0.1), { line: 1.1 });
      break;
    case 'leather':
      P.rr(ctx, -W * 0.5, shY, W, h + 1.5, 4.5, c, { line: 1.5 });
      ctx.strokeStyle = shade(c, -0.4); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-W * 0.45, shY + 1); ctx.lineTo(W * 0.4, hipY - 1); ctx.stroke();
      ctx.strokeStyle = tr; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-W * 0.45, shY + 1); ctx.lineTo(W * 0.4, hipY - 1); ctx.stroke();
      break;
    case 'bones':
      P.rr(ctx, -W * 0.45, shY, W * 0.9, h + 1, 4, '#2a2030', { line: 1.4 });
      ctx.strokeStyle = s.skin || '#e8e0cc'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) { const y = shY + 3 + i * 3.2; ctx.beginPath(); ctx.moveTo(-W * 0.35, y); ctx.quadraticCurveTo(0, y + 1.5, W * 0.35, y); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(0.5, shY + 1); ctx.lineTo(0.5, hipY); ctx.stroke();
      break;
    case 'rags':
      P.poly(ctx, [-W * 0.5, shY, W * 0.5, shY, W * 0.55, hipY + 1, W * 0.25, hipY + 4, 0, hipY, -W * 0.25, hipY + 4, -W * 0.55, hipY + 1], c, { line: 1.4 });
      break;
    case 'shadow':
      P.blob(ctx, [-W * 0.55, shY + 1, W * 0.55, shY + 1, W * 0.6, hipY + 3, 0, hipY + 9 + p.sway, -W * 0.6, hipY + 3], c, { line: 1.3, amt: 0.5 });
      break;
    default: // tunic
      P.rr(ctx, -W * 0.5, shY, W, h + 3, 4.5, c, { line: 1.5 });
      ctx.strokeStyle = tr; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-W * 0.48, hipY + 1); ctx.lineTo(W * 0.48, hipY + 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2, shY + 1); ctx.lineTo(1, shY + 5); ctx.lineTo(4, shY + 1); ctx.stroke();
  }
  if (s.belt && s.torsoStyle !== 'robe' && s.torsoStyle !== 'shadow') {
    P.rr(ctx, -W * 0.52, hipY - 3.5, W * 1.04, 3, 1, s.belt, { line: 1.1 });
    P.rr(ctx, -1, hipY - 4, 3.5, 4, 0.8, s.buckle || '#e0c060', { line: 0.8 });
  }
  if (s.chestGem) { P.glow(ctx, 0.5, shY + 5, 6, s.chestGem, 0.7); P.ell(ctx, 0.5, shY + 5, 1.8, 1.8, s.chestGem, { line: 0.8 }); }
  if (s.sash) { ctx.strokeStyle = s.sash; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(W * 0.45, shY + 1); ctx.lineTo(-W * 0.4, hipY - 2); ctx.stroke(); }
}

function drawWings(ctx, wg, x, y, p, t) {
  const f = Math.sin(t * TAU) * 0.5 + 0.5; // 0..1 flap
  const span = (wg.span || 22) * (0.85 + f * 0.15), up = (wg.up || 14) * (0.7 + f * 0.3);
  const c = wg.color || '#f0f0ff';
  if (wg.style === 'energy') {
    ctx.save(); ctx.globalAlpha *= 0.75;
    for (const dir of [-1, 1]) {
      P.blob(ctx, [x, y, x + dir * span * 0.5, y - up - 4, x + dir * span, y - up, x + dir * span * 0.8, y + 2, x + dir * span * 0.5, y + 8], c, { line: 0, amt: 0.5 });
    }
    P.glow(ctx, x, y - 4, span, c, 0.35);
    ctx.restore(); return;
  }
  for (const dir of [-1, 1]) {
    if (wg.style === 'bat' || wg.style === 'dragon') {
      const pts = [x, y, x + dir * span * 0.45, y - up - 3, x + dir * span, y - up + 2, x + dir * span * 0.85, y + 4, x + dir * span * 0.6, y + 1, x + dir * span * 0.45, y + 7, x + dir * span * 0.25, y + 3];
      P.poly(ctx, pts, c, { line: 1.3 });
      ctx.strokeStyle = shade(c, -0.4); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dir * span * 0.85, y + 4); ctx.moveTo(x + dir * span * 0.45, y - up - 3); ctx.lineTo(x + dir * span * 0.45, y + 7); ctx.stroke();
    } else { // feathered
      for (let i = 0; i < 4; i++) {
        const k = 1 - i * 0.18;
        P.blob(ctx, [x, y + i * 2, x + dir * span * 0.5 * k, y - up * k - 2 + i * 3, x + dir * span * k, y - up * 0.6 * k + i * 4, x + dir * span * 0.7 * k, y + 4 + i * 3], i % 2 ? shade(c, -0.08) : c, { line: 1.1 });
      }
      if (wg.trim) { ctx.strokeStyle = wg.trim; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + dir * span * 0.5, y - up - 2, x + dir * span, y - up * 0.6); ctx.stroke(); }
    }
  }
}

// Build (or fetch) an animated sheet for a hero class id
function heroSheet(classId) {
  return Art.sheet('hero_' + classId, () => {
    const spec = CLASSES[classId].look;
    const h = 64 + (spec.wings ? 8 : 0) + (spec.helmet === 'wizard' ? 10 : 0);
    return new SpriteSheet(spec.wings ? 64 : 56, h, h - 8, (c, a, t) => drawHumanoid(c, spec, a, t));
  });
}
