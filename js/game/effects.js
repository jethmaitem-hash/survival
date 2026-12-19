'use strict';
// =====================================================================
// EFFECTS — pooled particles, rings, floating damage numbers, flashes.
// Hard caps keep phones smooth.
// =====================================================================
class Effects {
  constructor(game) {
    this.g = game;
    const q = game.quality;
    this.maxP = q === 'low' ? 250 : q === 'med' ? 500 : 900;
    this.parts = new Pool(() => ({}), this.maxP);
    this.texts = new Pool(() => ({}), q === 'low' ? 60 : 130);
    this.rings = [];
    this.flashes = []; // light pulses
  }
  p(x, y, vx, vy, life, size, color, o) {
    const q = this.parts.get(); if (!q) return null;
    q.x = x; q.y = y; q.vx = vx; q.vy = vy; q.life = q.max = life; q.size = size; q.color = color;
    q.drag = (o && o.drag) || 2.5; q.grav = (o && o.grav) || 0; q.add = o ? o.add !== false : true; q.shrink = o && o.shrink !== undefined ? o.shrink : true; q.z = (o && o.z) || 0; q.kind = (o && o.kind) || 'dot';
    q.rot = Math.random() * TAU; q.vr = (o && o.vr) || 0;
    return q;
  }
  burst(x, y, color, n = 10, speed = 160, size = 3, life = 0.5, o) {
    if (!this.g.inView(x, y, 100)) return;
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = speed * (0.3 + Math.random() * 0.8); this.p(x, y, Math.cos(a) * s, Math.sin(a) * s, life * (0.6 + Math.random() * 0.6), size * (0.6 + Math.random() * 0.7), color, o); }
  }
  spark(x, y, ang, color, n = 5) {
    for (let i = 0; i < n; i++) { const a = ang + (Math.random() - 0.5) * 1.2, s = 140 + Math.random() * 220; this.p(x, y, Math.cos(a) * s, Math.sin(a) * s, 0.25 + Math.random() * 0.2, 2 + Math.random() * 1.5, color, { kind: 'line', drag: 5 }); }
  }
  blood(x, y, color = '#a01020', n = 8) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = 60 + Math.random() * 140; this.p(x, y, Math.cos(a) * s, Math.sin(a) * s - 60, 0.6 + Math.random() * 0.3, 2 + Math.random() * 2.5, color, { grav: 400, add: false, drag: 1.5 }); }
  }
  smoke(x, y, n = 6, color = '#606070') {
    for (let i = 0; i < n; i++) this.p(x + rand(-10, 10), y + rand(-10, 10), rand(-30, 30), rand(-60, -20), 0.9 + Math.random() * 0.6, 7 + Math.random() * 7, color, { add: false, shrink: false, kind: 'smoke', drag: 1 });
  }
  ring(x, y, r, color, dur = 0.4, width = 4) { if (this.rings.length < 80) this.rings.push({ x, y, r, color, t: 0, dur, width }); }
  light(x, y, r, dur = 0.3) { if (this.flashes.length < 40) this.flashes.push({ x, y, r, t: dur, dur }); }
  explosion(x, y, r, color = '#ff8020', big) {
    this.ring(x, y, r, color, 0.35, 6);
    this.ring(x, y, r * 0.6, '#ffffff', 0.25, 3);
    this.burst(x, y, color, big ? 26 : 14, r * 3, 4, 0.5);
    this.burst(x, y, '#ffe080', big ? 10 : 6, r * 2, 3, 0.35);
    if (this.g.quality !== 'low') this.smoke(x, y, big ? 8 : 4);
    this.light(x, y, r * 2.4, 0.35);
  }
  text(x, y, str, color = '#fff', size = 14, crit = false) {
    if (!this.g.settings.dmgNumbers) return;
    const t = this.texts.get(); if (!t) return;
    t.x = x + rand(-8, 8); t.y = y; t.str = str; t.color = color; t.size = size; t.crit = crit; t.life = t.max = crit ? 0.9 : 0.7; t.vy = crit ? -70 : -55;
  }
  update(dt) {
    for (const q of this.parts.active) {
      q.life -= dt; if (q.life <= 0) { q.dead = true; continue; }
      const d = Math.exp(-q.drag * dt); q.vx *= d; q.vy *= d; q.vy += q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt;
    }
    this.parts.sweep();
    for (const t of this.texts.active) { t.life -= dt; if (t.life <= 0) t.dead = true; t.y += t.vy * dt; t.vy *= Math.exp(-3 * dt); }
    this.texts.sweep();
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.t += dt; if (r.t >= r.dur) this.rings.splice(i, 1); }
    for (let i = this.flashes.length - 1; i >= 0; i--) { const f = this.flashes[i]; f.t -= dt; if (f.t <= 0) this.flashes.splice(i, 1); }
  }
  lights(L) { for (const f of this.flashes) L(f.x, f.y, f.r, f.t / f.dur); }
  draw(ctx) {
    // normal blended particles first
    for (const q of this.parts.active) {
      if (q.add) continue;
      const k = q.life / q.max;
      if (q.kind === 'smoke') { ctx.globalAlpha = k * 0.35; ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(q.x, q.y, q.size * (1.6 - k * 0.6), 0, TAU); ctx.fill(); }
      else { ctx.globalAlpha = Math.min(1, k * 1.5); ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(q.x, q.y, q.size * (q.shrink ? k : 1), 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    for (const q of this.parts.active) {
      if (!q.add) continue;
      const k = q.life / q.max, s = q.size * (q.shrink ? (0.3 + k * 0.7) : 1);
      ctx.globalAlpha = Math.min(1, k * 1.4);
      if (q.kind === 'line') { ctx.strokeStyle = q.color; ctx.lineWidth = s * 0.8; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 0.04, q.y - q.vy * 0.04); ctx.stroke(); }
      else if (q.kind === 'flame') { const img = FxArt.glow(q.color, 16); ctx.drawImage(img, q.x - s * 2, q.y - s * 2, s * 4, s * 4); }
      else { ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(q.x, q.y, s, 0, TAU); ctx.fill(); }
    }
    for (const r of this.rings) {
      const k = r.t / r.dur;
      ctx.globalAlpha = (1 - k) * 0.9; ctx.strokeStyle = r.color; ctx.lineWidth = r.width * (1 - k * 0.6);
      ctx.beginPath(); ctx.arc(r.x, r.y, Math.max(1, r.r * easeOut(k)), 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  drawTexts(ctx) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const t of this.texts.active) {
      const k = t.life / t.max, pop = t.crit ? 1 + Math.max(0, (k - 0.75)) * 3 : 1;
      ctx.globalAlpha = Math.min(1, k * 2.5);
      ctx.font = `900 ${Math.round(t.size * pop)}px "Trebuchet MS", sans-serif`;
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(20,10,30,0.9)'; ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color; ctx.fillText(t.str, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }
}
