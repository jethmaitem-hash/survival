'use strict';
// =====================================================================
// ONLINE (build 17): login, global leaderboard and cloud save.
// The game talks only to this object. With FIREBASE_CONFIG filled in it loads
// js/online-firebase.js; without it (or when Firebase can't be reached) every
// online feature stays hidden and the game plays offline as before.
// states: off (not set up / unreachable) · loading · out (signed out) · in (signed in)
// =====================================================================
const Online = {
  state: 'off', reason: '', user: null, api: null, best: null,
  synced: false, pushing: false, lastSync: 0, pendingCloud: null, _t: 0,
  init() {
    const cfg = typeof FIREBASE_CONFIG !== 'undefined' ? FIREBASE_CONFIG : null;
    if (!cfg || !cfg.apiKey) { this.state = 'off'; this.reason = 'setup'; return; }
    this.state = 'loading';
    const to = setTimeout(() => { if (this.state === 'loading') this.fail('unreachable'); }, 15000);
    import('./online-firebase.js?v=20').then((m) => m.start(cfg, this)).catch((e) => { console.warn('Online features unavailable', e); clearTimeout(to); this.fail('unreachable'); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && this._t) { clearTimeout(this._t); this._t = 0; this.push(); } });
  },
  fail(reason) { this.state = 'off'; this.reason = reason; this.refresh(); },
  attach(api) { this.api = api; if (this.state === 'loading') this.state = 'out'; this.refresh(); },
  // an error from a sign-in that came back through a redirect (shown once the menu is up)
  authError(e) { console.warn('Sign-in error', e); setTimeout(() => this.signInFailed(e), 500); },
  // apps' built-in browsers (Messenger, Facebook, Instagram, TikTok, LINE, Android WebView…) block the
  // Google window, and Google refuses sign-in inside them: send the player to their real browser instead
  inAppBrowser() {
    const ua = navigator.userAgent || '';
    return /FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\/|musical_ly|Bytedance|TikTok|Snapchat|Twitter|MicroMessenger|; wv\)/i.test(ua);
  },
  signInFailed(e) {
    const code = String((e && e.code) || 'error').replace('auth/', '');
    if (code === 'popup-closed-by-user' || code === 'cancelled-popup-request') return;
    const why = { 'unauthorized-domain': 'this address (' + location.hostname + ') is not allowed in Firebase. Open https://jethmaitem-hash.github.io/survival/ directly', 'operation-not-allowed': 'Google sign-in is not turned on in Firebase', 'network-request-failed': 'no connection', 'web-storage-unsupported': 'this browser blocks sign-in storage', 'popup-blocked': 'the browser blocked the sign-in window' }[code];
    if (typeof UI !== 'undefined' && UI.showSignInHelp && (code === 'popup-blocked' || code === 'web-storage-unsupported' || this.inAppBrowser())) return UI.showSignInHelp(why || code);
    UI.toast('Sign-in failed: ' + (why || code), '#ff6060');
  },
  authChanged(u) {
    this.user = u; this.synced = false; this.best = null;
    if (!u) { this.state = this.api ? 'out' : 'off'; this.refresh(); return; }
    this.state = 'in'; this.refresh(); this.afterLogin();
  },
  async afterLogin() {
    const uid = this.user.uid;
    try { this.best = await this.api.getScore(uid); } catch (e) { console.warn(e); }
    await this.sync();
    this.submit();
  },
  // re-render whichever menu is on screen (never during a run or over an open window)
  refresh() {
    if (typeof UI === 'undefined' || !UI.root) return;
    if (UI.root.querySelector('.modal.account-modal')) return UI.showAccount();
    if (UI.root.querySelector('.modal')) return;
    if (UI.cur === 'menu') UI.showMenu(); else if (UI.cur === 'title') UI.showTitle();
  },
  label() { return this.user ? (this.user.guest ? 'Guest' : (this.user.name || 'Player')) : ''; },
  // ---------------- account ----------------
  async signIn() {
    if (!this.api) { UI.toast(this.state === 'loading' ? 'Still connecting… try again in a moment' : 'Online features are unavailable right now', '#ffb060'); return; }
    if (this.inAppBrowser()) { UI.showSignInHelp(); return; }
    UI.toast('Opening Google sign-in…', '#60d0ff');
    try { const r = await this.api.google(); if (r === 'linked') { this.user = this.api.current(); UI.toast('Google account linked: your guest progress is kept', '#60ff90'); this.refresh(); } }
    catch (e) { this.signInFailed(e); }
  },
  async guest() { if (!this.api) return; try { await this.api.guest(); } catch (e) { UI.toast('Guest sign-in failed: ' + ((e && e.code) || 'error').replace('auth/', ''), '#ff6060'); } },
  async signOut() { if (!this.api) return; if (this._t) { clearTimeout(this._t); this._t = 0; await this.push(); } try { await this.api.signOut(); } catch (e) { /* already out */ } },
  // ---------------- leaderboard ----------------
  entry() {
    const d = Save.data; if (!d.hero) return null;
    const b = this.best || {}, floor = Math.max(0, Math.min(TOWER_FLOORS, ((d.tower || {}).best) | 0)), cp = Math.max(0, Math.min(1e8, Math.floor(Prog.power(d.currentClass)) || 0));
    if (this.best && b.floor >= floor && b.cp >= cp) return null; // nothing better to report
    return {
      name: (String(d.hero.name || '').trim().slice(0, 14)) || 'Hero', cls: String(d.currentClass).slice(0, 24), tier: CLASSES[d.currentClass].tier,
      floor: Math.max(floor, b.floor | 0), cp: Math.max(cp, b.cp | 0), level: Math.max(1, Math.min(1000, d.level | 0)), guest: !!this.user.guest,
    };
  },
  async submit() {
    if (this.state !== 'in' || !this.api) return;
    const e = this.entry(); if (!e) return;
    try { await this.api.setScore(this.user.uid, e); this.best = e; } catch (err) { console.warn('Score not sent', err); }
  },
  async top(field) { return this.api ? this.api.top(field, 50) : []; },
  async rankOf(field, value) { return this.api ? 1 + await this.api.above(field, value) : null; },
  // ---------------- cloud save ----------------
  summary() {
    const hs = Save.heroes();
    return { heroes: hs.length, names: hs.slice(0, 3).map((h) => String(h.name).slice(0, 14)), best: Math.max(0, ...hs.map((h) => ((h.rec.tower || {}).best) | 0)) };
  },
  // called by Save.save(): send the save a little later, so a burst of changes is one write
  dirty() { if (this.state !== 'in' || !this.synced) return; clearTimeout(this._t); this._t = setTimeout(() => { this._t = 0; this.push(); }, 15000); },
  async pushNow() { if (this._t) { clearTimeout(this._t); this._t = 0; } await this.push(); },
  async push() {
    if (this.state !== 'in' || !this.synced || this.pushing || !this.api) return;
    // versions are compared by equality and a local change counter, never by clock time across devices
    const d = Save.data, uid = this.user.uid, rev = d.rev || 0, at = Date.now();
    if (d.cloudUid === uid && d.syncedRev === rev && d.cloudSyncAt) return; // cloud already has this version
    const json = JSON.stringify(d);
    if (json.length >= 900000) { UI.toast('Save is too large for cloud save', '#ff6060'); return; }
    this.pushing = true;
    try {
      await this.api.setSave(uid, { data: json, savedAt: at, summary: this.summary() });
      d.cloudSyncAt = at; d.cloudUid = uid; d.syncedRev = rev; Save.save({ keepStamp: true }); this.lastSync = Date.now();
    } catch (e) { console.warn('Cloud save failed', e); } finally { this.pushing = false; }
  },
  // on sign-in: decide between this device's save and the cloud's
  async sync() {
    const uid = this.user.uid; let cloud = null;
    try { cloud = await this.api.getSave(uid); } catch (e) { console.warn('Cloud save unreachable', e); return; }
    if (!this.user || this.user.uid !== uid) return;
    const d = Save.data, localHas = Save.heroes().length > 0, sameAcct = d.cloudUid === uid;
    const localChanged = !sameAcct || (d.rev || 0) !== (d.syncedRev || 0);
    if (!cloud || typeof cloud.data !== 'string') { this.synced = true; if (localHas) this.push(); return; }
    const cloudChanged = !sameAcct || cloud.savedAt !== d.cloudSyncAt;
    if (!cloudChanged) { this.synced = true; if (localChanged) this.push(); return; }
    if (!localHas || !localChanged) return this.useCloud(cloud);
    UI.showSyncChoice(cloud, this.summary()); // both changed: the player chooses
  },
  useCloud(cloud) {
    if (typeof App !== 'undefined' && App.game && !App.game.over) { this.pendingCloud = cloud; return; } // never swap saves mid-run
    let parsed = null; try { parsed = JSON.parse(cloud.data); } catch (e) { parsed = null; }
    if (!parsed || typeof parsed !== 'object') { this.synced = true; UI.toast('Cloud save could not be read', '#ff6060'); return; }
    try { localStorage.setItem(SAVE_KEY, cloud.data); } catch (e) { /* storage unavailable: load in memory only */ }
    Save.load(); if (!Save.data.hero && parsed.hero) { Save.data = deepMerge(defaultSave(), parsed); Save.validate(); }
    const d = Save.data; d.cloudSyncAt = cloud.savedAt; d.cloudUid = this.user.uid; d.syncedRev = d.rev || 0; Save.save({ keepStamp: true });
    this.synced = true; this.lastSync = Date.now(); this.best = null;
    UI.closeModals(); UI.toast('☁ Cloud save loaded', '#60d0ff');
    if (UI.cur === 'menu' || UI.cur === 'title' || UI.cur === 'heroes') UI.showTitle();
    this.api.getScore(this.user.uid).then((b) => { this.best = b; this.submit(); }).catch(() => {});
  },
  keepLocal() { this.synced = true; UI.closeModals(); this.pushNow().then(() => UI.toast('☁ This device\'s save is now in the cloud', '#60d0ff')); },
  // after a run: report the score, send the save, apply a cloud save that waited for the run to end
  afterRun() {
    if (this.pendingCloud) { const c = this.pendingCloud; this.pendingCloud = null; setTimeout(() => this.useCloud(c), 2500); return; }
    this.submit(); this.pushNow();
  },
};
