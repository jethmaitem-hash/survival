'use strict';
// =====================================================================
// WORLD — arena generation, environmental collisions, environment draw.
// =====================================================================
const PROP_DEF = {
  tree: { r: 17, oy: 44, scale: 1 }, deadtree: { r: 14, oy: 44, scale: 1 }, snowtree: { r: 16, oy: 46, scale: 1 }, rock: { r: 18, oy: 6, scale: 1 }, statue: { r: 22, oy: 44, scale: 1 }, pillar: { r: 15, oy: 42, scale: 1 },
  wall: { r: 14, oy: 22, scale: 1, wall: true }, crystal: { r: 15, oy: 34, scale: 1 }, torch: { r: 7, oy: 28, scale: 1 }, bush: { r: 0, oy: 4, scale: 1, decor: true },
};
Object.assign(Game.prototype, {
  buildWorld() {
    const A = ARENAS[this.arenaId];
    const ctx = document.createElement('canvas').getContext('2d');
    this.groundPattern = ctx.createPattern(Art.img['ground_' + this.arenaId] || (Art.img['ground_' + this.arenaId] = WorldArt.ground(this.arenaId)), 'repeat');
    this.obstacles = []; this.decals = []; this._visibleObstacles = [];
    this.sgrid = new Grid(this.W, this.H, 160);
    const cx = this.W / 2, cy = this.H / 2, M = 140;
    const ok = (x, y, r) => {
      if (dist2(x, y, cx, cy) < 340 * 340) return false;
      for (const o of this.obstacles) { const rr = (o.cr || 40) + r + 30; if (dist2(x, y, o.x, o.y) < rr * rr) return false; }
      return true;
    };
    for (const [kind, count] of Object.entries(A.props)) {
      const def = PROP_DEF[kind];
      for (let i = 0; i < count; i++) {
        let placed = false;
        for (let tries = 0; tries < 20 && !placed; tries++) {
          const x = rand(M, this.W - M), y = rand(M, this.H - M);
          const cr = def.wall ? 70 : def.r || 20;
          if (!ok(x, y, cr)) continue;
          const imgs = WorldArt.props[kind];
          const o = { isObstacle: true, kind, x, y, img: imgs[Math.floor(Math.random() * imgs.length)], flip: Math.random() < 0.5, r: def.r, cr, oy: def.oy, decor: def.decor };
          if (def.wall) o.circles = [-56, -28, 0, 28, 56].map((dx) => ({ x: x + dx, y: y + 2, r: 15, parent: o }));
          this.obstacles.push(o); placed = true;
        }
      }
    }
    for (const o of this.obstacles) {
      if (o.decor) continue;
      if (o.circles) for (const c of o.circles) this.sgrid.insert(c);
      else this.sgrid.insert(o);
    }
    // ground decals
    const dirt = WorldArt.dirtPatch(A.dirt);
    for (let i = 0; i < 55; i++) this.decals.push({ x: rand(0, this.W), y: rand(0, this.H), img: dirt, s: rand(0.8, 2.2), rot: rand(0, TAU) });
    if (!A.noDecor) for (let i = 0; i < 90; i++) this.decals.push({ x: rand(0, this.W), y: rand(0, this.H), img: WorldArt.props.mush[0], s: rand(0.8, 1.3), rot: 0 });
    if (A.lava) { const lava = WorldArt.dirtPatch('#ff5010'); for (let i = 0; i < 40; i++) this.decals.push({ x: rand(0, this.W), y: rand(0, this.H), img: lava, s: rand(0.6, 1.6), rot: rand(0, TAU), glow: true }); }
    this.decals.sort((a, b) => a.y - b.y);
    this._oq = [];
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
