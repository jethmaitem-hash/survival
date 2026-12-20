'use strict';
// =====================================================================
// Environment, props, projectiles, pickups, and UI icon painters.
// =====================================================================
const ARENAS = {
  grassland: { name: 'Verdant Grassland', base: '#5f9a3e', dark: '#4a8030', light: '#7ab84e', accent: ['#f0e060', '#ffffff', '#e070a0', '#80a0ff'], dirt: '#8a6a40', props: { tree: 26, rock: 22, statue: 5, pillar: 10, wall: 7, crystal: 3, torch: 14, bush: 40 }, unlock: 0, desc: 'Rolling meadows dotted with ruins.' },
  forest: { name: 'Whispering Forest', base: '#3f7030', dark: '#2e5a24', light: '#558a3c', accent: ['#c0a040', '#b06030', '#e0e0a0', '#a080ff'], dirt: '#5a4028', props: { tree: 70, rock: 16, statue: 3, pillar: 4, wall: 3, crystal: 6, torch: 10, bush: 60 }, unlock: 12, desc: 'Dense ancient woods, darker nights.' },
  ashen: { name: 'Ashen Wastes', base: '#4a3a34', dark: '#2e2420', light: '#6a5046', accent: ['#ff6020', '#ffa040', '#ff3010', '#ffd060'], dirt: '#ff4a10', lava: true, noDecor: true, dark0: 0.06, props: { deadtree: 26, rock: 30, statue: 4, pillar: 8, wall: 4, torch: 18 }, unlock: 20, desc: 'Scorched earth and rivers of embers.' },
  frost: { name: 'Frozen Peaks', base: '#c4d4e0', dark: '#a2b6c8', light: '#e8f2f8', accent: ['#ffffff', '#a0e0ff', '#d0f0ff', '#80c0ff'], dirt: '#8aa8c0', noDecor: true, dark0: -0.06, props: { snowtree: 44, rock: 22, crystal: 14, pillar: 6, statue: 3, wall: 3, torch: 8 }, unlock: 30, desc: 'Howling snowfields where the dead march.' },
  void: { name: 'Hollow Throne', base: '#3a3048', dark: '#28203a', light: '#4c405e', accent: ['#c060ff'], dirt: '#8040c0', stone: true, moss: '#a050ff', noDecor: true, dark0: 0.18, props: { crystal: 24, pillar: 26, wall: 14, statue: 8, torch: 22, rock: 10 }, unlock: 50, desc: 'The shattered seat of the Hollow King.' },
  ruins: { name: 'Fallen Citadel', base: '#7a7468', dark: '#625c52', light: '#948e80', accent: ['#a0a090', '#6a8a50', '#c0b8a0', '#e0c080'], dirt: '#5a5040', stone: true, props: { tree: 8, rock: 20, statue: 12, pillar: 30, wall: 22, crystal: 8, torch: 26, bush: 12 }, unlock: 25, desc: 'A ruined castle courtyard.' },
};

