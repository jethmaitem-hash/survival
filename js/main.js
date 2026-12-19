'use strict';
// =====================================================================
// APP — boot/loading, canvas sizing (mobile DPR caps), main loop with
// delta time, run lifecycle and end-of-run reward processing.
// =====================================================================
const App = {
  canvas: null, ctx: null, game: null, dpr: 1, W: 0, H: 0, fps: 60, last: 0, menuHeroCanvas: null,
  boot() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    Save.load();
    Input.init(this.canvas);
    UI.init();
    UI.applySettings();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 200));
    this.resize();
    // unlock audio on first interaction (required by mobile browsers)
    const unlock = () => { AudioSys.init(); AudioSys.setMusic(this.game ? 'battle' : 'menu'); };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.game && !this.game.over && !this.game.paused) UI.showPause(this.game); });
    window.addEventListener('beforeunload', () => Save.save());
    this.load();
  },
  // staged loading so the progress bar can update between heavy art builds
  load() {
    const bar = document.getElementById('load-bar'), txt = document.getElementById('load-text');
    const d = Save.data;
    const steps = [
      ['Painting pickups', () => PickupArt.build()],
      ['Building the arena', () => WorldArt.buildProps()],
      ...d.unlockedClasses.map((id) => [`Training ${CLASSES[id].name}`, () => heroSheet(id)]),
      ...['slime', 'slimelet', 'zombie', 'goblin', 'skeleton'].map((t) => [`Summoning ${ENEMIES[t].name}s`, () => enemySheet(t, false)]),
      ['Forging icons', () => { for (const k of ['skull', 'trophy', 'ability', 'ult', 'dash', 'gold', 'skillpt']) Icons.get(k); }],
    ];
    let i = 0;
    const next = () => {
      if (i >= steps.length) {
        bar.style.width = '100%'; txt.textContent = 'Ready';
        setTimeout(() => { const L = document.getElementById('loading'); L.classList.add('done'); setTimeout(() => L.remove(), 700); UI.showMenu(); }, 150);
        requestAnimationFrame((t) => { this.last = t; this.loop(t); });
        return;
      }
      const [label, fn] = steps[i++];
      txt.textContent = label + '…';
      try { fn(); } catch (e) { console.error('load step failed', label, e); }
      bar.style.width = (i / steps.length * 100).toFixed(0) + '%';
      setTimeout(next, 0);
    };
    next();
  },
  resize() {
    const mobile = document.body.classList.contains('touch') || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    const q = Game.resolveQuality(Save.data.settings.quality);
    const cap = q === 'low' ? 1 : q === 'med' ? (mobile ? 1.5 : 1.75) : 2;
    this.dpr = Math.min(window.devicePixelRatio || 1, cap);
    this.W = window.innerWidth; this.H = window.innerHeight;
    this.canvas.width = Math.floor(this.W * this.dpr); this.canvas.height = Math.floor(this.H * this.dpr);
    this.canvas.style.width = this.W + 'px'; this.canvas.style.height = this.H + 'px';
    const cs = getComputedStyle(document.documentElement);
    window.__safeTop = parseFloat(cs.getPropertyValue('--sat')) || 0;
    window.__safeBottom = parseFloat(cs.getPropertyValue('--sab')) || 0;
  },
  onSettings() { this.resize(); if (this.game) { this.game.quality = Game.resolveQuality(Save.data.settings.quality); const s = Save.data.settings; this.game.maxEnemies = s.maxEnemies || (this.game.quality === 'low' ? 140 : this.game.quality === 'med' ? 220 : 320); } },
  loop(t) {
    const dt = Math.min(0.1, (t - this.last) / 1000 || 0.016); this.last = t;
    this.fps += ((1 / Math.max(dt, 0.001)) - this.fps) * 0.05;
    const g = this.game;
    if (g) {
      if (Input.consume('Escape') || Input.consume('KeyP')) {
        if (UI.cur === 'pause') UI.resumeGame(); else if (!UI.cur && !g.over) UI.showPause(g);
      }
      try { g.update(dt); } catch (e) { console.error(e); }
      this.adaptQuality(g, dt);
      try { g.render(this.ctx, this.W, this.H, this.dpr); } catch (e) { console.error(e); }
    } else {
      Input.consume('Escape');
      this.drawMenuBackground(t / 1000);
    }
    Input.endFrame();
    requestAnimationFrame((tt) => this.loop(tt));
  },
  // Auto quality: step down (high -> med -> low) when FPS stays low
  adaptQuality(g, dt) {
    if (Save.data.settings.quality !== 'auto' || g.paused) { this._slowT = 0; return; }
    if (this.fps < 40) this._slowT = (this._slowT || 0) + dt; else this._slowT = Math.max(0, (this._slowT || 0) - dt * 2);
    if (this._slowT > 4 && g.quality !== 'low') {
      g.quality = g.quality === 'high' ? 'med' : 'low'; this._slowT = 0;
      const cap = g.quality === 'low' ? 1 : 1.5; this.dpr = Math.min(this.dpr, cap);
      this.canvas.width = Math.floor(this.W * this.dpr); this.canvas.height = Math.floor(this.H * this.dpr);
      g.maxEnemies = Math.min(g.maxEnemies, g.quality === 'low' ? 140 : 220);
      g.notify('Graphics lowered for smoother play', '#a0a0b0');
    }
  },
  // animated hero on the main menu + drifting embers behind the menus
  drawMenuBackground(t) {
    const c = this.ctx, W = this.W, H = this.H;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1a1030'); g.addColorStop(1, '#0a0812');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    this._embers = this._embers || Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), s: rand(1, 3), v: rand(0.02, 0.08) }));
    c.globalCompositeOperation = 'lighter';
    for (const e of this._embers) { e.y -= e.v * 0.016; if (e.y < -0.05) { e.y = 1.05; e.x = Math.random(); } c.fillStyle = `rgba(255,${140 + e.s * 30 | 0},60,${0.25 + 0.2 * Math.sin(t * 2 + e.x * 10)})`; c.beginPath(); c.arc(e.x * W + Math.sin(t + e.y * 6) * 10, e.y * H, e.s, 0, TAU); c.fill(); }
    c.globalCompositeOperation = 'source-over';
    const hc = this.menuHeroCanvas;
    if (hc && hc.isConnected) {
      const x = hc.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, hc.width, hc.height);
      const id = Save.data.currentClass, C = CLASSES[id];
      const gl = x.createRadialGradient(180, 220, 10, 180, 220, 170); gl.addColorStop(0, rgba(TIER_COLORS[C.tier], 0.45)); gl.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = gl; x.fillRect(0, 0, 360, 360);
      x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.ellipse(180, 318, 70, 16, 0, 0, TAU); x.fill();
      const cyc = t % 5, anim = cyc > 4 ? 'attack' : 'idle', at = cyc > 4 ? (cyc - 4) : t;
      heroSheet(id).draw(x, anim, at, 180, 318, 3.6);
    }
  },
  // ---------------------------------------------------------------
  startRun(opts) {
    AudioSys.init();
    UI.lastRunOpts = opts;
    this.menuHeroCanvas = null;
    try { this.game = new Game(opts); } catch (e) { console.error(e); UI.toast('Failed to start run: ' + e.message, '#ff6060'); UI.showMenu(); return; }
    document.body.classList.add('ingame'); document.body.classList.remove('menu');
    HUD.setupTouch(this.game);
    AudioSys.setMusic('battle');
    Save.data.stats.runs++; Save.save();
  },
  toMenu() {
    this.game = null;
    document.body.classList.remove('ingame');
    UI.showMenu();
  },
  checkAchievements() {
    const d = Save.data, got = [];
    for (const a of ACHIEVEMENTS) {
      if (d.achievements[a.id]) continue;
      let ok = false; try { ok = a.test(d.stats, d); } catch (e) { ok = false; }
      if (ok) { d.achievements[a.id] = Date.now(); if (a.reward.coins) d.coins += a.reward.coins; if (a.reward.sp) { d.sp += a.reward.sp; d.spEarned += a.reward.sp; } got.push(a); }
    }
    if (got.length) Save.save();
    return got;
  },
  // apply all permanent rewards from a finished run
  onRunEnd(g) {
    const d = Save.data, cid = g.classId, rec = Prog.classRec(cid), st = d.stats;
    const R = { coins: 0, accXp: 0, classXp: 0, levels: 0, ranks: 0, rank: 0, mats: { ...g.mats }, items: [], salvaged: 0, sp: 0, achievements: [], evolution: null, newBest: false };
    const spBefore = d.sp;
    // coins
    R.coins = Math.round(g.coins + (g.victory ? 1500 + g.wave * 40 : 0));
    d.coins += R.coins; st.totalCoins += R.coins;
    // experience
    R.accXp = Math.round(g.kills * 1.2 + (g.wave - 1) * 45 + g.bossKills * 350 + g.time * 0.6);
    R.classXp = Math.round(R.accXp * 0.85);
    R.levels = Prog.addAccountXp(R.accXp);
    R.ranks = Prog.addClassXp(cid, R.classXp); R.rank = rec.rank;
    // weapon mastery (class weapon + armory weapons)
    for (const [k, n] of Object.entries(g.weaponKills)) Prog.addMastery(k, n);
    // materials
    for (const m in g.mats) d.mats[m] = (d.mats[m] || 0) + g.mats[m];
    // equipment found
    for (const it of g.itemsFound) {
      if (d.equipment.inv.length < INVENTORY_MAX) { d.equipment.inv.push(it); R.items.push(it); }
      else { const v = itemSalvage(it); d.coins += v; R.salvaged += v; }
    }
    // class record
    rec.bestWave = Math.max(rec.bestWave, g.wave); rec.kills += g.kills; rec.bosses += g.bossKills; rec.runs++;
    for (const [k, n] of Object.entries(g.killsBy)) rec.killsBy[k] = (rec.killsBy[k] || 0) + n;
    // global stats
    st.totalKills += g.kills; st.totalBosses += g.bossKills; st.playTime += g.time;
    if (g.mode !== 'bossrush') st.bestWave = Math.max(st.bestWave, g.wave);
    for (const [k, n] of Object.entries(g.killsBy)) st.kills[k] = (st.kills[k] || 0) + n;
    if (g.mode === 'bossrush') st.bestBossRush = Math.max(st.bestBossRush, g.bossKills);
    if (g.mode === 'challenge' && g.victory) st.flags.challengeWin = true;
    st.bestTime = Math.max(st.bestTime, g.time);
    if (g.score > st.bestScore) { st.bestScore = g.score; R.newBest = true; }
    R.achievements = this.checkAchievements();
    R.sp = d.sp - spBefore;
    R.evolution = Prog.anyEvolutionAvailable();
    Save.save();
    AudioSys.setMusic('menu');
    UI.showGameOver(g, R);
  },
};
window.addEventListener('load', () => App.boot());
