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
    Online.init();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 200));
    this.resize();
    // unlock audio on first interaction (required by mobile browsers)
    const unlock = () => { AudioSys.init(); AudioSys.setMusic(this.game ? 'battle' : 'menu'); };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden || !this.game || this.game.over) return;
      this.bankProgress(this.game); // the page may be closed while hidden (mobile)
      if (!this.game.paused) UI.showPause(this.game);
    });
    window.addEventListener('pagehide', () => { if (this.game && !this.game.over) this.bankProgress(this.game); });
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
        setTimeout(() => { const L = document.getElementById('loading'); L.classList.add('done'); setTimeout(() => L.remove(), 700); UI.showTitle(); }, 150);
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
  onSettings() {
    const st = Save.data.settings; document.documentElement.style.setProperty('--btn', st.btnSize || 1); document.body.classList.toggle('lefty', !!st.leftHanded);
    this.resize(); if (this.game) { this.game.quality = Game.resolveQuality(Save.data.settings.quality); const s = Save.data.settings; this.game.maxEnemies = s.maxEnemies || (this.game.quality === 'low' ? 140 : this.game.quality === 'med' ? 220 : 320); } },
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
  // ---- MENU BACKDROP (build 14): the Hollow Tower at dusk ----
  // static layers (sky, moon, mountains, tower, foreground) are painted once per screen size;
  // stars, windows, the beacon, fog, fireflies and bats animate on top.
  buildMenuScene(W, H) {
    const dpr = this.dpr, cv = document.createElement('canvas'); cv.width = Math.ceil(W * dpr); cv.height = Math.ceil(H * dpr);
    const c = cv.getContext('2d'); c.scale(dpr, dpr);
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const hz = H * 0.66;
    const sky = c.createLinearGradient(0, 0, 0, hz + 40);
    sky.addColorStop(0, '#07041a'); sky.addColorStop(0.45, '#22104a'); sky.addColorStop(0.78, '#5a2458'); sky.addColorStop(1, '#c0583a');
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    // moon
    const mx = W * 0.8, my = H * 0.14, mr = Math.max(18, Math.min(W, H) * 0.065);
    let gl = c.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 5); gl.addColorStop(0, 'rgba(255,236,200,0.35)'); gl.addColorStop(1, 'rgba(255,236,200,0)');
    c.fillStyle = gl; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff2d6'; c.beginPath(); c.arc(mx, my, mr, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(200,180,150,0.35)'; for (const [dx, dy, r] of [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.16], [-0.05, 0.35, 0.12]]) { c.beginPath(); c.arc(mx + dx * mr, my + dy * mr, r * mr, 0, Math.PI * 2); c.fill(); }
    // mountain ranges
    const range = (base, amp, step, col, jag) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, H); let y = base;
      for (let x = 0; x <= W + step; x += step) { y = base - amp * (0.35 + rnd() * 0.65) * (jag && rnd() < 0.3 ? 1.4 : 1); c.lineTo(x, y); c.lineTo(x + step * 0.5, base - amp * 0.2 * rnd()); }
      c.lineTo(W, H); c.closePath(); c.fill();
    };
    range(hz, H * 0.14, Math.max(40, W / 9), '#3a1c4e', true);
    // horizon haze
    gl = c.createLinearGradient(0, hz - 60, 0, hz + 30); gl.addColorStop(0, 'rgba(255,140,90,0)'); gl.addColorStop(1, 'rgba(255,140,90,0.25)'); c.fillStyle = gl; c.fillRect(0, hz - 60, W, 90);
    range(hz + H * 0.05, H * 0.09, Math.max(30, W / 12), '#24123a', false);
    // the Hollow Tower
    const tx = W * 0.5, base = hz + H * 0.08, top = H * 0.2, bw = Math.max(46, Math.min(W * 0.11, 90)), tw = bw * 0.55;
    const twr = c.createLinearGradient(tx - bw, 0, tx + bw, 0); twr.addColorStop(0, '#0d0718'); twr.addColorStop(0.7, '#1a0f2c'); twr.addColorStop(1, '#3a2450');
    c.fillStyle = twr; c.beginPath(); c.moveTo(tx - bw / 2, base); c.lineTo(tx - tw / 2, top); c.lineTo(tx + tw / 2, top); c.lineTo(tx + bw / 2, base); c.closePath(); c.fill();
    // tiers and battlements
    this._towerWin = [];
    const tiers = 6;
    for (let i = 0; i <= tiers; i++) {
      const y = base - (base - top) * (i / tiers), w = bw - (bw - tw) * (i / tiers);
      c.fillStyle = '#0a0514'; c.fillRect(tx - w / 2 - 4, y - 5, w + 8, 6);
      for (let k = -2; k <= 2; k++) c.fillRect(tx + k * (w / 5) - 3, y - 10, 6, 6);
      if (i < tiers) for (let j = 0; j < 2; j++) if (rnd() < 0.8) this._towerWin.push({ x: tx + (rnd() - 0.5) * w * 0.6, y: y - (base - top) / tiers * (0.35 + rnd() * 0.4), ph: rnd() * 6 });
    }
    // crooked spire
    c.fillStyle = '#0d0718'; c.beginPath(); c.moveTo(tx - tw / 2 - 2, top); c.lineTo(tx - tw * 0.1, top - H * 0.09); c.lineTo(tx + tw * 0.05, top - H * 0.07); c.lineTo(tx + tw / 2 + 2, top); c.closePath(); c.fill();
    this._towerTop = { x: tx - tw * 0.05, y: top - H * 0.085 };
    // foreground: hills, pines and ruins
    c.fillStyle = '#0c0616'; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W + 20; x += 20) c.lineTo(x, hz + H * 0.12 + Math.sin(x * 0.012) * 14 + Math.sin(x * 0.031) * 6);
    c.lineTo(W, H); c.closePath(); c.fill();
    const pine = (x, y, h) => { c.beginPath(); c.moveTo(x, y - h); c.lineTo(x - h * 0.28, y); c.lineTo(x + h * 0.28, y); c.closePath(); c.fill(); };
    c.fillStyle = '#080410';
    for (let i = 0; i < 22; i++) { const x = rnd() * W; if (Math.abs(x - tx) < bw * 0.9) continue; pine(x, hz + H * 0.13 + rnd() * 10, 24 + rnd() * 40); }
    for (const sx of [0.12, 0.86]) { const x = W * sx, y = hz + H * 0.14; c.fillRect(x - 18, y - 46, 10, 46); c.fillRect(x + 8, y - 30, 10, 30); c.fillRect(x - 18, y - 50, 36, 6); }
    gl = c.createLinearGradient(0, hz + H * 0.1, 0, H); gl.addColorStop(0, 'rgba(6,3,12,0)'); gl.addColorStop(1, 'rgba(6,3,12,0.95)'); c.fillStyle = gl; c.fillRect(0, hz, W, H - hz);
    // stars (drawn animated)
    this._stars = Array.from({ length: Math.round(W * H / 5000) }, () => ({ x: rnd() * W, y: rnd() * hz * 0.85, s: 0.5 + rnd() * 1.4, ph: rnd() * 6 }));
    return cv;
  },
  drawMenuBackground(t) {
    const c = this.ctx, W = this.W, H = this.H;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const key = W + 'x' + H + '@' + this.dpr;
    if (!this._scene || this._sceneKey !== key) { this._scene = this.buildMenuScene(W, H); this._sceneKey = key; }
    c.drawImage(this._scene, 0, 0, W, H);
    // twinkling stars
    for (const s of this._stars) { const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.6 + s.ph)); c.fillStyle = `rgba(255,248,230,${a.toFixed(2)})`; c.fillRect(s.x, s.y, s.s, s.s); }
    // shooting star every ~9s
    const sc = t % 9; if (sc < 0.8) { const k = sc / 0.8, sx = W * (0.15 + 0.5 * ((Math.floor(t / 9) * 0.37) % 1)), sy = H * 0.08; c.strokeStyle = `rgba(255,240,210,${(1 - k).toFixed(2)})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(sx + k * 160, sy + k * 70); c.lineTo(sx + k * 160 - 40, sy + k * 70 - 18); c.stroke(); }
    c.globalCompositeOperation = 'lighter';
    // tower windows flicker, the beacon pulses
    for (const w of this._towerWin || []) { const a = 0.55 + 0.45 * Math.sin(t * 3 + w.ph) * Math.sin(t * 1.3 + w.ph * 2); c.fillStyle = `rgba(255,170,70,${Math.max(0.15, a).toFixed(2)})`; c.fillRect(w.x - 1.5, w.y - 3, 3, 5); }
    const T = this._towerTop; if (T) {
      const p = 0.6 + 0.4 * Math.sin(t * 2.2), r = 26 + 10 * p;
      const g = c.createRadialGradient(T.x, T.y, 1, T.x, T.y, r * 2.2); g.addColorStop(0, `rgba(200,140,255,${(0.9 * p).toFixed(2)})`); g.addColorStop(0.3, `rgba(150,80,255,${(0.35 * p).toFixed(2)})`); g.addColorStop(1, 'rgba(120,60,255,0)');
      c.fillStyle = g; c.fillRect(T.x - r * 2.2, T.y - r * 2.2, r * 4.4, r * 4.4);
      c.fillStyle = `rgba(255,240,255,${(0.7 + 0.3 * p).toFixed(2)})`; c.beginPath(); c.arc(T.x, T.y, 2.5, 0, Math.PI * 2); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    // drifting fog banks near the horizon
    const hz = H * 0.66;
    for (let i = 0; i < 4; i++) {
      const fx = ((t * (8 + i * 4) + i * W * 0.37) % (W * 1.6)) - W * 0.3, fy = hz + H * (0.04 + i * 0.035), fw = W * 0.55;
      const g = c.createRadialGradient(fx, fy, 4, fx, fy, fw / 2); g.addColorStop(0, 'rgba(190,160,220,0.10)'); g.addColorStop(1, 'rgba(190,160,220,0)');
      c.fillStyle = g; c.save(); c.translate(fx, fy); c.scale(1, 0.22); c.translate(-fx, -fy); c.fillRect(fx - fw / 2, fy - fw / 2, fw, fw); c.restore();
    }
    // bats crossing the moon now and then
    const bc = t % 14; if (bc < 6) for (let i = 0; i < 3; i++) {
      const k = bc / 6, bx = -30 + k * (W + 60) + i * 22, by = H * (0.2 + 0.03 * i) + Math.sin(t * 3 + i) * 10, f = Math.sin(t * 18 + i * 2) * 4;
      c.strokeStyle = '#0a0612'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx - 7, by - f); c.quadraticCurveTo(bx - 3, by - 2, bx, by); c.quadraticCurveTo(bx + 3, by - 2, bx + 7, by - f); c.stroke();
    }
    // fireflies and embers
    this._embers = this._embers || Array.from({ length: 50 }, () => ({ x: Math.random(), y: 0.55 + Math.random() * 0.5, s: rand(1, 2.6), v: rand(0.01, 0.04), ph: Math.random() * 6 }));
    c.globalCompositeOperation = 'lighter';
    for (const e of this._embers) { e.y -= e.v * 0.016; if (e.y < 0.35) { e.y = 1.05; e.x = Math.random(); } const x = (e.x + Math.sin(t * 0.7 + e.ph) * 0.012) * W, a = 0.3 + 0.35 * Math.sin(t * 2.4 + e.ph); c.fillStyle = `rgba(255,${200 + e.s * 20 | 0},110,${Math.max(0.05, a).toFixed(2)})`; c.beginPath(); c.arc(x, e.y * H, e.s, 0, Math.PI * 2); c.fill(); }
    c.globalCompositeOperation = 'source-over';
    // vignette
    const vg = c.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H * 0.5, Math.max(W, H) * 0.8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const hc = this.menuHeroCanvas;
    if (hc && hc.isConnected) {
      const x = hc.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, hc.width, hc.height);
      const id = Save.data.currentClass, C = CLASSES[id];
      const gl = x.createRadialGradient(180, 220, 10, 180, 220, 170); gl.addColorStop(0, rgba(TIER_COLORS[C.tier], 0.45)); gl.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = gl; x.fillRect(0, 0, 360, 360);
      // stone pedestal with a slowly turning ring of glowing runes in the tier colour
      const tc = TIER_COLORS[C.tier];
      x.fillStyle = '#1a1424'; x.beginPath(); x.ellipse(180, 326, 104, 26, 0, 0, TAU); x.fill();
      x.fillStyle = '#2c2238'; x.beginPath(); x.ellipse(180, 318, 98, 22, 0, 0, TAU); x.fill();
      x.strokeStyle = rgba(tc, 0.55 + 0.25 * Math.sin(t * 2)); x.lineWidth = 2; x.beginPath(); x.ellipse(180, 318, 84, 17, 0, 0, TAU); x.stroke();
      x.fillStyle = rgba(tc, 0.85); for (let i = 0; i < 12; i++) { const a = t * 0.5 + i * TAU / 12, rx = 180 + Math.cos(a) * 84, ry = 318 + Math.sin(a) * 17; x.fillRect(rx - 2, ry - 3, 4, 6); }
      x.fillStyle = 'rgba(0,0,0,0.45)'; x.beginPath(); x.ellipse(180, 318, 54, 11, 0, 0, TAU); x.fill();
      const lift = x.createLinearGradient(0, 200, 0, 318); lift.addColorStop(0, rgba(tc, 0)); lift.addColorStop(1, rgba(tc, 0.18)); x.fillStyle = lift; x.fillRect(110, 200, 140, 118);
      const cyc = t % 5, anim = cyc > 4 ? 'attack' : 'idle', at = cyc > 4 ? (cyc - 4) : t;
      heroSheet(id).draw(x, anim, at, 180, 318, 3.6);
    }
  },
  // ---------------------------------------------------------------
  startRun(opts) {
    AudioSys.init();
    opts = { ...opts, mode: 'endless' }; // the Hollow Tower is the game: the old side modes were retired
    UI.lastRunOpts = opts;
    this.menuHeroCanvas = null;
    try { this.game = new Game(opts); this.game.spStart = Save.data.sp; } catch (e) { console.error(e); UI.toast('Failed to start run: ' + e.message, '#ff6060'); UI.showMenu(); return; }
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
  // Permanent rewards are banked every wave (and at the end of the run), so
  // closing the page mid-run never loses more than the current wave, and the
  // character visibly levels up during play.
  // only floors climbed in this run count (starting from a checkpoint is not free XP)
  runXp(g) { return Math.round(g.kills * 1.2 + (g.wave - (g.startFloor || 1)) * 45 + g.bossKills * 350 + g.time * 0.6 + (g.trialsDone || 0) * 120); },
  bankProgress(g, final) {
    if (!g) return;
    const d = Save.data, st = d.stats;
    const B = g.bank || (g.bank = { coins: 0, xp: 0, kills: 0, bosses: 0, time: 0, mats: {}, weaponKills: {}, killsBy: {} });
    const R = g.R || (g.R = { coins: 0, accXp: 0, classXp: 0, levels: 0, ranks: 0, items: [], salvaged: 0 });
    const cid = g.creditClass || g.classId, rec = Prog.classRec(cid);
    // coins
    const dc = g.coins - B.coins; B.coins = g.coins;
    if (dc > 0) { d.coins += dc; st.totalCoins += dc; R.coins += dc; }
    // experience
    const xp = this.runXp(g), dx = xp - B.xp; B.xp = xp;
    let levels = 0, ranks = 0;
    if (dx > 0) {
      const cx = Math.round(dx * 0.85);
      levels = Prog.addAccountXp(dx); ranks = Prog.addClassXp(cid, cx);
      R.accXp += dx; R.classXp += cx; R.levels += levels; R.ranks += ranks;
    }
    // materials, weapon mastery, kills
    for (const m in g.mats) { const v = g.mats[m] - (B.mats[m] || 0); if (v > 0) d.mats[m] = (d.mats[m] || 0) + v; B.mats[m] = g.mats[m]; }
    for (const [k, n] of Object.entries(g.weaponKills)) { const v = n - (B.weaponKills[k] || 0); if (v > 0) Prog.addMastery(k, v); B.weaponKills[k] = n; }
    for (const [k, n] of Object.entries(g.killsBy)) { const v = n - (B.killsBy[k] || 0); if (v > 0) { rec.killsBy[k] = (rec.killsBy[k] || 0) + v; st.kills[k] = (st.kills[k] || 0) + v; } B.killsBy[k] = n; }
    const dk = g.kills - B.kills; B.kills = g.kills; rec.kills += dk; st.totalKills += dk;
    const db = g.bossKills - B.bosses; B.bosses = g.bossKills; rec.bosses += db; st.totalBosses += db;
    st.playTime += g.time - B.time; B.time = g.time;
    rec.bestWave = Math.max(rec.bestWave, g.wave);
    st.bestWave = Math.max(st.bestWave, g.wave);
    st.bestTime = Math.max(st.bestTime, g.time);
    // equipment found since the last bank
    for (const it of g.itemsPending.splice(0)) {
      if (d.equipment.inv.length < INVENTORY_MAX) { d.equipment.inv.push(it); R.items.push(it); }
      else { const v = itemSalvage(it); d.coins += v; R.salvaged += v; }
    }
    Save.save();
    if (!final) {
      if (levels) { g.banner(`CHARACTER LEVEL ${d.level}!`, `+${levels} skill point${levels > 1 ? 's' : ''} · you grow stronger`, '#60e0ff', 2.6); g.recomputeStats(); AudioSys.play('evolve'); }
      if (ranks) g.notify(`${CLASSES[cid].name} rank ${rec.rank}!`, '#ffd84a', 'trophy');
      if (!levels && dx > 0) g.notify(`Progress saved · +${fmt(dx)} character XP`, '#80c8ff');
    }
  },
  // finish a run: bank the remainder and show the results
  onRunEnd(g) {
    const d = Save.data, st = d.stats;
    const spBefore = g.spStart !== undefined ? g.spStart : d.sp;
    if (g.victory) g.coins += 1500 + g.wave * 40;
    this.bankProgress(g, true);
    const cid = g.creditClass || g.classId, rec = Prog.classRec(cid);
    const R = Object.assign({ rank: rec.rank, mats: { ...g.mats }, sp: 0, achievements: [], evolution: null, newBest: false, creditClass: cid }, g.R);
    rec.runs++;
    if (g.score > st.bestScore) { st.bestScore = g.score; R.newBest = true; }
    R.achievements = this.checkAchievements();
    R.sp = d.sp - spBefore;
    R.ascUnlocked = g.ascUnlocked.slice(); R.ascFailed = g.ascTrial ? g.ascTrial.cls : null; R.ascPath = g.ascPath.slice();
    R.trials = g.trialsDone || 0;
    R.evolution = Prog.anyEvolutionAvailable();
    R.quests = Daily.record(g);
    Save.save();
    AudioSys.setMusic('menu');
    UI.showGameOver(g, R);
    Online.afterRun();
    R.quests.forEach((Q, i) => setTimeout(() => UI.toast(`📜 Quest complete: ${Q.name}! Claim it in the lobby`, '#ffd84a'), 700 + i * 900));
  },
};
window.addEventListener('load', () => App.boot());