const WorldArt = {
  ground(theme) {
    const A = ARENAS[theme], S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const c = cv.getContext('2d'), rnd = mulberry32(theme.length * 977 + 13);
    c.fillStyle = A.base; c.fillRect(0, 0, S, S);
    const wrap = (fn) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { c.save(); c.translate(ox, oy); fn(); c.restore(); } };
    // large tonal patches
    for (let i = 0; i < 26; i++) {
      const x = rnd() * S, y = rnd() * S, r = 40 + rnd() * 90, col = rnd() < 0.5 ? A.dark : A.light;
      wrap(() => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, 0.45)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); });
    }
    if (A.stone) {
      // flagstone tiles
      const ts = 64;
      for (let ty = 0; ty < S / ts; ty++) for (let tx = 0; tx < S / ts; tx++) {
        const off = (ty % 2) * ts / 2, x = tx * ts + off, y = ty * ts;
        const col = shade(A.base, (rnd() - 0.5) * 0.18);
        wrap(() => { c.fillStyle = col; c.fillRect(x + 2, y + 2, ts - 4, ts - 4); c.strokeStyle = rgba('#2a2620', 0.5); c.lineWidth = 2; c.strokeRect(x + 1, y + 1, ts - 2, ts - 2); });
        if (rnd() < 0.3) wrap(() => { c.strokeStyle = rgba('#2a2620', 0.35); c.lineWidth = 1; c.beginPath(); c.moveTo(x + rnd() * ts, y + 4); c.lineTo(x + ts / 2, y + ts / 2); c.lineTo(x + rnd() * ts, y + ts - 4); c.stroke(); });
      }
      for (let i = 0; i < 400; i++) { const x = rnd() * S, y = rnd() * S; wrap(() => { c.fillStyle = rgba(A.moss || '#5a8a40', 0.6); c.fillRect(x, y, 2, 3); }); }
    } else {
      // grass blades
      for (let i = 0; i < 2600; i++) {
        const x = rnd() * S, y = rnd() * S, h = 3 + rnd() * 5, col = rnd() < 0.5 ? A.dark : A.light;
        wrap(() => { c.strokeStyle = col; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 3, y - h); c.stroke(); });
      }
      for (let i = 0; i < 70; i++) {
        const x = rnd() * S, y = rnd() * S, col = A.accent[Math.floor(rnd() * A.accent.length)];
        wrap(() => { for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; c.fillStyle = col; c.beginPath(); c.arc(x + Math.cos(a) * 1.8, y + Math.sin(a) * 1.8, 1.4, 0, TAU); c.fill(); } c.fillStyle = '#f8d040'; c.beginPath(); c.arc(x, y, 1, 0, TAU); c.fill(); });
      }
      for (let i = 0; i < 40; i++) { const x = rnd() * S, y = rnd() * S, r = 1.5 + rnd() * 2.5; wrap(() => { c.fillStyle = '#8a8478'; c.beginPath(); c.ellipse(x, y, r, r * 0.7, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, TAU); c.fill(); }); }
    }
    return cv;
  },
  dirtPatch(color) {
    return Art.makeImg(160, 110, (c) => {
      for (let i = 0; i < 6; i++) { const g = c.createRadialGradient(rand(-40, 40), rand(-25, 25), 0, 0, 0, 70); g.addColorStop(0, rgba(color, 0.5)); g.addColorStop(1, rgba(color, 0)); c.fillStyle = g; c.beginPath(); c.ellipse(rand(-20, 20), rand(-10, 10), rand(40, 70), rand(25, 45), 0, 0, TAU); c.fill(); }
      for (let i = 0; i < 25; i++) { c.fillStyle = rgba(shade(color, -0.3), 0.6); c.beginPath(); c.arc(rand(-60, 60), rand(-35, 35), rand(1, 2.5), 0, TAU); c.fill(); }
    }, 1);
  },
  props: {},
  buildProps() {
    const pr = this.props;
    pr.tree = [0, 1, 2].map((v) => Art.makeImg(110, 130, (c) => {
      c.translate(0, 40);
      P.shadow(c, 34, 12, 0.35, 6, 6);
      P.rr(c, -7, -30, 14, 34, 4, '#6a4426', { line: 1.8 });
      const cols = [['#3f8a34', '#2e6a28'], ['#4a7a2a', '#386020'], ['#2f6a40', '#22502e']][v];
      for (const [x, y, r] of [[-20, -50, 22], [20, -52, 22], [0, -70, 26], [-10, -40, 20], [12, -38, 20]]) P.ell(c, x, y, r, r * 0.9, cols[1], { line: 1.8 });
      for (const [x, y, r] of [[-16, -56, 16], [16, -58, 16], [0, -76, 18]]) P.ell(c, x, y, r, r * 0.9, cols[0], { line: 0, amt: 0.4 });
      if (v === 1) for (let i = 0; i < 6; i++) { c.fillStyle = '#e04040'; c.beginPath(); c.arc(rand(-25, 25), rand(-80, -40), 2.2, 0, TAU); c.fill(); }
    }, 1.5));
    pr.deadtree = [0, 1].map((v) => Art.makeImg(100, 130, (c) => {
      c.translate(0, 40);
      P.shadow(c, 26, 9, 0.35, 4, 6);
      const col = v ? '#3a2a22' : '#2a201c';
      c.strokeStyle = col; c.lineCap = 'round';
      const br = (x, y, a, len, w, d) => { const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); if (d > 0) { br(x2, y2, a - 0.5 + rand(-0.2, 0.2), len * 0.7, w * 0.65, d - 1); br(x2, y2, a + 0.45 + rand(-0.2, 0.2), len * 0.65, w * 0.65, d - 1); } };
      br(0, 4, -Math.PI / 2 + (v ? 0.1 : -0.1), 34, 9, 3);
      for (let i = 0; i < 5; i++) { c.fillStyle = '#ff6020'; c.globalAlpha = 0.7; c.beginPath(); c.arc(rand(-30, 30), rand(-90, -30), 1.6, 0, TAU); c.fill(); }
      c.globalAlpha = 1;
    }, 1.5));
    pr.snowtree = [0, 1].map((v) => Art.makeImg(100, 140, (c) => {
      c.translate(0, 44);
      P.shadow(c, 28, 10, 0.3, 4, 6);
      P.rr(c, -6, -22, 12, 26, 3, '#5a3e2a', { line: 1.6 });
      const g = v ? '#2f5a4a' : '#345e44';
      for (const [y, w] of [[-20, 34], [-44, 28], [-66, 21], [-84, 13]]) {
        P.blob(c, [-w, y, 0, y - 30, w, y], g, { line: 1.8 });
        P.blob(c, [-w * 0.8, y - 2, -w * 0.3, y - 9, 0, y - 4, w * 0.35, y - 10, w * 0.8, y - 2, w * 0.4, y - 13, 0, y - 22, -w * 0.4, y - 13], '#eef6fb', { line: 0, amt: 0.2 });
      }
    }, 1.5));
    pr.rock = [0, 1, 2].map((v) => Art.makeImg(70, 56, (c) => {
      P.shadow(c, 26, 8, 0.35, 3, 12);
      const r = 16 + v * 4;
      P.blob(c, [-r, 8, -r * 0.9, -6, -r * 0.3, -r * 0.8, r * 0.5, -r * 0.7, r, -2, r * 0.8, 10, 0, 13], '#8c877c', { line: 1.8, amt: 0.4 });
      P.blob(c, [-r * 0.5, -4, -r * 0.2, -r * 0.6, r * 0.4, -r * 0.5, r * 0.2, -2], '#a8a294', { line: 0, amt: 0.3 });
      if (v === 2) P.blob(c, [-r * 0.9, 2, -r * 0.6, -4, -r * 0.2, -2, -r * 0.4, 4], '#5a8a3a', { line: 1 });
    }, 1.5));
    pr.bush = [0, 1].map((v) => Art.makeImg(50, 40, (c) => {
      P.shadow(c, 18, 6, 0.3, 2, 10);
      const col = v ? '#4a8a34' : '#3a7a40';
      for (const [x, y, r] of [[-9, 2, 10], [9, 2, 10], [0, -5, 12]]) P.ell(c, x, y, r, r * 0.85, col, { line: 1.5 });
      if (v) for (let i = 0; i < 4; i++) { c.fillStyle = '#ff80b0'; c.beginPath(); c.arc(rand(-12, 12), rand(-10, 6), 2, 0, TAU); c.fill(); }
    }, 1.5));
    pr.statue = [Art.makeImg(70, 120, (c) => {
      c.translate(0, 40);
      P.shadow(c, 26, 9, 0.35, 4, 4);
      P.rr(c, -22, -14, 44, 18, 3, '#7a766c', { line: 1.8 });
      P.rr(c, -18, -20, 36, 8, 2, '#8a867c', { line: 1.5 });
      c.save(); c.translate(0, -20); c.scale(1.25, 1.25);
      drawHumanoid(c, { skin: '#a8a498', hairStyle: 'long', hair: '#9a968a', torso: '#a8a498', torsoStyle: 'robe', trim: '#8a867c', weapon: { type: 'sword', color: '#b8b4a8', hilt: '#9a968a' }, offhand: { type: 'shield', color: '#9a968a', trim: '#b8b4a8' }, helmet: 'knight', helmColor: '#a8a498', helmTrim: '#8a867c', eyeColor: '#6a665c', blush: false, pants: '#a8a498', boots: '#9a968a' }, 'idle', 0);
      c.restore();
      c.fillStyle = 'rgba(80,120,60,0.6)'; c.beginPath(); c.ellipse(-12, -6, 8, 3, 0, 0, TAU); c.fill();
    }, 1.5)];
    pr.pillar = [0, 1].map((v) => Art.makeImg(50, 110, (c) => {
      c.translate(0, 40);
      P.shadow(c, 18, 7, 0.35, 3, 3);
      P.rr(c, -17, -8, 34, 10, 2, '#8a867c', { line: 1.7 });
      const h = v ? 40 : 70;
      P.rr(c, -12, -8 - h, 24, h, 2, '#a09a8e', { line: 1.7, amt: 0.25 });
      c.strokeStyle = 'rgba(60,50,40,0.35)'; c.lineWidth = 1.2; for (const x of [-6, 0, 6]) { c.beginPath(); c.moveTo(x, -6 - h); c.lineTo(x, -10); c.stroke(); }
      if (v) P.poly(c, [-12, -8 - h, -6, -14 - h, 2, -6 - h, 8, -12 - h, 12, -8 - h], '#a09a8e', { line: 1.5 });
      else P.rr(c, -16, -16 - h, 32, 9, 2, '#8a867c', { line: 1.7 });
      c.fillStyle = 'rgba(80,130,60,0.7)'; c.beginPath(); c.ellipse(-8, -14, 6, 3, 0.4, 0, TAU); c.fill();
    }, 1.5));
    pr.wall = [0, 1].map((v) => Art.makeImg(140, 80, (c) => {
      c.translate(0, 14);
      P.shadow(c, 66, 9, 0.35, 4, 8);
      const top = v ? [-64, -20, -40, -26, -20, -18, 0, -34, 20, -30, 40, -14, 64, -16] : [-64, -30, -30, -36, 0, -28, 30, -38, 64, -32];
      const pts = [-64, 8, ...top, 64, 8];
      P.poly(c, pts, '#8c867a', { line: 1.8, amt: 0.25 });
      c.strokeStyle = 'rgba(50,40,30,0.45)'; c.lineWidth = 1.2;
      for (let y = -2; y > -34; y -= 9) { c.beginPath(); c.moveTo(-63, y); c.lineTo(63, y); c.stroke(); for (let x = -60 + ((y / 9) % 2) * 10; x < 63; x += 20) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 9); c.stroke(); } }
      c.fillStyle = 'rgba(70,110,50,0.6)'; c.beginPath(); c.ellipse(-40, 4, 14, 4, 0, 0, TAU); c.ellipse(30, 5, 10, 3, 0, 0, TAU); c.fill();
    }, 1.5));
    pr.crystal = [Art.makeImg(60, 90, (c) => {
      c.translate(0, 30);
      P.shadow(c, 20, 7, 0.35, 2, 2);
      P.glow(c, 0, -26, 36, '#80a0ff', 0.4);
      P.rr(c, -16, -6, 32, 10, 3, '#5a5868', { line: 1.6 });
      P.poly(c, [-8, -6, -10, -36, 0, -56, 10, -36, 8, -6], '#7a8aff', { line: 1.6, amt: 0.5 });
      P.poly(c, [-14, -4, -18, -22, -10, -30, -8, -6], '#a080ff', { line: 1.3, amt: 0.5 });
      P.poly(c, [10, -4, 14, -26, 18, -16, 14, -4], '#60c0ff', { line: 1.3, amt: 0.5 });
      P.highlight(c, -3, -38, 2, 8, 0.6);
    }, 1.5)];
    pr.torch = [Art.makeImg(30, 70, (c) => {
      c.translate(0, 26);
      P.shadow(c, 9, 4, 0.35, 1, 1);
      P.rr(c, -3, -40, 6, 42, 2, '#5a4030', { line: 1.4 });
      P.rr(c, -6, -44, 12, 6, 2, '#3a3a40', { line: 1.3 });
    }, 1.5)];
    pr.flame = [0, 1, 2, 3].map((i) => Art.makeImg(24, 30, (c) => {
      const w = Math.sin(i / 4 * TAU) * 1.5;
      P.blob(c, [0, -13 + w, 5, -2, 3, 6, -3, 6, -5, -2], '#ff8a20', { line: 0, amt: 0.4 });
      P.blob(c, [0, -6 - w, 3, 1, 0, 5, -3, 1], '#ffe060', { line: 0 });
    }, 2));
    pr.mush = [Art.makeImg(26, 20, (c) => { for (const [x, s] of [[-5, 1], [5, 0.7]]) { P.rr(c, x - 1.5 * s, 0, 3 * s, 6 * s, 1, '#f0e8d0', { line: 1 }); P.ell(c, x, 0, 6 * s, 4 * s, '#d04030', { line: 1.2 }); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 2 * s, -1, 1, 0, TAU); c.arc(x + 2 * s, 0, 0.8, 0, TAU); c.fill(); } }, 1.5)];
    pr.light = Art.makeImg(128, 128, (c) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-64, -64, 128, 128); }, 1);
  },
};

