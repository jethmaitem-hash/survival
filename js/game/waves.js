'use strict';
// =====================================================================
// WAVES — composition schedule, spawning outside the camera, elites &
// modifiers, evolved enemies, mini-bosses, boss waves, difficulty
// modifiers every 10 waves, and the three game modes.
// =====================================================================
// Hand-authored schedule for the opening waves (wave -> weighted pool)
const WAVE_SCHEDULE = {
  1: { slime: 10, zombie: 4 },
  2: { slime: 8, zombie: 8 },
  3: { slime: 4, zombie: 6, goblin: 8, skeleton: 5 },
  4: { zombie: 5, goblin: 8, skeleton: 8 },
  5: { zombie: 4, goblin: 6, skeleton: 6, orc: 4 },
  6: { goblin: 5, skeleton: 5, orc: 2, bat: 6, darkmage: 5 },
  7: { goblin: 4, skeleton: 5, orc: 3, bat: 7, darkmage: 6 },
  8: { skeleton: 4, orc: 3, bat: 6, darkmage: 6, exploder: 5 },
  9: { goblin: 3, skeleton: 4, orc: 4, bat: 5, darkmage: 5, exploder: 5 },
  10: { slime: 3, zombie: 3, goblin: 3, bat: 3 },
  11: { orc: 3, darkmage: 3, exploder: 3, darkknight: 6, stalker: 6 },
  12: { orc: 3, darkmage: 3, exploder: 3, darkknight: 6, stalker: 6, bat: 3 },
  13: { skeleton: 3, orc: 3, darkmage: 4, exploder: 3, darkknight: 6, stalker: 7 },
  14: { orc: 3, darkmage: 4, exploder: 4, darkknight: 7, stalker: 7 },
  15: { orc: 4, darkmage: 4, exploder: 4, darkknight: 7, stalker: 7, bat: 4 },
  16: { darkknight: 4, stalker: 4, darkmage: 3, venom: 7, reaper: 5 },
  17: { darkknight: 4, stalker: 4, exploder: 3, venom: 7, reaper: 6 },
  18: { darkknight: 4, stalker: 4, bat: 4, venom: 7, reaper: 6 },
  19: { darkknight: 5, stalker: 5, darkmage: 3, venom: 7, reaper: 7 },
  20: { goblin: 3, skeleton: 3, bat: 3, exploder: 3 },
};
Object.assign(Game.prototype, {
  initWaves() {
    this.wave = 1; this.waveT = 0; this.spawnAcc = 0; this.boss = null; this.bossWarn = null;
    this.diff = { hp: 0, dmg: 0, speed: 0, spawn: 0, elite: 0 };
    this.diffFlags = { volatile: false, regen: 0 };
    this.activeDiffMods = [];
    this.waveDur = this.mode === 'challenge' ? 20 : 25;
    this.challengeTime = 600;
    this.hordeDone = false;
    this.seenEnemyTypes = {};
    this.bossRushNext = this.mode === 'bossrush' ? 2.5 : -1;
    this.bossRushIdx = 0;
    if (this.mode === 'bossrush') this.wave = 1;
    if (this.journey) { this.wave = this.startFloor; this.waveDur = 40; }
    // boss order is reshuffled every run (the dragon always closes a cycle)
    this.bossOrder = shuffle(BOSS_ORDER.filter((b) => b !== 'dragon')).concat(['dragon']);
    this.bossCount = 0; this.theme = null; this.lastTheme = null;
    this.initObjectives();
    if (!this.journey) this.after(0.4, () => this.banner(this.mode === 'bossrush' ? 'BOSS RUSH' : this.mode === 'challenge' ? 'SURVIVE 10:00' : 'WAVE 1', GAME_MODES[this.mode].desc.split('.')[0], '#ffd84a', 2.6));
  },
  // ---------------------------------------------------------------
  updateWaves(dt) {
    const p = this.player;
    if (p.dead) return;
    // boss warning countdown
    if (this.bossWarn) {
      this.bossWarn.t -= dt;
      if (this.bossWarn.t <= 0) { const bw = this.bossWarn; this.bossWarn = null; this.spawnBoss(bw.id, bw.evo, bw.cycle, bw.slot, bw.affixes); }
    }
    this.updateObjectives(dt);
    this.updateJourney(dt);
    if (this.traveling) return;
    if (this.mode === 'bossrush') return this.updateBossRush(dt);
    if (this.mode === 'challenge') {
      this.challengeTime -= dt;
      if (this.challengeTime <= 0) { this.banner('YOU SURVIVED!', 'Challenge complete', '#60ff90', 3); this.endRun(true); return; }
    }
    // wave timer (endless pauses while a boss is alive)
    const bossHold = (this.boss || this.bossWarn) && this.mode !== 'challenge';
    if (!bossHold) this.waveT += dt;
    if (this.journey) this.waveT = Math.min(this.waveT, this.waveDur * 3);
    else if (this.waveT >= this.waveDur) this.nextWave();
    // horde event mid-wave
    if (!this.hordeDone && this.waveT > this.waveDur * 0.5 && this.wave >= 4 && !this.boss && this.wave % 10 !== 0) {
      this.hordeDone = true;
      if (Math.random() < 0.35) this.hordeRing();
    }
    // continuous spawning towards a target population
    const w = this.wave, isBossWave = !!(this.boss || this.bossWarn);
    const tMul = (this.trial && this.trial.spawnMul || 1) * (this.journey && (this.floorCleared || (this.captain && this.floorKills >= floorNeed(w))) ? 0.3 : 1);
    const target = Math.min(this.maxEnemies, Math.floor((12 + w * 3 + Math.pow(w, 1.25)) * tMul * (1 + this.diff.spawn) * (isBossWave ? (this.journey ? 0 : 0.35) : 1) * (this.mode === 'challenge' ? 1.25 : 1)));
    const rate = (1.8 + w * 0.35) * tMul * (1 + this.diff.spawn) * (isBossWave ? 0.4 : 1) * (this.waveT < 3 && w > 1 ? 2.5 : 1);
    const alive = this.enemies.length;
    if (alive < target) {
      this.spawnAcc += dt * rate * (alive < target * 0.5 ? 2 : 1);
      while (this.spawnAcc >= 1) { this.spawnAcc -= 1; this.spawnFromPool(); }
    } else this.spawnAcc = 0;
  },
  nextWave() {
    this.wave++; this.waveT = 0; this.hordeDone = false;
    const w = this.wave;
    this.waveDur = this.mode === 'challenge' ? 20 : this.journey ? 40 : 30 + Math.min(12, w * 0.3);
    // late waves get a theme: one enemy family dominates, with a signature modifier
    this.theme = null;
    if (this.journey) this.theme = this.regionTheme();
    else if (w > 20 && w % 10 !== 0) {
      this.theme = pick(WAVE_THEMES.filter((t) => t !== this.lastTheme));
      this.lastTheme = this.theme;
    }
    // difficulty modifier every 10 waves (applied on 11, 21, 31...)
    if (w > 10 && w % 10 === 1 && this.activeDiffMods.length < 8) this.addDifficultyMod();
    // evolved enemy milestones
    if (w % 20 === 0) this.after(1.2, () => this.banner('ENEMIES EVOLVE', 'Evolved variants now roam the arena', '#c060ff', 2.6));
    // boss waves
    if (w % 10 === 0 && this.journey) this.queueGuardian(w);
    else if (w % 10 === 0) {
      const n = w / 10 - 1, idx = n % this.bossOrder.length, cycle = Math.floor(n / this.bossOrder.length);
      const id = this.bossOrder[idx], evo = w > 20;
      this.queueBoss(id, evo, cycle, idx, 3.5);
      AudioSys.play('warning'); this.addShake(4);
      this.banner('WARNING', BOSSES[id].intro, '#ff3030', 3.2);
    } else {
      if (this.journey) this.banner('FLOOR ' + w, `Slay ${floorNeed(w)} foes and the Floor Captain`, this.theme.color, 2.2);
      else this.banner(this.theme ? this.theme.name.toUpperCase() : 'WAVE ' + w, this.theme ? `Wave ${w} — ${this.themeSubtitle()}` : this.waveSubtitle(w), this.theme ? this.theme.color : '#ffd84a', 2.2);
      AudioSys.play('levelup');
      this.maybeStartTrial(w);
    }
    this.onAscensionWave();
    // mini-boss (champion) waves 5, 15, 25...
    if (w % 10 === 5) this.after(4, () => this.spawnChampion());
    // introduce new enemy types
    const pool = this.wavePool(w);
    for (const id in pool) if (!this.seenEnemyTypes[id] && ENEMIES[id].desc) { this.seenEnemyTypes[id] = true; if (w > 1) this.notify(`New enemy: ${ENEMIES[id].name} — ${ENEMIES[id].desc}`, '#ffb070'); }
    if (!this.journey) this.player.stats && this.healPlayer(this.player.stats.maxHp * 0.05, true);
    if (typeof App !== 'undefined' && App.bankProgress) App.bankProgress(this);
  },
  themeSubtitle() {
    const t = this.theme, names = t.ids.filter((id) => ENEMIES[id].wave <= this.wave).map((id) => ENEMIES[id].name);
    return names.slice(0, 3).join(', ') + (t.mod ? ` · ${MODIFIERS[t.mod].name} foes` : '');
  },
  // boss queue with per-slot difficulty and (from the 2nd boss) random affixes
  queueBoss(id, evo, cycle, slot, t) {
    const w0 = this.wave;
    const nAff = this.journey ? (w0 < 20 ? 0 : w0 < 40 ? 1 : w0 < 200 ? 2 : 3) : this.bossCount === 0 ? 0 : this.wave >= 40 || (this.mode === 'bossrush' && this.bossRushIdx >= 5) ? 2 : 1;
    // duels never get the Summoner affix; unique guardians bring their own affixes
    let affixes = shuffle(BOSS_AFFIX_IDS.filter((a) => !(this.journey && a === 'summoner'))).slice(0, nAff);
    if (this.journey && BOSSES[id].gen) affixes = BOSSES[id].affixes.slice();
    const name = (evo ? BOSSES[id].evoName : BOSSES[id].name);
    if (BOSSES[id].gen) { this.bossWarn = { id, evo, cycle, slot, affixes, t, total: t, name }; return; }
    this.bossWarn = { id, evo, cycle, slot, affixes, t, total: t, name: affixes.length ? `${affixes.map((a) => BOSS_AFFIXES[a].name).join(' ')} ${name}` : name };
  },
  waveSubtitle(w) {
    if (w % 10 === 5) return 'A champion approaches...';
    if (w % 10 === 9 && this.journey) return `${BOSSES[floorGuardian(w + 1).id].name} guards the next floor!`;
    if (w % 10 === 9) { const n = (w + 1) / 10 - 1, id = this.bossOrder[n % this.bossOrder.length]; return `${BOSSES[id].name} arrives next wave!`; }
    return ['Hold the line', 'They keep coming', 'Stand your ground', 'No retreat', 'Survive'][w % 5];
  },
  addDifficultyMod() {
    const avail = DIFFICULTY_MODS.filter((m) => !this.activeDiffMods.includes(m.id) || ['horde', 'thick', 'brutal', 'frenzy'].includes(m.id));
    const m = pick(avail);
    this.activeDiffMods.push(m.id);
    if (m.speed) this.diff.speed += m.speed;
    if (m.spawn) this.diff.spawn += m.spawn;
    if (m.hp) this.diff.hp += m.hp;
    if (m.dmg) this.diff.dmg += m.dmg;
    if (m.elite) this.diff.elite += m.elite;
    if (m.volatile) this.diffFlags.volatile = true;
    if (m.regen) this.diffFlags.regen += m.regen;
    this.after(2.4, () => { this.banner('DIFFICULTY UP: ' + m.name.toUpperCase(), m.desc, '#ff6040', 3); AudioSys.play('warning'); });
    this.notify(`Difficulty modifier: ${m.name} — ${m.desc}`, '#ff8060');
  },
  // weighted enemy pool for a wave
  wavePool(w) {
    if (WAVE_SCHEDULE[w] && !(this.journey && w > 10)) return WAVE_SCHEDULE[w];
    if (this.theme && w % 10 !== 0) {
      const pool = {};
      for (const id of NORMAL_ENEMY_IDS) { const D = ENEMIES[id]; if (D.wave > w) continue; pool[id] = D.w * (this.theme.ids.includes(id) ? (this.theme.region ? 4 : 5) : this.theme.region ? 0.35 : 0.25) * (D.wave >= 16 && w > 40 ? 1.3 : 1); }
      return pool;
    }
    if (w % 10 === 0) return { darkknight: 2, stalker: 2, venom: 2, bat: 3, exploder: 3, goblin: 2 }; // light adds during boss
    const pool = {};
    for (const id of NORMAL_ENEMY_IDS) {
      const D = ENEMIES[id];
      if (D.wave > w) continue;
      // older/weaker enemies fade out as waves climb, but never vanish
      const age = w - D.wave;
      pool[id] = D.w * (age > 25 ? 0.45 : age > 15 ? 0.7 : 1) * (D.wave >= 16 ? 1.3 : 1);
    }
    return pool;
  },
  rollMods(w) {
    const mods = [];
    const surge = 1 + this.diff.elite;
    const modChance = w < 3 ? 0 : Math.min(0.55, (0.05 + (w - 3) * 0.015) * surge);
    if (!chance(modChance)) return mods;
    const avail = MOD_IDS.filter((m) => MODIFIERS[m].minWave <= w);
    if (!avail.length) return mods;
    let n = 1;
    if (w >= 12 && chance(0.25 * surge)) n++;
    if (w >= 25 && chance(0.2 * surge)) n++;
    if (w >= 40 && chance(0.15 * surge)) n++;
    for (const m of shuffle(avail.slice())) { if (mods.length >= n) break; mods.push(m); }
    return mods;
  },
  evoChance(w) { return w < 20 ? 0 : Math.min(0.85, 0.15 + Math.floor((w - 20) / 20) * 0.25 + (w - 20) * 0.008); },
  // find a spawn position outside the camera, inside the arena, not on obstacles, not near the player
  spawnPos(minDist) {
    const p = this.player, vw = this.vw || 400, vh = this.vh || 700, z = this.cam ? this.cam.zoom : 1;
    const hw = vw / 2 / z, hh = vh / 2 / z, cx = this.cam ? this.cam.x : p.x, cy = this.cam ? this.cam.y : p.y;
    const minD = Math.max(minDist || 0, 300);
    for (let i = 0; i < 14; i++) {
      // pick a point on a ring just outside the visible rectangle
      const a = rand(0, TAU), c = Math.cos(a), s = Math.sin(a);
      const k = Math.min(Math.abs(c) > 1e-3 ? hw / Math.abs(c) : 1e9, Math.abs(s) > 1e-3 ? hh / Math.abs(s) : 1e9);
      const d = k + rand(50, 180);
      const x = cx + c * d, y = cy + s * d;
      if (x < 70 || y < 70 || x > this.W - 70 || y > this.H - 70) continue;
      if (dist2(x, y, p.x, p.y) < minD * minD) continue;
      if (this.pointBlocked(x, y, 22)) continue;
      return { x, y };
    }
    // fallback: any free point far from the player
    for (let i = 0; i < 20; i++) {
      const x = rand(100, this.W - 100), y = rand(100, this.H - 100);
      if (dist2(x, y, p.x, p.y) > 700 * 700 && !this.pointBlocked(x, y, 22)) return { x, y };
    }
    return null;
  },
  spawnFromPool() {
    const w = this.wave, pool = this.wavePool(w);
    const ids = Object.keys(pool); if (!ids.length) return;
    const type = weightedPick(ids, (k) => pool[k]);
    const pos = this.spawnPos(); if (!pos) return;
    const D = ENEMIES[type];
    const evo = chance(this.evoChance(w));
    const themed = (mods) => { if (this.theme && this.theme.mod && this.theme.ids.includes(type) && !mods.includes(this.theme.mod) && w >= MODIFIERS[this.theme.mod].minWave && chance(0.2)) mods.push(this.theme.mod); return mods; };
    if (D.group) {
      const n = randi(D.group[0], D.group[1]) + Math.floor(w / 15);
      const mods = themed(this.rollMods(w));
      for (let i = 0; i < n; i++) this.spawnEnemy(type, pos.x + rand(-40, 40), pos.y + rand(-40, 40), { evo, mods: i === 0 ? mods : [] });
      return;
    }
    this.spawnEnemy(type, pos.x, pos.y, { evo, mods: themed(this.rollMods(w)) });
    this.fx.p(pos.x, pos.y, 0, 0, 0.1, 1, '#000');
  },
  hordeRing() {
    const p = this.player, w = this.wave, vw = this.vw || 400, vh = this.vh || 700, z = this.cam.zoom;
    const R = Math.hypot(vw / 2 / z, vh / 2 / z) + 60;
    const types = Object.keys(this.wavePool(w)).filter((k) => ENEMIES[k].hp < 200 && !ENEMIES[k].group);
    if (!types.length) return;
    const type = pick(types), n = Math.min(14 + w, 40);
    let spawned = 0;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, x = p.x + Math.cos(a) * R, y = p.y + Math.sin(a) * R;
      if (x < 70 || y < 70 || x > this.W - 70 || y > this.H - 70 || this.pointBlocked(x, y, 18)) continue;
      if (this.spawnEnemy(type, x, y, { evo: chance(this.evoChance(w)) })) spawned++;
    }
    if (spawned) { this.notify(`A horde of ${ENEMIES[type].name}s surrounds you!`, '#ff9040'); AudioSys.play('warning'); }
  },
  spawnChampion() {
    if (this.player.dead) return;
    const w = this.wave;
    const opts = w < 10 ? ['orc'] : w < 20 ? ['darkknight', 'orc', 'stalker'] : ['darkknight', 'voidm', 'firedemon', 'icebeast', 'reaper'];
    const type = pick(opts), pos = this.spawnPos(350); if (!pos) return;
    const D = ENEMIES[type];
    const mods = w >= 15 ? ['elite', pick(MOD_IDS.filter((m) => m !== 'elite' && MODIFIERS[m].minWave <= w))] : ['elite'];
    const e = this.spawnEnemy(type, pos.x, pos.y, { champion: true, mods, evo: w > 20, name: 'Champion ' + D.name, force: true });
    if (e) { e.maxHp = e.hp = e.hp * (1.5 + w * 0.05); this.banner('MINI BOSS', `Champion ${D.name} has arrived!`, '#ffb040', 2.4); AudioSys.play('roar'); }
  },
  // ---------------------------------------------------------------
  updateBossRush(dt) {
    this.waveT += dt; this.waveDur = 60;
    if (this.bossRushNext > 0) {
      this.bossRushNext -= dt;
      if (this.bossRushNext <= 0) {
        const L = this.bossOrder.length, idx = this.bossRushIdx % L, cycle = Math.floor(this.bossRushIdx / L), id = this.bossOrder[idx], evo = this.bossRushIdx >= L;
        this.wave = 10 + this.bossRushIdx * 5; // scales boss stats
        this.queueBoss(id, evo, cycle, idx, 3);
        this.banner(`ROUND ${this.bossRushIdx + 1}`, BOSSES[id].intro, '#ff3030', 3);
        AudioSys.play('warning');
      }
    }
    // a trickle of adds keeps things lively
    if (this.boss && this.enemies.length < 12 + this.bossRushIdx * 2) {
      this.spawnAcc += dt * (0.6 + this.bossRushIdx * 0.15);
      while (this.spawnAcc >= 1) { this.spawnAcc -= 1; this.spawnFromPool(); }
    }
  },
  onBossDefeated(e) {
    this.after(3, () => { if (!this.boss && !this.over) AudioSys.setMusic('battle'); });
    if (this.mode === 'bossrush') {
      this.bossRushIdx++;
      this.bossRushNext = 7;
      this.onAscensionWave();
      this.after(3.5, () => this.banner('ROUND CLEARED', 'Next boss in 3 seconds...', '#60ff90', 2.5));
      this.healPlayer(this.player.stats.maxHp * 0.3);
      return;
    }
    if (this.journey) return this.onGuardianDefeated(e);
    // endless: give a short breather, then the next wave
    if (this.mode === 'endless') this.waveT = Math.max(this.waveT, this.waveDur - 6);
  },
  // displayable wave/timer info for the HUD
  waveInfo() {
    if (this.mode === 'challenge') return { label: 'WAVE ' + this.wave, time: fmtTime(Math.max(0, this.challengeTime)), sub: 'Survive!' };
    if (this.mode === 'bossrush') return { label: 'ROUND ' + (this.bossRushIdx + 1), time: fmtTime(this.time), sub: 'Boss Rush' };
    const hold = this.boss || this.bossWarn;
    if (this.journey) {
      const need = floorNeed(this.wave), toG = 10 - (this.wave % 10);
      return { label: 'FLOOR ' + this.wave, time: hold ? 'BOSS' : this.floorCleared ? 'CLEARED ▲' : `${Math.min(this.floorKills, need)}/${need}`, sub: fmtTime(this.time), theme: this.theme, goal: hold ? (this.boss ? 'Guardian' : null) : this.floorCleared ? 'Find the stairway' : this.captain && !this.captain.dead ? 'Slay the Floor Captain!' : this.floorKills >= need && !this.captainDown ? 'The Captain is coming...' : toG === 10 ? null : `Guardian in ${toG} floor${toG > 1 ? 's' : ''}` };
    }
    const toBoss = 10 - (this.wave % 10), next = this.bossOrder[Math.floor(this.wave / 10) % this.bossOrder.length];
    return { label: 'WAVE ' + this.wave, time: hold ? 'BOSS' : fmtTime(Math.max(0, this.waveDur - this.waveT)), sub: fmtTime(this.time), theme: this.theme, goal: hold ? null : toBoss === 10 ? null : `${BOSSES[next].name} in ${toBoss} wave${toBoss > 1 ? 's' : ''}` };
  },
});
