'use strict';
// =====================================================================
// SAVE SYSTEM — versioned LocalStorage with migrations, validation,
// backup slot and safe merging (new fields never wipe old progress).
// =====================================================================
const SAVE_KEY = 'laststand_save';
const SAVE_BACKUP_KEY = 'laststand_save_backup';
const SAVE_VERSION = 5;
// Keys shared by every hero on this device; everything else belongs to the active hero.
const ACCOUNT_KEYS = ['version', 'settings', 'roster', 'activeChar', 'savedAt', 'cloudSyncAt', 'cloudUid', 'rev', 'syncedRev'];
const MAX_HEROES = 6;
// one-time fresh start: build 10 wipes every older save once (requested reset for the hero update)
const SAVE_WIPE_TAG = 'laststand_wipe_b10';

function defaultSave() {
  const classes = {};
  for (const id of BASE_CLASSES) classes[id] = defaultClassRecord();
  return {
    version: SAVE_VERSION,
    hero: null, // { id, name, base, created } of the active hero; null until one is created
    roster: {}, // inactive heroes' records by id
    activeChar: null,
    level: 1, xp: 0, coins: 0, sp: 1, spEarned: 1,
    mats: { shard: 0, core: 0 }, matsV: 0,
    currentClass: 'warrior',
    unlockedClasses: BASE_CLASSES.slice(),
    classes,
    mastery: {},
    unlockedWeapons: ARMORY_IDS.filter((k) => !WEAPONS[k].unlock),
    refine: {},
    talents: {}, talentsV: 0, armoryV: 0,
    loadout: {}, // chosen alternative skill / ultimate (js/data/loadout.js)
    equipment: { slots: Object.fromEntries(SLOTS.map((s) => [s, null])), inv: [] },
    stats: { totalKills: 0, totalBosses: 0, bestWave: 0, totalCoins: 0, runs: 0, playTime: 0, kills: {}, flags: {}, bestBossRush: 0, bestTime: 0, bestScore: 0 },
    achievements: {},
    arena: 'grassland',
    lastMode: 'endless',
    seenIntro: false,
    daily: { last: '', streak: 0, qDate: '', quests: [], bonus: false },
    settings: { master: 0.8, sfx: 0.7, music: 0.45, shake: true, dmgNumbers: true, autoFire: true, autoAim: true, targetPri: 'smart', aimV: 1, quality: 'auto', showFps: false, maxEnemies: 0, btnSize: 1, leftHanded: false, haptics: true, aimDrag: true },
  };
}
function defaultClassRecord() { return { rank: 1, rxp: 0, bestWave: 0, kills: 0, bosses: 0, runs: 0, skills: {}, from: null, killsBy: {} }; }

const MIGRATIONS = {
  // v1 -> v2: skills were global; move them into the warrior record
  1: (d) => { if (d.skills && d.classes && d.classes.warrior) { d.classes.warrior.skills = d.skills; delete d.skills; } d.version = 2; return d; },
  // v2 -> v3: introduce materials & weapon refinement
  2: (d) => { d.mats = d.mats || { shard: 0, core: 0, scale: 0, essence: 0 }; d.refine = d.refine || {}; d.version = 3; return d; },
  // v3 -> v4: armory weapons became class-specific; grant each archetype's free starters.
  // Mage Laser/Flamethrower became free: refund coins if they were bought.
  3: (d) => {
    d.unlockedWeapons = d.unlockedWeapons || [];
    const refund = { laser: 2400, flame: 1600 };
    for (const k in refund) if (d.unlockedWeapons.includes(k)) d.coins = (d.coins || 0) + refund[k];
    for (const k of ARMORY_IDS) if (!WEAPONS[k].unlock && !d.unlockedWeapons.includes(k)) d.unlockedWeapons.push(k);
    d.version = 4; return d;
  },
  // v4 -> v5: heroes. The existing progress becomes the first hero (keeps everything it unlocked).
  4: (d) => {
    const base = (() => { let c = d.currentClass || 'warrior', g = 0; while (CLASSES[c] && CLASSES[c].parents && CLASSES[c].parents.length && g++ < 9) c = (d.classes && d.classes[c] && d.classes[c].from) || CLASSES[c].parents[0]; return BASE_CLASSES.includes(c) ? c : 'warrior'; })();
    const id = 'h' + Date.now().toString(36);
    d.hero = { id, name: 'Warden', base, created: Date.now(), legacy: true };
    d.activeChar = id; d.roster = {};
    d.version = 5; return d;
  },
};

