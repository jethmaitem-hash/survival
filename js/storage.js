'use strict';
// =====================================================================
// SAVE SYSTEM — versioned LocalStorage with migrations, validation,
// backup slot and safe merging (new fields never wipe old progress).
// =====================================================================
const SAVE_KEY = 'laststand_save';
const SAVE_BACKUP_KEY = 'laststand_save_backup';
const SAVE_VERSION = 4;

function defaultSave() {
  const classes = {};
  for (const id of BASE_CLASSES) classes[id] = defaultClassRecord();
  return {
    version: SAVE_VERSION,
    level: 1, xp: 0, coins: 0, sp: 1, spEarned: 1,
    mats: { shard: 0, core: 0, scale: 0, essence: 0 },
    currentClass: 'warrior',
    unlockedClasses: BASE_CLASSES.slice(),
    classes,
    mastery: {},
    unlockedWeapons: ARMORY_IDS.filter((k) => !WEAPONS[k].unlock),
    refine: {},
    equipment: { slots: Object.fromEntries(SLOTS.map((s) => [s, null])), inv: [] },
    stats: { totalKills: 0, totalBosses: 0, bestWave: 0, totalCoins: 0, runs: 0, playTime: 0, kills: {}, flags: {}, bestBossRush: 0, bestTime: 0, bestScore: 0 },
    achievements: {},
    arena: 'grassland',
    lastMode: 'endless',
    seenIntro: false,
    settings: { master: 0.8, sfx: 0.7, music: 0.45, shake: true, dmgNumbers: true, autoFire: true, autoAim: false, quality: 'auto', showFps: false, maxEnemies: 0 },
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
};

const Save = {
  data: null,
  load() {
    let raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { console.warn('LocalStorage unavailable', e); }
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
      this.validate();
    } else this.data = defaultSave();
    return this.data;
  },
  validate() {
    const d = this.data;
    d.unlockedClasses = d.unlockedClasses.filter((c) => CLASSES[c]);
    for (const b of BASE_CLASSES) if (!d.unlockedClasses.includes(b)) d.unlockedClasses.push(b);
    for (const c of d.unlockedClasses) d.classes[c] = deepMerge(defaultClassRecord(), d.classes[c] || {});
    if (!CLASSES[d.currentClass] || !d.unlockedClasses.includes(d.currentClass)) d.currentClass = 'warrior';
    d.unlockedWeapons = d.unlockedWeapons.filter((w) => WEAPONS[w]);
    for (const k of ARMORY_IDS) if (!WEAPONS[k].unlock && !d.unlockedWeapons.includes(k)) d.unlockedWeapons.push(k);
    if (!ARENAS[d.arena]) d.arena = 'grassland';
    for (const s of SLOTS) if (d.equipment.slots[s] && !d.equipment.slots[s].stats) d.equipment.slots[s] = null;
    d.equipment.inv = (d.equipment.inv || []).filter((i) => i && i.stats && SLOTS.includes(i.slot));
    ['coins', 'sp', 'level', 'xp'].forEach((k) => { if (!Number.isFinite(d[k])) d[k] = k === 'level' ? 1 : 0; });
  },
  save() {
    try {
      const json = JSON.stringify(this.data);
      const prev = localStorage.getItem(SAVE_KEY);
      if (prev) localStorage.setItem(SAVE_BACKUP_KEY, prev);
      localStorage.setItem(SAVE_KEY, json);
      return true;
    } catch (e) { console.warn('Save failed', e); return false; }
  },
  reset() { this.data = defaultSave(); this.save(); },
  export() { return btoa(unescape(encodeURIComponent(JSON.stringify(this.data)))); },
  import(str) {
    try { const d = JSON.parse(decodeURIComponent(escape(atob(str.trim())))); if (!d || typeof d !== 'object') return false; this.data = deepMerge(defaultSave(), d); this.validate(); this.save(); return true; } catch (e) { return false; }
  },
};
