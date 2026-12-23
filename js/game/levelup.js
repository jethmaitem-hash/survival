'use strict';
// =====================================================================
// LEVEL-UP CHOICES — rolls 3 options from YOUR class line only: its path
// cards (Tier I → II → III), branch specializations, class weapons,
// weapon levels and evolutions. Data lives in data/classKit.js.
// =====================================================================
// Upgrades that may keep stacking past their cap at diminishing strength ("Limit Break"): cards with lb:true
// Limit Break: at most LB_MAX extra ranks past a card's cap, each at half value
const LB_MAX = 3;
function limitBreakMult(beyond) { return 0.5; }
const PROJ_KINDS = new Set(['bullet', 'shotgun', 'rocket', 'grenade', 'meteor', 'laser']);
const ROMAN = ['', 'I', 'II', 'III'];
Object.assign(Game.prototype, {
  // ---------- class-unique card progression (see data/classKit.js) ----------
  myCards() { return RUN_CARDS[this.player.cls.arch]; },
  // ranks bought in a path at a given tier
  pathRanks(path, tier) {
    const p = this.player; let n = 0;
    for (const id in p.upgrades) { const c = CARD_BY_ID[id]; if (c && c.path === path && c.tier === tier && c.arch === p.cls.arch) n += p.upgrades[id]; }
    return n;
  },
  // is this tier of a path open? Tier II: Advanced class + 3 Tier I ranks. Tier III: Elite class + 2 Tier II ranks.
  tierOpen(path, tier) {
    const T = this.player.cls.tier;
    if (tier === 1 || path === 'spoils') return true;
    if (tier === 2) return T >= 2 && this.pathRanks(path, 1) >= 3;
    if (tier === 3) return T >= 3 && this.pathRanks(path, 2) >= 2;
    return false;
  },
  // specialization cards of every Advanced branch in your current class's ancestry
  branchCards() { const lin = Prog.lineage(this.classId); return BRANCH_CARDS.filter((c) => lin.includes(c.branch)); },
  hasUpgradeKey(key) { const p = this.player; for (const id in p.upgrades) { const c = CARD_BY_ID[id]; if (c && c.key === key && p.upgrades[id] > 0) return true; } return false; },
  // can this card do anything for the current build?
  upgradeUseful(c) {
    const p = this.player, atkProj = p.attack.kind === 'proj', ws = p.armory.map((w) => WEAPONS[w.id]);
    const st = c.stat || (c.mods && Object.keys(c.mods)[0]);
    if (st === 'projCount') return atkProj || ws.some((D) => PROJ_KINDS.has(D.kind) || D.kind === 'orbit');
    if (st === 'pierce') return atkProj || ws.some((D) => D.kind === 'bullet' || D.kind === 'shotgun');
    if (st === 'explDmg' || st === 'explRad') return !!p.flags.heavyEvery || !!p.attack.splash || ws.some((D) => D.explode);
    if (st === 'summonDmg') return !!(p.flags.companion || p.flags.summonOnKill || this.allies.length);
    // mechanics you already have at least as strongly are not offered again
    if (c.flagsMin) return Object.entries(c.flagsMin).some(([k, v]) => !p.flags[k] || p.flags[k] > v);
    if (c.flagsSet && !c.mods) return Object.keys(c.flagsSet).some((k) => !p.flags[k]);
    return true;
  },
  // rebuild flags = permanent flags + this run's card mechanics
  applyRunFlags() {
    const p = this.player, R = p.runFlags || (p.runFlags = { add: {}, min: {}, set: {} });
    p.flags = { ...p.perm.flags };
    for (const k in R.add) p.flags[k] = (p.flags[k] || 0) + R.add[k];
    for (const k in R.min) p.flags[k] = Math.max(2, Math.min(p.flags[k] || 99, R.min[k]));
    for (const k in R.set) p.flags[k] = R.set[k];
  },
  // announce newly opened Tier II / III techniques
  checkTierUnlocks() {
    const p = this.player, seen = p.tierSeen || (p.tierSeen = {});
    for (const path of PATH_IDS) for (const t of [2, 3]) {
      const k = path + t; if (seen[k] || !this.tierOpen(path, t)) continue;
      seen[k] = true; const P = CLASS_PATHS[p.cls.arch][path];
      this.after(0.4, () => this.notify(`${P.name} ${t === 2 ? 'Techniques' : 'Keystones'} unlocked (Tier ${ROMAN[t]})`, P.color, t === 3 ? 'crown' : 'star'));
    }
  },
  // SCHOOL ATTUNEMENT: the path with the most ranks (3+) gives your attacks its element
  attunedPath() {
    const p = this.player; let best = null, bn = 2;
    for (const path of PATH_IDS) { if (!PATH_ELEMENT[p.cls.arch][path]) continue; const n = this.pathRanks(path, 1) + this.pathRanks(path, 2) * 2 + this.pathRanks(path, 3) * 3; if (n > bn) { bn = n; best = path; } }
    return best;
  },
  updateAttunement() {
    const p = this.player, path = this.attunedPath(), el = path ? PATH_ELEMENT[p.cls.arch][path] : null;
    if (el === p.attuned) return;
    p.attuned = el;
    if (el) { const I = ELEMENT_INFO[el], P = CLASS_PATHS[p.cls.arch][path]; this.after(0.6, () => this.notify(`${I.icon} Attuned to ${I.name}: your attacks ${I.fx}`, P.color, 'star')); }
  },
  // element an attack carries: classes with a true element keep it; generic attacks take the attunement, then the specialty
  attackElement(A) {
    const p = this.player, base = A.el || 'physical';
    if (base !== 'physical' && base !== 'arcane') return base;
    if (p.attuned) return p.attuned;
    const sp = p.specialty; return (sp && sp.el) || base;
  },
  rollUpRarity(minR) {
    // rarer cards are rarer: luck shifts the odds a little, never makes epics the norm
    const luck = Math.min(1, this.player.stats.rareDrop);
    const w = { common: 64, rare: 26 + luck * 10, epic: 7 + luck * 5, legendary: 1.5 + luck * 2 };
    const ids = RARITY_ORDER.slice(RARITY_ORDER.indexOf(minR || 'common'));
    return weightedPick(ids, (r) => w[r]);
  },
  rollChoices(kind) {
    const p = this.player, out = [], used = new Set();
    const minR = kind === 'legend' ? 'legendary' : kind === 'chest' ? 'rare' : 'common';
    // weapon evolutions are always offered when ready
    for (const w of p.armory) if (!w.evolved && this.canEvolveWeapon(w)) { out.push({ type: 'wevo', w }); used.add('evo' + w.id); }
    const pool = [];
    // new armory weapons of your class line (max 4)
    if (p.armory.length < MAX_RUN_WEAPONS && kind !== 'legend') {
      for (const id of weaponsForArch(p.cls.arch)) {
        if (!Save.data.unlockedWeapons.includes(id)) continue;
        if (p.armory.some((w) => w.id === id || WEAPONS[w.id].base === id)) continue;
        const ref = armoryStartRarity(Prog.masteryLevel(id));
        let r = this.rollUpRarity(minR);
        if (RARITY_ORDER.indexOf(r) < RARITY_ORDER.indexOf(ref)) r = ref;
        pool.push({ w: p.armory.length === 0 && this.player.level <= 3 ? 30 : 9, c: { type: 'weapon', id, rarity: r } });
      }
    }
    for (const w of p.armory) if (w.level < MAX_WEAPON_LEVEL) pool.push({ w: 10, c: { type: 'wlevel', w } });
    // your class line's cards + your branch's specializations
    const recipes = new Set(p.armory.filter((w) => WEAPONS[w.id].evo && w.level >= 5).map((w) => WEAPONS[w.id].evo.need));
    for (const c of this.myCards().concat(this.branchCards())) {
      const have = p.upgrades[c.id] || 0;
      if (c.tier !== 'spec' && !this.tierOpen(c.path, c.tier)) continue;
      if (!this.upgradeUseful(c)) continue;
      if (have >= c.max) {
        if (c.lb && have - c.max < LB_MAX) pool.push({ w: c.spoils ? 1 : 3, c: { type: 'card', id: c.id, rarity: this.rollUpRarity(minR), lb: true } });
        continue;
      }
      let w = c.tier === 1 ? (c.spoils ? 2.5 : 6) : c.tier === 2 ? 11 : c.tier === 3 ? 16 : c.keystone ? 14 : 10;
      if (c.key && recipes.has(c.key)) w *= 2.3;
      if (p.specialty && p.specialty.path === c.path) w *= 1.5; // the specialty's school comes up more often
      if (c.tier === 'spec' && c.branch !== this.classId) w *= 0.35; // build 32: an ancestor's signatures fade; your own class leads
      const rarity = c.tier === 1 ? this.rollUpRarity(minR) : c.tier === 3 || c.keystone ? 'legendary' : 'epic';
      pool.push({ w, c: { type: 'card', id: c.id, rarity } });
    }
    // Class Arts (data/classArts.js): the CURRENT class's own two signature mechanics, weighted high
    for (const c of ARTS_BY_CLASS[this.classId] || []) {
      const have = p.upgrades[c.id] || 0; if (have >= c.max) continue;
      pool.push({ w: have ? 12 : 18, c: { type: 'card', id: c.id, rarity: have ? 'legendary' : 'epic' } });
    }
    // late-run pools (js/data/feats.js): Feats for every line from run level 30, Awakenings from 44
    if (p.level >= FEAT_LEVEL) for (const c of FEAT_CARDS) if (!p.upgrades[c.id] && this.upgradeUseful(c)) pool.push({ w: 5, c: { type: 'card', id: c.id, rarity: 'epic' } });
    if (p.level >= AWAKEN_LEVEL) for (const c of AWAKEN_CARDS) if (!p.upgrades[c.id] && this.upgradeUseful(c)) pool.push({ w: 8, c: { type: 'card', id: c.id, rarity: 'legendary' } });
    while (out.length < 3 && pool.length) {
      const i = weightedPick(pool.map((_, j) => j), (j) => pool[j].w);
      const c = pool.splice(i, 1)[0].c;
      const key = c.type + (c.id || (c.w && c.w.id) || '');
      if (used.has(key)) continue;
      used.add(key); out.push(c);
    }
    while (out.length < 3) out.push(out.some((c) => c.type === 'heal') ? { type: 'coins', amount: 25 + this.wave * 10 } : { type: 'heal' });
    return out.slice(0, Math.max(3, out.length));
  },
  choiceInfo(c) {
    const p = this.player;
    switch (c.type) {
      case 'card': {
        const C = CARD_BY_ID[c.id], have = p.upgrades[c.id] || 0, P = pathOf(C.arch, C.path);
        const tierLbl = C.tier === 'art' ? `${CLASSES[C.cls].name} Art · only this class` : C.feat ? 'Feat · any class' : C.awaken ? 'Awakening · skill & ultimate' : C.keystone ? `${CLASSES[C.branch].name} Keystone` : C.tier === 'spec' ? `${CLASSES[C.branch].name} Signature` : C.spoils ? 'Spoils' : `${P.name} · Tier ${ROMAN[C.tier]}`;
        const mult = c.lb ? limitBreakMult(have - C.max) : 1;
        return { title: (c.lb ? 'Limit Break: ' : '') + C.name, desc: (C.tier === 'art' ? artText(C, have + 1) + (have ? ' (rank II: stronger)' : '') : cardText(C, c.rarity, mult)) + (c.lb ? ` (Limit Break ${have - C.max + 1}/${LB_MAX})` : ''), icon: C.icon, color: C.tier === 1 ? RARITY[c.rarity].color : P.color, rarity: c.rarity, tag: tierLbl, lvl: c.lb ? `${have} → ${have + 1}` : `${have} → ${have + 1} / ${C.max}`, pathColor: P.color, keystone: C.tier === 3 };
      }
      case 'weapon': { const W = WEAPONS[c.id]; return { title: W.name, desc: W.desc, icon: 'w:' + c.id, color: RARITY[c.rarity].color, rarity: c.rarity, tag: 'New Weapon', lvl: 'NEW' }; }
      case 'wlevel': { const W = WEAPONS[c.w.id]; return { title: W.name, desc: WEAPON_LEVELS[c.w.level + 1].t, icon: 'w:' + c.w.id, color: RARITY[c.w.rarity].color, rarity: c.w.rarity, tag: 'Weapon Upgrade', lvl: `Lv ${c.w.level} → ${c.w.level + 1}` }; }
      case 'wevo': { const into = WEAPONS[WEAPONS[c.w.id].evo.into]; return { title: into.name, desc: 'EVOLUTION! ' + into.desc, icon: 'w:' + into.id, color: '#ff9a20', rarity: 'legendary', tag: 'Weapon Evolution', lvl: 'EVOLVE', evo: true }; }
      case 'heal': return { title: 'Second Wind', desc: 'Restore 40% of your HP', icon: 'heal', color: '#ff6080', rarity: 'common', tag: 'Recovery', lvl: '' };
      case 'coins': return { title: 'Treasure', desc: `+${c.amount} coins`, icon: 'gold', color: '#ffd84a', rarity: 'common', tag: 'Loot', lvl: '' };
    }
    return { title: '?', desc: '', icon: 'star', color: '#fff', rarity: 'common' };
  },
  applyChoice(c) {
    const p = this.player;
    switch (c.type) {
      case 'card': {
        const C = CARD_BY_ID[c.id], have = p.upgrades[c.id] || 0, R = p.runFlags || (p.runFlags = { add: {}, min: {}, set: {} });
        const mult = c.lb ? limitBreakMult(have - C.max) : 1;
        p.upgrades[c.id] = have + 1; p._upV = (p._upV || 0) + 1;
        const addMod = (k, v) => { p.runMods[k] = (p.runMods[k] || 0) + v; };
        if (C.tier === 1) {
          addMod(C.stat, cardValue(C, c.rarity) * mult);
          if (C.extra) for (const k in C.extra) addMod(k, C.extra[k] * CARD_RARITY_MULT[c.rarity] * mult);
        } else if (C.tier === 'art') { // Class Arts work through their trigger (classArts.js), never as flat stats
          this.notify(`${C.name}: ${artText(C, have + 1)}`, CLASS_ART_COLOR(C), 'crown');
        } else {
          if (C.mods) for (const k in C.mods) addMod(k, C.mods[k]);
          if (C.flagsAdd) for (const k in C.flagsAdd) R.add[k] = (R.add[k] || 0) + C.flagsAdd[k];
          if (C.flagsMin) for (const k in C.flagsMin) R.min[k] = Math.min(R.min[k] || 99, C.flagsMin[k]);
          if (C.flagsSet) Object.assign(R.set, C.flagsSet);
          this.applyRunFlags();
          if (C.flagsAdd && C.flagsAdd.revive && this.grantRevives) this.grantRevives();
          if (C.tier === 3) { this.banner('KEYSTONE', C.name, CLASS_PATHS[C.arch][C.path].color, 2.2); this.screenFlash(CLASS_PATHS[C.arch][C.path].color, 0.35); }
        }
        this.recomputeStats();
        if (C.heal) this.healPlayer(p.stats.maxHp * 0.15, true);
        if (C.stat === 'shieldPct' || (C.mods && C.mods.shieldPct)) p.shield = Math.max(p.shield, p.stats.maxShield);
        this.checkTierUnlocks(); this.updateAttunement();
        break;
      }
      case 'weapon': this.addArmoryWeapon(c.id, c.rarity); break;
      case 'wlevel': c.w.level++; this.notify(`${WEAPONS[c.w.id].name} Lv ${c.w.level}`, RARITY[c.w.rarity].color, 'w:' + c.w.id); break;
      case 'wevo': this.evolveWeapon(c.w); break;
      case 'heal': this.healPlayer(p.stats.maxHp * 0.4); break;
      case 'coins': this.coins += c.amount; break;
    }
    AudioSys.play(c.type === 'wevo' ? 'evolve' : 'buy');
  },
});