// ---------------- Projectile & FX sprites ----------------
const FxArt = {
  cache: {},
  glow(color, r = 16) {
    const k = 'g' + color + r; if (this.cache[k]) return this.cache[k];
    return (this.cache[k] = Art.makeImg(r * 2, r * 2, (c) => P.glow(c, 0, 0, r, color, 0.9), 1));
  },
  orb(color, r = 6) {
    const k = 'o' + color + r; if (this.cache[k]) return this.cache[k];
    return (this.cache[k] = Art.makeImg(r * 5, r * 5, (c) => { P.glow(c, 0, 0, r * 2.4, color, 0.7); P.ell(c, 0, 0, r, r, shade(color, 0.3), { line: 0, amt: 0.5 }); P.ell(c, 0, 0, r * 0.5, r * 0.5, '#ffffff', { line: 0, flat: true }); }, 2));
  },
  bolt(color, len = 22, w = 5) {
    const k = 'b' + color + len + w; if (this.cache[k]) return this.cache[k];
    return (this.cache[k] = Art.makeImg(len + w * 4, w * 5, (c) => {
      P.glow(c, len * 0.2, 0, w * 2.4, color, 0.6);
      const g = c.createLinearGradient(-len / 2, 0, len / 2, 0); g.addColorStop(0, rgba(color, 0)); g.addColorStop(0.6, color); g.addColorStop(1, '#ffffff');
      c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, len / 2, w / 2, 0, 0, TAU); c.fill();
    }, 2));
  },
  shape(kind, color) {
    const k = 's' + kind + color; if (this.cache[k]) return this.cache[k];
    let img;
    switch (kind) {
      case 'arrow': img = Art.makeImg(34, 12, (c) => { P.line(c, -14, 0, 9, 0, '#c8a060', 1.8); P.poly(c, [8, -3, 15, 0, 8, 3], color || '#d0d6e0', { line: 1 }); P.poly(c, [-15, -3.5, -10, 0, -15, 3.5, -12, 0], color === '#d0d6e0' ? '#e04040' : color, { line: 0.8 }); }, 2); break;
      case 'dagger': img = Art.makeImg(24, 12, (c) => { c.rotate(Math.PI / 2); WeaponArt.dagger(c, { color: color || '#d8dde8' }); }, 2); break;
      case 'shuriken': img = Art.makeImg(18, 18, (c) => { c.translate(0, 4); WeaponArt.shuriken(c, { color: color || '#c0c8d4' }); }, 2); break;
      case 'sword': img = Art.makeImg(40, 16, (c) => { c.rotate(Math.PI / 2); c.translate(0, 10); WeaponArt.sword(c, { color: color || '#d8e0f0' }); }, 2); break;
      case 'axe': img = Art.makeImg(30, 30, (c) => { c.translate(-6, 10); WeaponArt.axe(c, { color, size: 0.8 }); }, 2); break;
      case 'bullet': img = Art.makeImg(16, 8, (c) => { P.glow(c, 0, 0, 6, color || '#ffd060', 0.6); P.rr(c, -5, -2, 10, 4, 2, color || '#ffd060', { line: 0.8 }); }, 2); break;
      case 'rocket': img = Art.makeImg(30, 14, (c) => { P.rr(c, -9, -3.5, 16, 7, 3, '#8a8f9a', { line: 1.1 }); P.poly(c, [7, -3.5, 13, 0, 7, 3.5], color || '#e04030', { line: 1 }); P.poly(c, [-9, -3.5, -13, -6, -11, 0, -13, 6, -9, 3.5], '#5a5f6a', { line: 1 }); }, 2); break;
      case 'grenade': img = Art.makeImg(16, 16, (c) => { P.ell(c, 0, 0, 5, 5, color || '#5a7a3a', { line: 1.1 }); P.rr(c, -1.5, -7, 3, 3, 1, '#8a8f9a', { line: 0.8 }); }, 2); break;
      case 'rock': img = Art.makeImg(30, 30, (c) => P.blob(c, [-10, 4, -8, -8, 2, -11, 10, -5, 9, 7, 0, 10], color || '#8c877c', { line: 1.5 }), 2); break;
      case 'skull': img = Art.makeImg(22, 22, (c) => { P.glow(c, 0, 0, 11, color, 0.6); P.ell(c, 0, 0, 5, 4.6, '#e8e0cc', { line: 1 }); c.fillStyle = color; c.beginPath(); c.arc(-1.8, -0.5, 1.2, 0, TAU); c.arc(1.8, -0.5, 1.2, 0, TAU); c.fill(); }, 2); break;
      case 'web': img = Art.makeImg(26, 26, (c) => { c.strokeStyle = 'rgba(240,240,240,0.9)'; c.lineWidth = 1; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 11, Math.sin(a) * 11); c.stroke(); } for (const r of [4, 8, 11]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); } }, 2); break;
      case 'feather': img = Art.makeImg(26, 12, (c) => { P.glow(c, 0, 0, 10, color, 0.5); P.blob(c, [-11, 0, -2, -4, 10, 0, -2, 4], color, { line: 1 }); }, 2); break;
      case 'meteor': img = Art.makeImg(40, 40, (c) => { P.glow(c, 0, 0, 20, color || '#ff6020', 0.8); P.blob(c, [-8, 4, -6, -7, 3, -9, 9, -3, 7, 7, -1, 9], '#5a3a2a', { line: 1.3 }); c.strokeStyle = '#ffb040'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-4, -2); c.lineTo(1, 1); c.lineTo(4, -4); c.stroke(); }, 2); break;
      case 'star': img = Art.makeImg(26, 26, (c) => { P.glow(c, 0, 0, 13, color, 0.8); const pts = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 2.5 : 6.5; pts.push(Math.cos(a) * r, Math.sin(a) * r); } P.poly(c, pts, '#fffbe0', { line: 0 }); }, 2); break;
      case 'slash': img = Art.makeImg(80, 80, (c) => { c.strokeStyle = rgba(color, 0.9); c.lineCap = 'round'; for (let i = 0; i < 3; i++) { c.lineWidth = 6 - i * 2; c.globalAlpha = 0.5 + i * 0.25; c.beginPath(); c.arc(0, 0, 30 - i * 2, -0.9, 0.9); c.stroke(); } }, 1.5); break;
      default: img = this.orb(color);
    }
    return (this.cache[k] = img);
  },
};

