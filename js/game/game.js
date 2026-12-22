'use strict';
// =====================================================================
// GAME — owns a single run: world, entities, loop, rendering.
// Behaviour is split across modules that extend Game.prototype:
// world.js, player.js, combat.js, weaponRuntime.js, abilityRuntime.js,
// enemyAI.js, bossAI.js, waves.js, effects.js
// =====================================================================
const WORLD_SIZE = 3200;
class Game {
  constructor(opts) {
    this.mode = opts.mode || 'endless';
    this.classId = opts.classId;
    this.attackOpt = opts.attackOpt || 0;
    this.arenaId = opts.arena || 'grassland';
    this.W = WORLD_SIZE; this.H = WORLD_SIZE;
    this.time = 0; this.kills = 0; this.score = 0; this.coins = 0; this.bossKills = 0; this.maxCombo = 0;
    this.killsBy = {}; this.weaponKills = {}; this.mats = { shard: 0, core: 0, scale: 0, essence: 0 };
    this.itemsFound = []; this.itemsPending = []; this.notifications = []; this.banners = [];
    this.enemies = []; this.corpses = []; this.projectiles = []; this.eprojectiles = []; this.pickups = []; this.allies = [];
    this.zones = []; this.telegraphs = []; this.timers = []; this.beams = []; this.slashes = []; this.arcs = [];
    this.grid = new Grid(this.W, this.H, 80);
    this.tmp = []; this.tmp2 = [];
    this.paused = false; this.over = false; this.victory = false;
    this.levelUpQueue = 0; this.chestQueue = [];
    this.shake = 0; this.flash = 0; this.flashColor = '#fff'; this.slowmo = 0; this.hitstop = 0;
    this.darkness = 0;
    const st = Save.data.settings;
    this.settings = st;
    this.quality = Game.resolveQuality(st.quality);
    this.maxEnemies = st.maxEnemies || (this.quality === 'low' ? 140 : this.quality === 'med' ? 220 : 320);
    this.fx = new Effects(this);
    this.initJourney(opts);
    this.buildWorld();
    this.initAscension();
    this.initPlayer();
    this.initWaves();
    this.initThreat();
    if (this.journey) this.startJourney();
    this.cam = { x: this.player.x, y: this.player.y, zoom: 1 };
    this.vw = window.innerWidth || 800; this.vh = window.innerHeight || 600;
    this._view = this.viewRect();
    this.lightCanvas = document.createElement('canvas');
  }
  static resolveQuality(q) {
    if (q && q !== 'auto') return q;
    const mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && window.innerWidth < 1100);
    return mobile ? 'med' : 'high';
  }
  // ---------------------------------------------------------------
  update(dtRaw) {
    if (this.paused || this.over) return;
    let dt = Math.min(dtRaw, 1 / 30);
    if (this.hitstop > 0) { this.hitstop -= dtRaw; dt *= 0.15; }
    if (this.slowmo > 0) { this.slowmo -= dtRaw; dt *= 0.35; }
    this.time += dt;
    this.updatePlayer(dt);
    this.updateThreat(dt);
    this.updateWaves(dt);
    // timers
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; t.t -= dt; if (t.t <= 0) { this.timers.splice(i, 1); try { t.fn(); } catch (e) { console.error(e); } } }
    this.rebuildGrid();
    this.updateEnemies(dt);
    this.updateAllies(dt);
    this.updateWeapons(dt);
    this.updateProjectiles(dt);
    this.updateEnemyProjectiles(dt);
    this.updateZones(dt);
    this.updateTelegraphs(dt);
    this.updatePickups(dt);
    this.fx.update(dt);
    if (this.bossCard) { this.bossCard.t -= dtRaw; if (this.bossCard.t <= 0) this.bossCard = null; }
    this.updateVisuals(dt);
    this.updateCamera(dt);
    this.score = Math.floor(this.kills * 10 + (this.wave - 1) * 500 + this.bossKills * 5000 + this.time * 2);
    if (this.canAscend()) UI.showAscension(this);
    else if (this.levelUpQueue > 0 && !this.over) { this.levelUpQueue--; UI.showLevelUp(this, 'level'); }
    else if (this.chestQueue.length && !this.over) UI.showLevelUp(this, this.chestQueue.shift());
  }
  after(t, fn) { this.timers.push({ t, fn }); }
  rebuildGrid() { this.grid.clear(); for (const e of this.enemies) if (!e.dead) this.grid.insert(e); }
  enemiesNear(x, y, r, out) {
    this.grid.query(x, y, r + 60, out || this.tmp);
    const res = out || this.tmp; let j = 0;
    for (let i = 0; i < res.length; i++) { const e = res[i]; if (!e.dead && dist2(x, y, e.x, e.y) <= (r + e.r) * (r + e.r)) res[j++] = e; }
    res.length = j; return res;
  }
  // auto-targeting: the guardian takes priority unless something is right on top of you
  focusTarget(range) {
    const p = this.player, b = this.boss;
    // a warded boss is immune: aim at its ward crystals instead
    if (b && b.warded && b.wardCrystals && b.wardCrystals.length) {
      const c = this.nearestEnemy(p.x, p.y, range, (e) => e.wardOf === b);
      return c || this.nearestEnemy(p.x, p.y, range, (e) => e !== b);
    }
    const near = this.nearestEnemy(p.x, p.y, range);
    if (b && !b.dead && !b.untargetable && !b.warded && dist2(b.x, b.y, p.x, p.y) < range * range && (!near || near === b || dist2(near.x, near.y, p.x, p.y) > 130 * 130)) return b;
    return near;
  }
  nearestEnemy(x, y, maxR = 9999, filter) {
    let best = null, bd = maxR * maxR;
    const list = maxR < 700 ? this.grid.query(x, y, maxR, this.tmp2) : this.enemies;
    for (const e of list) { if (e.dead || e.untargetable) continue; if (filter && !filter(e)) continue; const d = dist2(x, y, e.x, e.y); if (d < bd) { bd = d; best = e; } }
    return best;
  }
  notify(text, color = '#fff', icon) { this.notifications.push({ text, color, icon, t: 3.2 }); if (this.notifications.length > 5) this.notifications.shift(); }
  banner(title, sub, color = '#ffd84a', dur = 3) { this.banners.push({ title, sub, color, t: dur, dur }); }
  addShake(v) { if (this.settings.shake) this.shake = Math.min(18, this.shake + v); }
  screenFlash(color, a = 0.5) { this.flash = a; this.flashColor = color; }
  updateCamera(dt) {
    const p = this.player, lead = 50;
    const tx = p.x + Math.cos(p.aim) * lead * (p.moving ? 0.6 : 0.3), ty = p.y + Math.sin(p.aim) * lead * (p.moving ? 0.6 : 0.3);
    if (!Number.isFinite(p.aim)) p.aim = 0;
    const k = 1 - Math.exp(-dt * 7);
    this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k;
    this.shake = Math.max(0, this.shake - dt * 30);
    this.flash = Math.max(0, this.flash - dt * 1.8);
  }
  // world <-> screen helpers (computed per render)
  screenToWorld(sx, sy) { return { x: (sx - this.vw / 2) / this.cam.zoom + this.cam.x, y: (sy - this.vh / 2) / this.cam.zoom + this.cam.y }; }
  viewRect(margin = 0) {
    const hw = this.vw / 2 / this.cam.zoom + margin, hh = this.vh / 2 / this.cam.zoom + margin;
    return { x0: this.cam.x - hw, y0: this.cam.y - hh, x1: this.cam.x + hw, y1: this.cam.y + hh };
  }
  inView(x, y, m = 80) { const v = this._view; return x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m; }

  // ---------------------------------------------------------------
  render(ctx, W, H, dpr) {
    this.vw = W; this.vh = H;
    const minDim = Math.min(W, H);
    this.cam.zoom = clamp(minDim / 470, 0.78, 1.45);
    const z = this.cam.zoom;
    this._view = this.viewRect();
    let sx = 0, sy = 0;
    if (this.shake > 0) { sx = (Math.random() - 0.5) * this.shake; sy = (Math.random() - 0.5) * this.shake; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#10141a'; ctx.fillRect(0, 0, W, H);
    ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - this.cam.x * z + sx), dpr * (H / 2 - this.cam.y * z + sy));
    this.drawWorld(ctx);
    this.drawZonesAndTelegraphs(ctx);
    this.drawObjectivesWorld(ctx);
    this.drawGate(ctx);
    this.drawPickups(ctx);
    this.drawCorpses(ctx);
    this.drawActors(ctx);
    this.drawProjectiles(ctx);
    this.drawVisuals(ctx);
    this.fx.draw(ctx);
    this.drawWorldTop(ctx);
    this.drawAimGuide(ctx);
    // lighting overlay (screen space)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.quality !== 'low') this.drawLighting(ctx, W, H);
    // damage numbers in world space on top
    ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - this.cam.x * z + sx), dpr * (H / 2 - this.cam.y * z + sy));
    this.fx.drawTexts(ctx);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // vignette + flash
    if (!this._vig || this._vigW !== W || this._vigH !== H) {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
      const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.55)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      this._vig = c; this._vigW = W; this._vigH = H;
    }
    ctx.drawImage(this._vig, 0, 0, W, H);
    const p = this.player;
    if (p.hp < p.stats.maxHp * 0.3 && !p.dead) { ctx.fillStyle = `rgba(200,0,20,${0.12 + 0.08 * Math.sin(this.time * 6)})`; ctx.fillRect(0, 0, W, H); }
    if (this.flash > 0) { ctx.fillStyle = rgba(this.flashColor, Math.min(0.8, this.flash)); ctx.fillRect(0, 0, W, H); }
    this.drawFade(ctx, W, H);
    this.drawBossCard(ctx, W, H);
    HUD.draw(ctx, this, W, H);
  }
  drawLighting(ctx, W, H) {
    const dark = clamp(this.ambientDark() + this.darkness, 0, 0.85);
    if (dark < 0.04) return;
    const sc = 0.5, lw = Math.ceil(W * sc), lh = Math.ceil(H * sc), lc = this.lightCanvas;
    if (lc.width !== lw || lc.height !== lh) { lc.width = lw; lc.height = lh; }
    const g = lc.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, lw, lh);
    g.fillStyle = `rgba(8,10,30,${dark})`; g.fillRect(0, 0, lw, lh);
    g.globalCompositeOperation = 'destination-out';
    const z = this.cam.zoom * sc, img = WorldArt.props.light;
    const L = (x, y, r, a = 1) => {
      const px = (x - this.cam.x) * z + lw / 2, py = (y - this.cam.y) * z + lh / 2, rr = r * z;
      if (px < -rr || py < -rr || px > lw + rr || py > lh + rr) return;
      g.globalAlpha = a; g.drawImage(img, px - rr, py - rr, rr * 2, rr * 2);
    };
    const p = this.player;
    L(p.x, p.y - 10, 260, 1); L(p.x, p.y - 10, 160, 1);
    for (const o of this.obstacles) if (o.kind === 'torch' || o.kind === 'crystal') L(o.x, o.y - 30, o.kind === 'torch' ? 190 + Math.sin(this.time * 9 + o.x) * 10 : 160, 0.9);
    let n = 0;
    for (const pr of this.projectiles) { if (pr.light && n++ < 60) L(pr.x, pr.y, pr.light, 0.7); }
    for (const pr of this.eprojectiles) { if (n++ < 100) L(pr.x, pr.y, 70, 0.6); }
    for (const zn of this.zones) L(zn.x, zn.y, zn.r * 1.2, 0.5);
    for (const e of this.enemies) if (e.boss || (e.mods && e.mods.length)) L(e.x, e.y, e.boss ? 220 : 90, 0.6);
    this.fx.lights((x, y, r, a) => L(x, y, r, a));
    g.globalAlpha = 1;
    ctx.drawImage(lc, 0, 0, W, H);
  }
  ambientDark() {
    // day/night cycle by wave: every 8 waves a night falls; boss fights are dark
    // tower: each section runs from dawn (its first floor) to night (its guardian)
    let d;
    if (this.journey && this.plan) d = 0.08 + this.plan.dark;
    else { const phase = ((this.wave - 1) + this.waveT / Math.max(1, this.waveDur)) / 8 * TAU; d = 0.12 + 0.3 * (0.5 - 0.5 * Math.cos(phase)); }
    if (this.arenaId === 'forest') d += 0.1;
    d += (ARENAS[this.arenaId] && ARENAS[this.arenaId].dark0) || 0;
    if (this.boss) d += 0.15;
    return d;
  }
  // ---------------------------------------------------------------
  drawActors(ctx) {
    const list = this._actors || (this._actors = []);
    list.length = 0;
    for (const e of this.enemies) if (!e.dead && this.inView(e.x, e.y, 120)) list.push(e);
    for (const a of this.allies) if (this.inView(a.x, a.y, 80)) list.push(a);
    for (const o of this._visibleObstacles) list.push(o);
    list.push(this.player);
    list.sort((a, b) => (a.y + (a.sortOff || 0)) - (b.y + (b.sortOff || 0)));
    for (const a of list) {
      if (a.isObstacle) this.drawObstacle(ctx, a);
      else if (a === this.player) this.drawPlayer(ctx);
      else if (a.isAlly) this.drawAlly(ctx, a);
      else this.drawEnemy(ctx, a);
    }
  }
  // player ends the run
  endRun(victory = false) {
    if (this.over) return;
    this.over = true; this.victory = victory;
    AudioSys.play(victory ? 'chest' : 'gameover');
    setTimeout(() => App.onRunEnd(this), victory ? 600 : 1400);
  }
}
