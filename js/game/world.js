'use strict';
// =====================================================================
// WORLD — arena generation, environmental collisions, environment draw.
// =====================================================================
const PROP_DEF = {
  tree: { r: 17, oy: 44, scale: 1 }, deadtree: { r: 14, oy: 44, scale: 1 }, snowtree: { r: 16, oy: 46, scale: 1 }, rock: { r: 18, oy: 6, scale: 1 }, statue: { r: 22, oy: 44, scale: 1 }, pillar: { r: 15, oy: 42, scale: 1 },
  wall: { r: 14, oy: 22, scale: 1, wall: true }, crystal: { r: 15, oy: 34, scale: 1 }, torch: { r: 7, oy: 28, scale: 1 }, bush: { r: 0, oy: 4, scale: 1, decor: true },
};
Object.assign(Game.prototype, {
  // build the floor's map from its plan (see floorPlan in data/regions.js): layout decides where
  // props stand, where you arrive and where the (sealed) stairway waits
  buildWorld(floor) {
    const A = ARENAS[this.arenaId];
    const plan = this.journey ? floorPlan(floor || this.wave || this.startFloor || 1) : { layout: 'open', kind: 'battle', dark: 0, place: '' };
    this.plan = plan;
    const ctx = document.createElement('canvas').getContext('2d');
    this.groundPattern = ctx.createPattern(Art.img['ground_' + this.arenaId] || (Art.img['ground_' + this.arenaId] = WorldArt.ground(this.arenaId)), 'repeat');
    this.obstacles = []; this.decals = []; this._visibleObstacles = [];
    this.sgrid = new Grid(this.W, this.H, 160);
    const W = this.W, H = this.H, cx = W / 2, cy = H / 2, M = 140, L = plan.layout;
    // arrival point and stairway point
    let start = { x: cx, y: cy }, stair = null;
    if (L === 'road') { start = { x: 430, y: cy }; stair = { x: W - 430, y: cy + rand(-60, 60) }; }
    else if (this.journey && L !== 'arena') {
      const a = rand(0, TAU), d = L === 'clearing' ? 1000 : rand(950, 1250);
      stair = { x: clamp(cx + Math.cos(a) * d, 300, W - 300), y: clamp(cy + Math.sin(a) * d, 300, H - 300) };
    }
    this.floorStart = start; this.stairPos = stair;
    // cluster centres for thickets and ruined rooms
    const centers = [];
    if (L === 'grove' || L === 'ruins') for (let i = 0; i < (L === 'grove' ? 9 : 7); i++) centers.push({ x: rand(400, W - 400), y: rand(400, H - 400) });
    const ok = (x, y, r) => {
      if (dist2(x, y, start.x, start.y) < 340 * 340) return false;
      if (stair && dist2(x, y, stair.x, stair.y) < 230 * 230) return false;
      if (L === 'road' && Math.abs(y - cy) < 230) return false; // keep the road open
      if (L === 'clearing' && dist2(x, y, cx, cy) < 820 * 820) return false;
      if (L === 'arena' && dist2(x, y, cx, cy) < 900 * 900) return false;
      for (const o of this.obstacles) { const rr = (o.cr || 40) + r + 30; if (dist2(x, y, o.x, o.y) < rr * rr) return false; }
      return true;
    };
    const posFor = (kind) => {
      if (L === 'grove' && kind !== 'wall' && chance(0.8)) { const c = pick(centers); return { x: c.x + rand(-1, 1) * rand(0, 230), y: c.y + rand(-1, 1) * rand(0, 200) }; }
      if (L === 'ruins' && ['wall', 'pillar', 'statue', 'torch'].includes(kind)) {
        // walls run along the top/bottom of a ruined room, pillars stand at its sides
        const c = pick(centers), hw = 210, hh = 150;
        return kind === 'wall' ? { x: c.x + rand(-hw, hw), y: c.y + (chance(0.5) ? -hh : hh) } : { x: c.x + (chance(0.5) ? -hw : hw), y: c.y + rand(-hh, hh) };
      }
      if (L === 'road' && kind !== 'bush' && chance(0.7)) return { x: rand(M, W - M), y: cy + (chance(0.5) ? -1 : 1) * rand(250, 560) };
      return { x: rand(M, W - M), y: rand(M, H - M) };
    };
    const mult = { grove: { tree: 1.5, deadtree: 1.5, snowtree: 1.5, bush: 1.4, wall: 0.3 }, ruins: { wall: 4, pillar: 2, statue: 1.5, tree: 0.6, deadtree: 0.6, snowtree: 0.6 }, clearing: { tree: 1.2, deadtree: 1.2, snowtree: 1.2 }, road: { torch: 0.4 }, arena: { wall: 0, torch: 1.5 } }[L] || {};
    for (const [kind, count0] of Object.entries(A.props)) {
      const def = PROP_DEF[kind], count = Math.round(count0 * (mult[kind] !== undefined ? mult[kind] : 1));
      for (let i = 0; i < count; i++) {
        let placed = false;
        for (let tries = 0; tries < 20 && !placed; tries++) {
          const q = posFor(kind), x = clamp(q.x, M, W - M), y = clamp(q.y, M, H - M);
          const cr = def.wall ? 70 : def.r || 20;
          if (!ok(x, y, cr)) continue;
          this.addProp(kind, x, y);
          placed = true;
        }
      }
    }
    // the road: a dirt track lined with torches from your arrival to the stairway
    if (L === 'road' && PROP_DEF.torch && WorldArt.props.torch) {
      for (let x = 620; x < W - 600; x += 380) for (const sgn of [-1, 1]) if (ok(x, cy + sgn * 215, 7) || true) this.addProp('torch', x, cy + sgn * 205);
    }
    for (const o of this.obstacles) {
      if (o.decor) continue;
      if (o.circles) for (const c of o.circles) this.sgrid.insert(c);
      else this.sgrid.insert(o);
    }
    // ground decals
    const dirt = WorldArt.dirtPatch(A.dirt);
    for (let i = 0; i < 55; i++) this.decals.push({ x: rand(0, W), y: rand(0, H), img: dirt, s: rand(0.8, 2.2), rot: rand(0, TAU) });
    if (L === 'road') for (let x = 300; x < W - 260; x += 60) this.decals.push({ x: x + rand(-15, 15), y: cy + Math.sin(x / 260) * 30 + rand(-20, 20), img: dirt, s: rand(1.8, 2.6), rot: rand(0, TAU) });
    if (stair && L !== 'road') for (let i = 0; i < 14; i++) { const a = rand(0, TAU), d = rand(0, 170); this.decals.push({ x: stair.x + Math.cos(a) * d, y: stair.y + Math.sin(a) * d * 0.6, img: dirt, s: rand(1.2, 2), rot: rand(0, TAU) }); }
    if (!A.noDecor) for (let i = 0; i < 90; i++) this.decals.push({ x: rand(0, W), y: rand(0, H), img: WorldArt.props.mush[0], s: rand(0.8, 1.3), rot: 0 });
    if (A.lava) { const lava = WorldArt.dirtPatch('#ff5010'); for (let i = 0; i < 40; i++) { const x = rand(0, W), y = rand(0, H); if (L === 'road' && Math.abs(y - cy) < 200) continue; this.decals.push({ x, y, img: lava, s: rand(0.6, 1.6), rot: rand(0, TAU), glow: true }); } }
    this.decals.sort((a, b) => a.y - b.y);
    this._oq = [];
  },
  addProp(kind, x, y) {
    const def = PROP_DEF[kind], imgs = WorldArt.props[kind]; if (!def || !imgs) return;
    const cr = def.wall ? 70 : def.r || 20;
    const o = { isObstacle: true, kind, x, y, img: imgs[Math.floor(Math.random() * imgs.length)], flip: Math.random() < 0.5, r: def.r, cr, oy: def.oy, decor: def.decor };
    if (def.wall) o.circles = [-56, -28, 0, 28, 56].map((dx) => ({ x: x + dx, y: y + 2, r: 15, parent: o }));
    this.obstacles.push(o);
  },
  // push a circle entity out of obstacles and keep inside arena
  collideWorld(e) {
    const m = 42;
    if (e.x < m) e.x = m; else if (e.x > this.W - m) e.x = this.W - m;
    if (e.y < m) e.y = m; else if (e.y > this.H - m) e.y = this.H - m;
    if (e.flying) return;
    const list = this.sgrid.query(e.x, e.y, e.r + 40, this._oq);
    for (const o of list) {
      const rr = o.r + e.r, dx = e.x - o.x, dy = e.y - o.y, d2 = dx * dx + dy * dy;
      if (d2 < rr * rr && d2 > 0.0001) { const d = Math.sqrt(d2), push = (rr - d); e.x += dx / d * push; e.y += dy / d * push; }
    }
  },
  pointBlocked(x, y, r) {
    const list = this.sgrid.query(x, y, r + 40, this._oq);
    for (const o of list) { const rr = o.r + r; if (dist2(x, y, o.x, o.y) < rr * rr) return true; }
    return false;
  },
  drawWorld(ctx) {
    const v = this._view;
    ctx.fillStyle = this.groundPattern;
    const x0 = Math.max(0, v.x0), y0 = Math.max(0, v.y0), x1 = Math.min(this.W, v.x1), y1 = Math.min(this.H, v.y1);
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    // outside arena: dark void with fog
    ctx.fillStyle = '#0c1014';
    if (v.x0 < 0) ctx.fillRect(v.x0, v.y0, -v.x0, v.y1 - v.y0);
    if (v.x1 > this.W) ctx.fillRect(this.W, v.y0, v.x1 - this.W, v.y1 - v.y0);
    if (v.y0 < 0) ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, -v.y0);
    if (v.y1 > this.H) ctx.fillRect(v.x0, this.H, v.x1 - v.x0, v.y1 - this.H);
    for (const d of this.decals) {
      if (d.x < v.x0 - 150 || d.x > v.x1 + 150 || d.y < v.y0 - 100 || d.y > v.y1 + 100) continue;
      Art.drawImg(ctx, d.img, d.x, d.y, d.rot, d.s);
    }
    // collect visible obstacles for y-sorted drawing
    const vis = this._visibleObstacles; vis.length = 0;
    for (const o of this.obstacles) if (o.x > v.x0 - 120 && o.x < v.x1 + 120 && o.y > v.y0 - 40 && o.y < v.y1 + 160) vis.push(o);
    // border walls (bottom layer: left/right & top)
    this.drawBorder(ctx, v, false);
  },
  drawBorder(ctx, v, front) {
    const wall = WorldArt.props.wall[0], step = 128;
    const drawRow = (y) => { if (y < v.y0 - 80 || y > v.y1 + 80) return; for (let x = Math.floor(Math.max(0, v.x0) / step) * step + 64; x < Math.min(this.W, v.x1 + step); x += step) Art.drawImg(ctx, wall, x, y - 22, 0, 1); };
    const drawCol = (x) => { if (x < v.x0 - 80 || x > v.x1 + 80) return; for (let y = Math.floor(Math.max(0, v.y0) / 90) * 90; y < Math.min(this.H, v.y1 + 90); y += 90) Art.drawImg(ctx, WorldArt.props.pillar[1], x, y - 42, 0, 1); };
    if (!front) { drawRow(14); drawCol(14); drawCol(this.W - 14); }
    else drawRow(this.H - 6);
  },
  drawObstacle(ctx, o) {
    const img = o.img;
    if (o.flip) { ctx.save(); ctx.translate(o.x, o.y - o.oy); ctx.scale(-1, 1); ctx.drawImage(img, -img.lw / 2, -img.lh / 2, img.lw, img.lh); ctx.restore(); }
    else Art.drawImg(ctx, img, o.x, o.y - o.oy);
    if (o.kind === 'torch') {
      const f = WorldArt.props.flame[Math.floor(this.time * 10 + o.x) % 4];
      ctx.globalCompositeOperation = 'lighter';
      Art.drawImg(ctx, FxArt.glow('#ff9030', 30), o.x, o.y - 50, 0, 1, 0.6 + Math.sin(this.time * 9 + o.x) * 0.1);
      ctx.globalCompositeOperation = 'source-over';
      Art.drawImg(ctx, f, o.x, o.y - 52);
    } else if (o.kind === 'crystal') {
      ctx.globalCompositeOperation = 'lighter';
      Art.drawImg(ctx, FxArt.glow('#8090ff', 40), o.x, o.y - 40, 0, 1, 0.35 + Math.sin(this.time * 2 + o.y) * 0.15);
      ctx.globalCompositeOperation = 'source-over';
      if (Math.random() < 0.04) this.fx.p(o.x + rand(-12, 12), o.y - rand(20, 60), 0, -20, 1.2, 2, '#a0b0ff', { drag: 0.5 });
    }
  },
  drawWorldTop(ctx) { this.drawBorder(ctx, this._view, true); },
});