// ---------------- Pickups ----------------
const PickupArt = {
  imgs: {},
  build() {
    const I = this.imgs;
    const gem = (col, s) => Art.makeImg(20 * s, 24 * s, (c) => { c.scale(s, s); P.glow(c, 0, 0, 9, col, 0.5); P.poly(c, [0, -7, 5, -1, 0, 7, -5, -1], col, { line: 1.1, amt: 0.5 }); P.poly(c, [0, -7, 2, -1, 0, 3, -2, -1], '#ffffff', { line: 0, flat: true }); }, 2);
    I.xp1 = gem('#4ac0ff', 0.85); I.xp2 = gem('#5aff7a', 1); I.xp3 = gem('#ff4a6a', 1.2); I.xp4 = gem('#ffd040', 1.4);
    I.coin = [0, 1, 2, 3].map((f) => Art.makeImg(16, 16, (c) => { const sx = Math.abs(Math.cos(f / 4 * Math.PI)) * 0.8 + 0.2; c.scale(sx, 1); P.ell(c, 0, 0, 5.5, 5.5, '#f0c030', { line: 1.1, amt: 0.4 }); P.ell(c, 0, 0, 3.2, 3.2, '#ffe070', { line: 0, flat: true }); c.fillStyle = '#c09020'; c.fillRect(-0.7, -2.2, 1.4, 4.4); }, 2));
    I.potion = Art.makeImg(22, 26, (c) => { P.glow(c, 0, 2, 12, '#ff4060', 0.5); P.ell(c, 0, 3, 7, 7, '#e02040', { line: 1.3, amt: 0.4 }); P.rr(c, -2.5, -8, 5, 6, 1, '#c8e0f0', { line: 1.1 }); P.rr(c, -3, -10, 6, 3, 1, '#8a5a30', { line: 1 }); P.highlight(c, -2.5, 1, 1.5, 2.5, 0.7); }, 2);
    I.shieldorb = Art.makeImg(24, 24, (c) => { P.glow(c, 0, 0, 12, '#60c0ff', 0.7); P.ell(c, 0, 0, 6, 6, '#80d0ff', { line: 1.1, amt: 0.5 }); WeaponArt.shield(c, { color: '#4080c0', trim: '#e0f0ff', size: 0.45 }); }, 2);
    const potionLike = (col, sym) => Art.makeImg(24, 24, (c) => { P.glow(c, 0, 0, 12, col, 0.6); P.ell(c, 0, 0, 7, 7, col, { line: 1.2, amt: 0.4 }); c.fillStyle = '#fff'; c.font = 'bold 9px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sym, 0, 0.5); }, 2);
    I.dmgboost = potionLike('#ff6030', '⚔'.length ? 'D' : 'D'); I.speedboost = potionLike('#40e0a0', 'S');
    I.dmgboost = Art.makeImg(24, 24, (c) => { P.glow(c, 0, 0, 12, '#ff6030', 0.6); P.ell(c, 0, 0, 7, 7, '#d04020', { line: 1.2, amt: 0.4 }); c.save(); c.scale(0.45, 0.45); c.translate(0, 10); c.rotate(0.6); WeaponArt.sword(c, { color: '#fff', hilt: '#ffd040' }); c.restore(); }, 2);
    I.speedboost = Art.makeImg(24, 24, (c) => { P.glow(c, 0, 0, 12, '#40e0a0', 0.6); P.ell(c, 0, 0, 7, 7, '#20b080', { line: 1.2, amt: 0.4 }); P.poly(c, [-3, -5, 2, -1, -1, 0, 3, 5, -2, 1, 1, 0], '#ffffff', { line: 0.6 }); }, 2);
    I.magnet = Art.makeImg(24, 24, (c) => { P.glow(c, 0, 0, 12, '#c040ff', 0.4); c.lineCap = 'butt'; c.strokeStyle = OUTLINE; c.lineWidth = 6.5; c.beginPath(); c.arc(0, -1, 5, Math.PI, 0, true); c.stroke(); c.strokeStyle = '#e03040'; c.lineWidth = 4; c.stroke(); c.fillStyle = '#e0e0e0'; c.fillRect(-7, -1, 4, 4); c.fillRect(3, -1, 4, 4); }, 2);
    I.ultorb = Art.makeImg(26, 28, (c) => { P.glow(c, 0, 0, 14, '#b060ff', 0.8); P.poly(c, [0, -11, 7, -2, 4, 9, -4, 9, -7, -2], '#a050f0', { line: 1.2, amt: 0.5 }); P.poly(c, [0, -11, 3, -2, 0, 6, -3, -2], '#f0d0ff', { line: 0, flat: true }); }, 2);
    I.bomb = Art.makeImg(24, 26, (c) => { P.ell(c, 0, 3, 7, 7, '#3a3a48', { line: 1.3, amt: 0.4 }); P.rr(c, -2, -6, 4, 3, 1, '#8a8f9a', { line: 0.9 }); P.line(c, 0, -6, 3, -10, '#8a6a40', 1.2); P.glow(c, 3, -10, 5, '#ffd040', 0.9); P.highlight(c, -2.5, 0.5, 1.5, 2, 0.5); }, 2);
    I.invuln = Art.makeImg(26, 26, (c) => { P.glow(c, 0, 0, 13, '#ffe060', 0.8); const pts = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 3.2 : 8; pts.push(Math.cos(a) * r, Math.sin(a) * r); } P.poly(c, pts, '#ffd040', { line: 1.1, amt: 0.4 }); }, 2);
    const chest = (body, trim, glow) => Art.makeImg(34, 30, (c) => { P.glow(c, 0, 0, 18, glow, 0.5); P.shadow(c, 13, 3.5, 0.35, 0, 9); P.rr(c, -12, -3, 24, 12, 2, body, { line: 1.4 }); P.blob(c, [-12, -2, -11, -9, 0, -12, 11, -9, 12, -2], shade(body, 0.1), { line: 1.4 }); P.rr(c, -13, -3.5, 26, 3, 1, trim, { line: 1 }); P.rr(c, -2.5, -5, 5, 6, 1, trim, { line: 1 }); P.rr(c, -9, -10, 2.5, 19, 0.8, trim, { line: 0.7 }); P.rr(c, 6.5, -10, 2.5, 19, 0.8, trim, { line: 0.7 }); }, 2);
    I.goldchest = chest('#8a5a30', '#f0c030', '#ffd060');
    I.legendchest = chest('#5a2a8a', '#ffb040', '#ff9020');
    I.bosschest = chest('#8a1a2a', '#ffe070', '#ff4040');
    const bag = (col) => Art.makeImg(26, 28, (c) => { P.glow(c, 0, 0, 14, col, 0.7); P.blob(c, [-8, 8, -9, -1, -4, -6, 4, -6, 9, -1, 8, 8], '#a07850', { line: 1.3 }); P.rr(c, -4, -9, 8, 4, 1.5, col, { line: 1 }); }, 2);
    I.item = {}; for (const r of Object.keys(RARITY)) I.item[r] = bag(RARITY[r].color);
    I.shard = Art.makeImg(20, 24, (c) => { P.glow(c, 0, 0, 10, '#c080ff', 0.7); P.poly(c, [0, -8, 4, -2, 2, 7, -3, 5, -4, -2], '#b070ff', { line: 1.1, amt: 0.5 }); }, 2);
    I.core = Art.makeImg(22, 22, (c) => { P.glow(c, 0, 0, 11, '#ff5030', 0.8); P.ell(c, 0, 0, 5.5, 5.5, '#ff7040', { line: 1.1, amt: 0.5 }); P.ell(c, 0, 0, 2.5, 2.5, '#ffe0a0', { line: 0, flat: true }); }, 2);
  },
};

// ---------------- UI icons (cached data URLs) ----------------
const Icons = {
  cache: {},
  get(key, color, size = 48) {
    const k = key + '|' + (color || '') + '|' + size;
    if (this.cache[k]) return this.cache[k];
    const cv = document.createElement('canvas'); cv.width = cv.height = size * 2;
    const c = cv.getContext('2d'); c.scale(2 * size / 48, 2 * size / 48); c.translate(24, 24);
    try { this.paint(c, key, color); } catch (e) { console.warn('icon', key, e); }
    return (this.cache[k] = cv.toDataURL());
  },
  frame(c, col) {
    const g = c.createRadialGradient(-6, -8, 2, 0, 0, 26); g.addColorStop(0, shade(col, 0.15)); g.addColorStop(1, shade(col, -0.55));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 21, 0, TAU); c.fill();
    c.strokeStyle = shade(col, 0.4); c.lineWidth = 2; c.stroke();
  },
  paint(c, key, color) {
    const col = color || '#6a5aa0';
    const [base, sub] = key.split(':');
    if (base === 'w' && WEAPONS[sub] && WEAPONS[sub].wart) { this.frame(c, col); c.save(); c.translate(-2, 10); c.rotate(0.7); c.scale(0.95, 0.95); WeaponArt.draw(c, WEAPONS[sub].wart, { pull: 0 }); c.restore(); return; }
    if (base === 'w') { // weapon id
      this.frame(c, col); c.save(); c.scale(0.9, 0.9); c.rotate(-0.6); GunArt.draw(c, sub, true); c.restore(); return;
    }
    if (base === 'cw') { // class weapon type
      this.frame(c, col); c.save(); c.translate(-2, 10); c.rotate(0.7); c.scale(0.95, 0.95); const w = CLASSES[sub] ? CLASSES[sub].look.weapon : { type: sub }; WeaponArt.draw(c, w, { pull: 0 }); c.restore(); return;
    }
    if (base === 'slot') { this.frame(c, col); this.slot(c, sub, col); return; }
    if (base === 'pickup') { const im = PickupArt.imgs[sub]; if (im) { const img = Array.isArray(im) ? im[0] : im; c.drawImage(img, -img.lw * 0.9, -img.lw * 0.9, img.lw * 1.8, img.lh * 1.8 * (img.lw / img.lw)); } return; }
    this.frame(c, col);
    this.stat(c, base);
  },
  slot(c, slot, col) {
    const metal = '#c8ccd8';
    switch (slot) {
      case 'helmet': P.blob(c, [-11, 7, -11, -6, 0, -12, 11, -6, 11, 7], metal, { line: 1.6 }); c.fillStyle = '#1a1424'; c.fillRect(-1, -4, 10, 3); P.blob(c, [0, -11, -6, -18, -12, -12, -6, -9], col, { line: 1.2 }); break;
      case 'chest': P.poly(c, [-12, -10, -4, -12, 0, -8, 4, -12, 12, -10, 10, 10, -10, 10], metal, { line: 1.6 }); c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -8); c.lineTo(0, 9); c.stroke(); break;
      case 'gloves': P.blob(c, [-8, 10, -9, -2, -6, -10, 0, -11, 7, -8, 9, 0, 7, 10], '#8a6a4a', { line: 1.6 }); P.rr(c, -9, 6, 18, 5, 2, col, { line: 1.2 }); break;
      case 'boots': P.blob(c, [-6, -12, 4, -12, 4, 4, 12, 6, 12, 11, -7, 11], '#6a4a30', { line: 1.6 }); P.rr(c, -7, -12, 12, 4, 1.5, col, { line: 1.2 }); break;
      case 'weapon': c.save(); c.translate(-3, 9); c.rotate(0.75); WeaponArt.sword(c, { color: metal, hilt: col, gem: col }); c.restore(); break;
      case 'ring': c.strokeStyle = OUTLINE; c.lineWidth = 6; c.beginPath(); c.arc(0, 3, 9, 0, TAU); c.stroke(); c.strokeStyle = '#f0c040'; c.lineWidth = 3.5; c.stroke(); P.poly(c, [-5, -6, 0, -13, 5, -6, 0, -3], col, { line: 1.2, amt: 0.5 }); break;
      case 'amulet': c.strokeStyle = '#f0c040'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-10, -14); c.quadraticCurveTo(0, 2, 10, -14); c.stroke(); P.ell(c, 0, 3, 7, 8, '#f0c040', { line: 1.4 }); P.ell(c, 0, 3, 4, 5, col, { line: 1, amt: 0.5 }); break;
    }
  },
  stat(c, k) {
    const W = '#f4f0ff', Y = '#ffd040', R = '#ff4a5a', B = '#5ac0ff', G = '#5aff8a';
    const star = (r1, r2, n, col) => { const pts = []; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU - Math.PI / 2, r = i % 2 ? r2 : r1; pts.push(Math.cos(a) * r, Math.sin(a) * r); } P.poly(c, pts, col, { line: 1.3 }); };
    const heart = (col, s = 1) => { c.save(); c.scale(s, s); c.beginPath(); c.moveTo(0, 10); c.bezierCurveTo(-16, -2, -8, -14, 0, -6); c.bezierCurveTo(8, -14, 16, -2, 0, 10); P.finish(c, col, 0, 0, 20, 20, { line: 1.5 }); c.restore(); };
    const sword = (rot = 0.75, col = W) => { c.save(); c.translate(-3, 9); c.rotate(rot); WeaponArt.sword(c, { color: col, hilt: Y }); c.restore(); };
    const shieldI = (col = '#6a8ac0') => WeaponArt.shield(c, { color: col, trim: Y, size: 1.1 });
    switch (k) {
      case 'atk': sword(); break;
      case 'crit': c.strokeStyle = R; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 10, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.stroke(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; c.beginPath(); c.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); c.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); c.stroke(); } break;
      case 'critDmg': star(14, 6, 7, R); star(7, 3, 7, Y); break;
      case 'atkSpd': P.poly(c, [2, -14, -8, 2, -1, 2, -4, 14, 8, -3, 1, -3], Y, { line: 1.4 }); break;
      case 'hp': heart(R); break;
      case 'armor': shieldI(); break;
      case 'dr': shieldI('#8a8aa0'); c.strokeStyle = W; c.lineWidth = 2; c.beginPath(); c.moveTo(-5, 0); c.lineTo(-1, 4); c.lineTo(6, -5); c.stroke(); break;
      case 'regen': P.rr(c, -3.5, -11, 7, 22, 2, G, { line: 1.3 }); P.rr(c, -11, -3.5, 22, 7, 2, G, { line: 1.3 }); break;
      case 'lifesteal': c.beginPath(); c.moveTo(0, -13); c.quadraticCurveTo(11, 3, 0, 11); c.quadraticCurveTo(-11, 3, 0, -13); P.finish(c, '#c01030', 0, 0, 20, 24, { line: 1.4 }); P.highlight(c, -3, 2, 2, 3, 0.6); break;
      case 'execute': c.save(); c.translate(-2, 10); c.rotate(0.6); WeaponArt.axe(c, { color: '#d0d4dc', double: true }); c.restore(); break;
      case 'rage': P.blob(c, [0, -14, 8, -2, 6, 10, -6, 10, -8, -2, -2, -6], '#ff5020', { line: 1.3 }); P.blob(c, [0, -4, 4, 4, 0, 9, -4, 4], Y, { line: 0 }); break;
      case 'heal': heart(G, 0.9); break;
      case 'ability': star(14, 5, 4, '#a070ff'); P.ell(c, 0, 0, 3, 3, W, { line: 0 }); break;
      case 'cdr': P.poly(c, [-8, -12, 8, -12, 1, 0, 8, 12, -8, 12, -1, 0], '#c8a060', { line: 1.4 }); c.fillStyle = Y; c.beginPath(); c.moveTo(-5, 10); c.lineTo(5, 10); c.lineTo(0, 4); c.fill(); break;
      case 'area': for (const r of [13, 8, 3]) { c.strokeStyle = B; c.lineWidth = 2.2; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); } break;
      case 'ult': P.poly(c, [-13, 8, -13, -6, -6, 0, 0, -12, 6, 0, 13, -6, 13, 8], Y, { line: 1.4 }); P.ell(c, 0, 2, 2.5, 2.5, R, { line: 0.8 }); break;
      case 'speed': P.blob(c, [-6, -12, 4, -12, 4, 4, 12, 6, 12, 11, -7, 11], '#8a6a40', { line: 1.4 }); P.poly(c, [-14, -4, -8, -2, -14, 0], W, { line: 0.8 }); P.poly(c, [-15, 3, -8, 4, -15, 6], W, { line: 0.8 }); break;
      case 'xp': P.rr(c, -12, -9, 24, 18, 2, '#7a3aa0', { line: 1.4 }); c.fillStyle = '#efe4c8'; c.fillRect(-10, -7, 9, 14); c.fillRect(1, -7, 9, 14); c.fillStyle = B; c.fillRect(-8, -3, 5, 1.5); c.fillRect(3, -3, 5, 1.5); c.fillRect(-8, 1, 5, 1.5); break;
      case 'pickup': c.lineCap = 'butt'; c.strokeStyle = OUTLINE; c.lineWidth = 9; c.beginPath(); c.arc(0, -1, 8, Math.PI, 0, true); c.stroke(); c.strokeStyle = R; c.lineWidth = 6; c.stroke(); c.fillStyle = '#ddd'; c.fillRect(-11, -1, 6, 6); c.fillRect(5, -1, 6, 6); break;
      case 'gold': P.ell(c, 0, 0, 12, 12, '#f0c030', { line: 1.5, amt: 0.4 }); P.ell(c, 0, 0, 7, 7, '#ffe070', { line: 0, flat: true }); c.fillStyle = '#c09020'; c.fillRect(-1.2, -5, 2.4, 10); break;
      case 'dodge': P.blob(c, [-12, 10, -6, -4, 8, -13, 2, 2, -6, 8], '#e8e8ff', { line: 1.3 }); c.strokeStyle = '#a0a0c0'; c.lineWidth = 1; c.beginPath(); c.moveTo(-12, 10); c.lineTo(6, -10); c.stroke(); break;
      case 'shield': P.glow(c, 0, 0, 16, B, 0.6); P.ell(c, 0, 0, 11, 11, '#60b0ff', { line: 1.4, amt: 0.5 }); P.ell(c, 0, 0, 5, 5, '#e0f4ff', { line: 0, flat: true }); break;
      case 'resist': for (const [x, cc] of [[-7, '#ff6020'], [0, B], [7, G]]) P.ell(c, x, x === 0 ? -5 : 3, 6, 6, cc, { line: 1.2 }); break;
      case 'proj': for (const y of [-7, 0, 7]) { P.line(c, -11, y, 7, y, '#c8a060', 1.6); P.poly(c, [6, y - 3, 12, y, 6, y + 3], W, { line: 0.8 }); } break;
      case 'pierce': P.line(c, -13, 0, 9, 0, '#c8a060', 2); P.poly(c, [8, -4, 15, 0, 8, 4], W, { line: 1 }); c.strokeStyle = R; c.lineWidth = 2; c.beginPath(); c.arc(-3, 0, 6, 0, TAU); c.stroke(); break;
      case 'expl': star(14, 6, 8, '#ff8020'); star(7, 3, 8, Y); break;
      case 'explRad': star(9, 4, 8, '#ff8020'); c.strokeStyle = Y; c.lineWidth = 1.8; c.beginPath(); c.arc(0, 0, 14, 0, TAU); c.stroke(); break;
      case 'range': P.line(c, -12, 8, 10, -10, '#c8a060', 2); P.poly(c, [7, -12, 13, -13, 12, -7], W, { line: 1 }); c.strokeStyle = B; c.setLineDash([2, 3]); c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 13, 0, TAU); c.stroke(); c.setLineDash([]); break;
      case 'dash': for (let i = 0; i < 3; i++) P.poly(c, [-12 + i * 7, -8, -5 + i * 7, 0, -12 + i * 7, 8, -9 + i * 7, 0], i === 2 ? W : B, { line: 1 }); break;
      case 'dashDist': P.line(c, -12, 0, 12, 0, B, 2.5); P.poly(c, [8, -6, 15, 0, 8, 6], W, { line: 1 }); P.poly(c, [-8, -6, -15, 0, -8, 6], W, { line: 1 }); break;
      case 'freeze': for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * Math.PI / 3); P.line(c, 0, -13, 0, 13, '#c0f0ff', 2.5); c.restore(); } P.ell(c, 0, 0, 3, 3, B, { line: 0.8 }); break;
      case 'burn': P.blob(c, [0, -14, 9, 0, 6, 11, -6, 11, -9, 0], '#ff6020', { line: 1.4 }); P.blob(c, [0, -3, 4, 5, 0, 10, -4, 5], Y, { line: 0 }); break;
      case 'poison': c.beginPath(); c.moveTo(0, -13); c.quadraticCurveTo(11, 3, 0, 11); c.quadraticCurveTo(-11, 3, 0, -13); P.finish(c, '#60d030', 0, 0, 20, 24, { line: 1.4 }); c.fillStyle = '#204010'; c.beginPath(); c.arc(-2.5, 1, 1.6, 0, TAU); c.arc(2.5, 1, 1.6, 0, TAU); c.fill(); break;
      case 'spirit': P.glow(c, 0, 0, 16, '#ffe080', 0.6); P.blob(c, [-7, 0, -5, -9, 0, -11, 5, -9, 7, 0, 3, 8, 0, 13, -3, 8], '#fff0b0', { line: 1.2 }); c.fillStyle = '#806020'; c.beginPath(); c.arc(-2, -4, 1.3, 0, TAU); c.arc(2.5, -4, 1.3, 0, TAU); c.fill(); break;
      case 'luck': for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2 + Math.PI / 4); P.ell(c, 0, -6, 5, 6, G, { line: 1.2 }); c.restore(); } break;
      case 'rare': star(13, 5, 5, '#c070ff'); break;
      case 'skillpt': star(13, 6, 5, Y); P.ell(c, 0, 0, 3, 3, W, { line: 0 }); break;
      case 'trophy': P.blob(c, [-10, -12, 10, -12, 8, 0, 3, 4, 3, 8, 7, 12, -7, 12, -3, 8, -3, 4, -8, 0], Y, { line: 1.4 }); break;
      case 'skull': P.ell(c, 0, -2, 11, 10, '#e8e0cc', { line: 1.4 }); c.fillStyle = '#1a1020'; c.beginPath(); c.arc(-4, -2, 3, 0, TAU); c.arc(4, -2, 3, 0, TAU); c.fill(); P.rr(c, -5, 6, 10, 6, 1, '#e8e0cc', { line: 1.2 }); break;
      case 'crown': P.poly(c, [-13, 8, -13, -6, -6, 0, 0, -12, 6, 0, 13, -6, 13, 8], Y, { line: 1.4 }); break;
      case 'clock': P.ell(c, 0, 0, 12, 12, '#e8e0cc', { line: 1.5 }); c.strokeStyle = OUTLINE; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -8); c.moveTo(0, 0); c.lineTo(6, 2); c.stroke(); break;
      case 'shard': c.drawImage(PickupArt.imgs.shard, -12, -14, 24, 28); break;
      case 'core': c.drawImage(PickupArt.imgs.core, -12, -12, 24, 24); break;
      case 'scale': P.blob(c, [0, -12, 10, -2, 6, 10, -6, 10, -10, -2], '#e04030', { line: 1.4, amt: 0.5 }); c.strokeStyle = '#ffb060'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-5, 0); c.quadraticCurveTo(0, 6, 5, 0); c.stroke(); break;
      case 'essence': P.glow(c, 0, 0, 16, '#40e0ff', 0.8); star(12, 4, 4, '#a0f0ff'); star(6, 2, 4, '#ffffff'); break;
      default: star(12, 5, 5, W);
    }
  },
};