const Save = {
  data: null,
  load() {
    let raw = null;
    try {
      if (!localStorage.getItem(SAVE_WIPE_TAG)) { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(SAVE_BACKUP_KEY); localStorage.setItem(SAVE_WIPE_TAG, '1'); }
      raw = localStorage.getItem(SAVE_KEY);
    } catch (e) { console.warn('LocalStorage unavailable', e); }
    let parsed = null;
    if (raw) {
      try { parsed = JSON.parse(raw); } catch (e) {
        console.warn('Save corrupted, trying backup', e);
        try { parsed = JSON.parse(localStorage.getItem(SAVE_BACKUP_KEY)); } catch (e2) { parsed = null; }
      }
    }
    if (parsed && typeof parsed === 'object') {
      let v = parsed.version || 1;
      while (v < SAVE_VERSION && MIGRATIONS[v]) { parsed = MIGRATIONS[v](parsed); v = parsed.version; }
      this.data = deepMerge(defaultSave(), parsed);
      if (parsed.hero && !parsed.hero.legacy && parsed.classes) this.data.classes = parsed.classes;
      this.validate();
    } else this.data = defaultSave();
    return this.data;
  },
  validate() {
    const d = this.data;
    // build 12: per-class skill trees became ONE hero talent tree. Refund every point spent in the old trees.
    if (!d.talentsV) {
      let refund = 0;
      for (const c in d.classes || {}) { const sk = d.classes[c].skills || {}; for (const k in sk) refund += (sk[k] || 0) * (CLASSES[c] && CLASSES[c].tier >= 4 ? 2 : 1); d.classes[c].skills = {}; }
      d.sp = (d.sp || 0) + refund; d.talents = {}; d.talentsV = 1;
      if (refund) this._talentRefund = refund;
    }
    // build 13: weapon refinement merged into the Armory level; refund what refining cost
    if (!d.armoryV) {
      for (const id in d.refine || {}) {
        const to = RARITY_ORDER.indexOf(d.refine[id]);
        for (let i = 1; i <= to; i++) { const c = REFINE_COST[RARITY_ORDER[i]] || {}; for (const k in c) { if (k === 'coins') d.coins += c[k]; else d.mats[k] = (d.mats[k] || 0) + c[k]; } }
      }
      d.refine = {}; d.armoryV = 1;
    }
    // build 13: two materials only. Dragon Scales (x2) and Mythic Essence (x3) become Guardian Cores.
    // build 14: auto target is on for everyone (it was desktop opt-in)
    if (d.settings && !d.settings.aimV) { d.settings.autoAim = true; d.settings.targetPri = d.settings.targetPri || 'smart'; d.settings.aimV = 1; }
    if (!d.matsV) {
      const m = d.mats || (d.mats = {});
      m.core = (m.core || 0) + 2 * (m.scale || 0) + 3 * (m.essence || 0); delete m.scale; delete m.essence;
      m.shard = m.shard || 0; d.matsV = 1;
    }
    d.unlockedClasses = d.unlockedClasses.filter((c) => CLASSES[c]);
    // a hero always owns its starting class (legacy heroes from older saves keep every basic class)
    const starts = d.hero ? (d.hero.legacy ? BASE_CLASSES : [d.hero.base]) : BASE_CLASSES;
    for (const b of starts) if (!d.unlockedClasses.includes(b)) d.unlockedClasses.push(b);
    if (d.hero && !d.unlockedClasses.includes(d.currentClass)) d.currentClass = d.hero.base;
    d.roster = d.roster && typeof d.roster === 'object' ? d.roster : {};
    for (const c of d.unlockedClasses) d.classes[c] = deepMerge(defaultClassRecord(), d.classes[c] || {});
    if (!CLASSES[d.currentClass] || !d.unlockedClasses.includes(d.currentClass)) d.currentClass = 'warrior';
    d.unlockedWeapons = d.unlockedWeapons.filter((w) => WEAPONS[w]);
    for (const k of ARMORY_IDS) if (!WEAPONS[k].unlock && !d.unlockedWeapons.includes(k)) d.unlockedWeapons.push(k);
    if (!ARENAS[d.arena]) d.arena = 'grassland';
    d.lastMode = 'endless';
    for (const s of SLOTS) if (d.equipment.slots[s] && !d.equipment.slots[s].stats) d.equipment.slots[s] = null;
    d.equipment.inv = (d.equipment.inv || []).filter((i) => i && i.stats && SLOTS.includes(i.slot));
    // gear is class-bound: older items get a class line; unknown powers are dropped
    const homeArch = d.hero && CLASSES[d.hero.base] ? CLASSES[d.hero.base].arch : 'warrior';
    for (const it of d.equipment.inv.concat(SLOTS.map((s) => d.equipment.slots[s]).filter(Boolean))) {
      if (!BASE_CLASSES.includes(it.arch)) it.arch = BASE_CLASSES.includes(it.focus) ? it.focus : homeArch;
      if (!PATH_IDS.includes(it.path)) it.path = 'off';
      if (it.unique && (!UNIQUES[it.unique] || UNIQUES[it.unique].arch !== it.arch)) it.unique = null;
      if (it.set && (!EQ_SETS[it.set] || EQ_SETS[it.set].arch !== it.arch)) it.set = null;
    }
    ['coins', 'sp', 'level', 'xp'].forEach((k) => { if (!Number.isFinite(d[k])) d[k] = k === 'level' ? 1 : 0; });
  },
  // opts.keepStamp: a sync bookkeeping write (does not count as a change to send to the cloud)
  save(opts) {
    const keep = opts && opts.keepStamp;
    if (!keep && this.data) { this.data.savedAt = Date.now(); this.data.rev = (this.data.rev || 0) + 1; } // rev: local change counter for cloud sync
    if (!keep && typeof Online !== 'undefined') Online.dirty();
    try {
      const json = JSON.stringify(this.data);
      const prev = localStorage.getItem(SAVE_KEY);
      if (prev) localStorage.setItem(SAVE_BACKUP_KEY, prev);
      localStorage.setItem(SAVE_KEY, json);
      return true;
    } catch (e) { console.warn('Save failed', e); return false; }
  },
  reset() { this.data = defaultSave(); this.save(); },
  // ---------------- heroes ----------------
  // the active hero's record lives at the top level (so the whole game reads it directly);
  // inactive heroes are kept whole in roster[id]
  heroRecord() { const r = {}; for (const k in this.data) if (!ACCOUNT_KEYS.includes(k)) r[k] = this.data[k]; return JSON.parse(JSON.stringify(r)); },
  heroes() {
    const d = this.data, list = [];
    if (d.hero) list.push({ ...d.hero, rec: d, active: true });
    for (const id in d.roster) list.push({ ...d.roster[id].hero, rec: d.roster[id], active: false });
    return list.sort((a, b) => a.created - b.created);
  },
  stashActive() { const d = this.data; if (d.hero) { try { d.cpCache = Prog.power(d.currentClass); } catch (e) { /* stats unavailable */ } d.roster[d.hero.id] = this.heroRecord(); } },
  loadHero(rec) {
    const d = this.data, keep = { version: d.version, settings: d.settings, roster: d.roster, savedAt: d.savedAt, cloudSyncAt: d.cloudSyncAt, cloudUid: d.cloudUid, rev: d.rev, syncedRev: d.syncedRev };
    const fresh = deepMerge(defaultSave(), rec);
    if (rec.classes) fresh.classes = JSON.parse(JSON.stringify(rec.classes)); // only the classes this hero owns
    for (const k of Object.keys(d)) delete d[k];
    Object.assign(d, fresh, keep);
    d.activeChar = d.hero && d.hero.id;
    if (d.hero) delete d.roster[d.hero.id];
    this.validate();
  },
  switchHero(id) {
    if (this.data.hero && this.data.hero.id === id) return true;
    const rec = this.data.roster[id]; if (!rec) return false;
    this.stashActive(); this.loadHero(rec); this.save(); return true;
  },
  createHero(name, base) {
    if (!BASE_CLASSES.includes(base) || this.heroes().length >= MAX_HEROES) return false;
    const rec = defaultSave();
    for (const k of ACCOUNT_KEYS) delete rec[k];
    rec.hero = { id: 'h' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), name: String(name || '').trim().slice(0, 14) || CLASSES[base].name, base, created: Date.now() };
    rec.currentClass = base; rec.unlockedClasses = [base];
    rec.classes = { [base]: defaultClassRecord() };
    this.stashActive(); this.loadHero(rec); this.save(); return true;
  },
  deleteHero(id) {
    const d = this.data;
    if (d.roster[id]) { delete d.roster[id]; this.save(); return true; }
    if (d.hero && d.hero.id === id) {
      const next = Object.keys(d.roster)[0];
      if (next) { const rec = d.roster[next]; this.loadHero(rec); }
      else { const keep = { settings: d.settings, cloudSyncAt: d.cloudSyncAt, cloudUid: d.cloudUid, rev: (d.rev || 0) + 1, syncedRev: d.syncedRev }; this.data = defaultSave(); Object.assign(this.data, keep); }
      this.save(); return true;
    }
    return false;
  },
  export() { return btoa(unescape(encodeURIComponent(JSON.stringify(this.data)))); },
  import(str) {
    try { const d = JSON.parse(decodeURIComponent(escape(atob(str.trim())))); if (!d || typeof d !== 'object') return false; this.data = deepMerge(defaultSave(), d); this.validate(); this.save(); return true; } catch (e) { return false; }
  },
};