// ---------------- Legacy armory art (fallback when a weapon has no `wart`) ----------------
const GunArt = {
  // drawn pointing right, grip near origin. icon=true draws centered
  draw(c, id, icon) {
    const W = WEAPONS[id]; if (!W) return;
    const L = W.look || {}, body = L.body || '#6a4a30', metal = L.metal || '#9aa0ac', accent = L.accent || '#d4a63a', glow = L.glow;
    if (icon) c.translate(-10, 0);
    const len = L.len || 26;
    if (glow) P.glow(c, len * 0.6, -2, len * 0.6, glow, 0.5);
    switch (L.shape) {
      case 'shotgun': P.rr(c, -6, -2, 14, 6, 2, body, { line: 1.3 }); P.rr(c, 6, -5, len, 4, 1.5, metal, { line: 1.2 }); P.rr(c, 6, -1.5, len - 2, 3.5, 1.5, shade(metal, -0.15), { line: 1.1 }); break;
      case 'sniper': P.rr(c, -8, -2, 16, 6, 2, body, { line: 1.3 }); P.rr(c, 6, -4, len + 6, 3, 1, metal, { line: 1.1 }); P.rr(c, 2, -9, 12, 4, 2, '#2a2a34', { line: 1.1 }); P.ell(c, 14, -7, 1.6, 1.6, glow || '#60c0ff', { line: 0.6 }); break;
      case 'rocket': P.rr(c, -10, -6, len + 12, 9, 3, body, { line: 1.4 }); P.rr(c, len, -7, 4, 11, 1.5, metal, { line: 1.1 }); P.rr(c, -2, 2, 4, 6, 1, metal, { line: 1 }); break;
      case 'flame': P.rr(c, -6, -2, 12, 6, 2, body, { line: 1.3 }); P.ell(c, 4, 6, 6, 5, accent, { line: 1.2 }); P.rr(c, 6, -4, len - 4, 5, 2, metal, { line: 1.1 }); P.rr(c, len, -5, 5, 7, 1.5, shade(metal, -0.2), { line: 1.1 }); break;
      case 'laser': P.rr(c, -6, -3, 14, 7, 3, body, { line: 1.3 }); P.rr(c, 6, -4, len - 2, 6, 3, metal, { line: 1.2 }); for (let i = 0; i < 3; i++) P.ell(c, 10 + i * 6, -1, 1.5, 1.5, glow || '#40ffff', { line: 0 }); break;
      case 'grenade': P.rr(c, -6, -2, 12, 6, 2, body, { line: 1.3 }); P.ell(c, 10, 0, 7, 6, metal, { line: 1.2 }); P.rr(c, 12, -4, len - 6, 7, 3, shade(metal, -0.1), { line: 1.2 }); break;
      case 'mg': P.rr(c, -8, -3, 16, 7, 2, body, { line: 1.3 }); P.rr(c, 6, -5, len, 7, 2, metal, { line: 1.2 }); for (let i = 0; i < 4; i++) P.rr(c, 8 + i * 5, -6, 2, 9, 0.6, shade(metal, -0.25), { line: 0 }); P.rr(c, 0, 4, 6, 7, 1, accent, { line: 1 }); break;
      default: P.rr(c, -7, -2, 14, 6, 2, body, { line: 1.3 }); P.rr(c, 5, -4, len - 2, 5, 1.5, metal, { line: 1.2 }); P.rr(c, 0, 3, 4, 6, 1, metal, { line: 1 });
    }
    P.rr(c, -4, 2, 4, 7, 1.2, shade(body, -0.2), { line: 1.1 }); // grip
    c.fillStyle = accent; c.fillRect(-2, -1, 6, 1.4);
    if (L.runes) { c.fillStyle = glow || accent; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(len * 0.35 + i * 5, -2, 0.9, 0, TAU); c.fill(); } }
  },
};
