'use strict';
// =====================================================================
// PERMANENT PROGRESSION — character level, class rank, skill trees,
// weapon mastery, equipment, class evolution. Also stat compilation.
// =====================================================================
const MAX_LEVEL = 100;
const Prog = {
  xpForLevel: (l) => Math.floor(120 * Math.pow(l, 1.5)),
  addAccountXp(x) {
    const d = Save.data; let gained = 0;
    d.xp += Math.floor(x);
    while (d.level < MAX_LEVEL && d.xp >= this.xpForLevel(d.level)) { d.xp -= this.xpForLevel(d.level); d.level++; d.sp++; d.spEarned++; gained++; }
    return gained;
  },
  classRec(id) { const d = Save.data; if (!d.classes[id]) d.classes[id] = defaultClassRecord(); return d.classes[id]; },
  addClassXp(id, x) {
    const r = this.classRec(id); let gained = 0;
    r.rxp += Math.floor(x);
    while (r.rank < MAX_RANK && r.rxp >= CLASS_RANK_XP[r.rank + 1]) { r.rank++; Save.data.sp++; Save.data.spEarned++; gained++; }
    return gained;
  },
  lineage(id) {
    const out = []; let cur = id, guard = 0;
    while (cur && guard++ < 6) { out.unshift(cur); const rec = Save.data.classes[cur]; cur = Prog.runFrom && Prog.runFrom[cur] ? Prog.runFrom[cur] : rec && rec.from ? rec.from : (CLASSES[cur].parents.length === 1 ? CLASSES[cur].parents[0] : null); }
    return out;
  },
  masteryLevel(key) { return masteryLevel(Save.data.mastery[key] || 0); },
  addMastery(key, x) { const d = Save.data; d.mastery[key] = (d.mastery[key] || 0) + x; },

  // ---- skill tree operations ----
  // ---- hero talent tree (one per hero; classId only picks the capstone / names) ----
  skillLevel(classId, node) { return (Save.data.talents && Save.data.talents[node]) || 0; },
  canLearn(classId, nodeId) {
    const tree = getSkillTree(classId), n = tree.byId[nodeId], d = Save.data, lvl = this.skillLevel(classId, nodeId);
    if (lvl >= n.max) return { ok: false, why: 'Maxed' };
    if (heroTierReached() < n.tierReq) return { ok: false, why: `Opens at class tier ${n.tierReq} (${TIER_NAMES[n.tierReq]})` };
    if (d.level < n.reqLevel) return { ok: false, why: `Requires character level ${n.reqLevel}` };
    if (n.req && this.skillLevel(classId, n.req.node) < n.req.lvl) return { ok: false, why: `Requires ${tree.byId[n.req.node].name} Lv${n.req.lvl}` };
    if (d.sp < n.cost) return { ok: false, why: `Need ${n.cost} skill point${n.cost > 1 ? 's' : ''}` };
    return { ok: true };
  },
  learn(classId, nodeId) {
    const c = this.canLearn(classId, nodeId); if (!c.ok) return false;
    const n = getSkillTree(classId).byId[nodeId];
    const T = Save.data.talents; Save.data.sp -= n.cost; T[nodeId] = (T[nodeId] || 0) + 1; Save.save(); return true;
  },
  pointsSpent(classId) { const t = getSkillTree(classId || Save.data.currentClass); let s = 0; for (const [k, v] of Object.entries(Save.data.talents || {})) if (t.byId[k]) s += v * t.byId[k].cost; return s; },
  respecCost(classId) { return Math.round(this.pointsSpent(classId) * 15); }, // cheap: try builds freely
  respec(classId) {
    const cost = this.respecCost(classId), d = Save.data; if (d.coins < cost || cost <= 0) return false;
    d.coins -= cost; d.sp += this.pointsSpent(classId); d.talents = {}; Save.save(); return true;
  },

  // ---- evolution ----
  evoRequirements(childId, parentId) {
    const C = CLASSES[childId], R = EVO_REQ[C.tier], d = Save.data, pr = this.classRec(parentId);
    const killType = C.reqKill, isBossKill = !!BOSSES[killType];
    const killNeed = isBossKill ? (C.tier >= 5 ? 3 : 1) : R.kills;
    const killName = isBossKill ? BOSSES[killType].name : ENEMIES[killType].name;
    const killCur = (pr.killsBy && pr.killsBy[killType]) || 0;
    // the required talent sits in a row the parent class can already open (row <= parent tier)
    const rs = C.reqSkill.slice(0, 3) + Math.min(+C.reqSkill.slice(3), C.tier - 1);
    const skillNode = getSkillTree(parentId).byId[rs];
    const skillCur = this.skillLevel(parentId, rs);
    const skillNeed = Math.min(R.skillLvl, skillNode.max);
    const list = [
      { label: `Character Level ${R.level}`, cur: d.level, need: R.level },
      { label: `${CLASSES[parentId].name} Rank ${R.rank}`, cur: pr.rank, need: R.rank },
    ];
    if (R.bosses) list.push({ label: `Defeat ${R.bosses} tower guardian${R.bosses > 1 ? 's' : ''} as ${CLASSES[parentId].name}`, cur: pr.bosses, need: R.bosses });
    list.push({ label: `Slay ${killNeed} ${killName}${killNeed > 1 && !isBossKill ? 's' : ''} as ${CLASSES[parentId].name}`, cur: killCur, need: killNeed });
    list.push({ label: `Talent: ${skillNode.name} Lv${skillNeed}`, cur: skillCur, need: skillNeed });
    for (const [m, n] of Object.entries(R.mats)) list.push({ label: `${MAT_NAMES[m]} x${n}`, cur: d.mats[m] || 0, need: n, mat: m });
    list.push({ label: `${fmt(R.coins)} Coins`, cur: d.coins, need: R.coins, coins: true });
    if (R.special) list.push({ label: 'Achievement: Dragonbane (defeat the evolved dragon)', cur: d.stats.flags[R.special] ? 1 : 0, need: 1 });
    list.forEach((r) => (r.ok = r.cur >= r.need));
    return list;
  },
  canEvolve(childId, parentId) {
    const d = Save.data;
    if (d.unlockedClasses.includes(childId) || !d.unlockedClasses.includes(parentId)) return false;
    if (!CLASSES[childId].parents.includes(parentId)) return false;
    return this.evoRequirements(childId, parentId).every((r) => r.ok);
  },
  availableEvolutions(parentId) { return CLASSES[parentId].children.filter((c) => this.canEvolve(c, parentId)); },
  anyEvolutionAvailable() { const d = Save.data; for (const c of d.unlockedClasses) if (this.availableEvolutions(c).length) return c; return null; },
  evolve(childId, parentId) {
    if (!this.canEvolve(childId, parentId)) return false;
    const d = Save.data, R = EVO_REQ[CLASSES[childId].tier];
    for (const [m, n] of Object.entries(R.mats)) d.mats[m] -= n;
    d.coins -= R.coins;
    d.unlockedClasses.push(childId);
    d.classes[childId] = defaultClassRecord(); d.classes[childId].from = parentId;
    d.currentClass = childId;
    Save.save();
    return true;
  },

  // ---- stat compilation ----
  // Returns { mods, flags } aggregated from all permanent sources for a class
  permanentMods(classId) {
    const d = Save.data, C = CLASSES[classId], mods = {}, flags = {}, mins = {};
    const add = (o, mult = 1) => { if (o) for (const k in o) mods[k] = (mods[k] || 0) + o[k] * mult; };
    const addMin = (o) => { if (o) for (const k in o) mins[k] = Math.min(mins[k] || 99, o[k]); };
    const addF = (o) => { if (o) for (const k in o) { const v = o[k]; if (typeof v === 'number') flags[k] = (flags[k] || 0) + v; else flags[k] = v; } };
    add(C.stats);
    if (C.passive) { add(C.passive.mods); addF(C.passive.flags); }
    const SP = typeof specialtyOf === 'function' ? specialtyOf(classId) : null; // the branch's signature bonus
    if (SP) { add(SP.mods); addF(SP.flags); }
    // the hero's talent tree (one tree, seen through this class: the capstone follows its passive)
    {
      const t = getSkillTree(classId);
      for (const [nid, lvl] of Object.entries(d.talents || {})) {
        const n = t.byId[nid]; if (!n || lvl <= 0) continue;
        if (n.stat) mods[n.stat] = (mods[n.stat] || 0) + n.val * lvl;
        else if (n.flagKind === 'min') mins[n.flag] = Math.min(mins[n.flag] || 99, n.val);
        else if (n.flag) flags[n.flag] = (flags[n.flag] || 0) + n.val * lvl;
      }
    }
    // equipment
    for (const s of SLOTS) {
      const it = d.equipment.slots[s]; if (!it) continue;
      if (!itemFits(it, C.arch)) continue; // gear is bound to its class line
      add(it.stats, itemStatMult(it));
      const U = it.unique && UNIQUES[it.unique];
      if (U) { add(U.mods); addF(U.flags); addMin(U.min); }
    }
    // set bonuses (2 and 4 pieces)
    for (const sid in EQ_SETS) {
      const n = setPieces(d.equipment.slots, sid), S = EQ_SETS[sid];
      if (n >= 2) { add(S.b2.mods); addF(S.b2.flags); addMin(S.b2.min); }
      if (n >= 4) { add(S.b4.mods); addF(S.b4.flags); addMin(S.b4.min); }
    }
    // "every Nth attack" counters: a capstone can only lower them (never below 2)
    for (const k in mins) flags[k] = Math.max(2, Math.min(flags[k] || 99, mins[k]));
    return { mods, flags };
  },
  // Combat Power: one number for how strong a hero is (offense x defense)
  power(classId, mods) {
    const s = this.finalStats(classId, mods || this.permanentMods(classId).mods);
    const off = s.atk * s.dmgMult * s.atkSpd * (1 + s.crit * (s.critDmg - 1));
    const def = s.maxHp * (1 + s.armor / 100) / Math.max(0.2, 1 - s.dr) + s.maxShield;
    return Math.round(Math.sqrt(off * def) * 10);
  },
  finalStats(classId, mods) {
    const d = Save.data, C = CLASSES[classId], tm = TIER_MULT[C.tier], L = d.level;
    // POWER BUDGET (build 12): base power comes mainly from class tier and gear/cards.
    // Hero level (+1% ATK, +1.5% HP per level) and class rank (+1.5% HP and ATK per rank) are progress markers, not the engine.
    const rk = 1 + RANK_BONUS * (((d.classes[classId] || {}).rank || 1) - 1);
    const m = (k) => mods[k] || 0;
    const B = C.bal || {}; // per-class balance multipliers (CLASS_BAL)
    const RT = C.attack.kind !== 'melee' ? RANGED_TRAIT : null; // Steady Aim
    const maxHp = Math.max(30, (100 + m('hp')) * (1 + m('hpPct')) * tm * (1 + LEVEL_HP_BONUS * (L - 1)) * rk * (B.hp || 1) * (RT ? 1 + RT.hpPct : 1));
    const s = {
      maxHp,
      atk: (10 + m('atk')) * tm * (1 + LEVEL_ATK_BONUS * (L - 1)) * rk * (B.atk || 1),
      dmgMult: 1 + m('atkPct'),
      atkSpd: Math.max(0.3, 1 + m('atkSpd')),
      speed: 205 * Math.max(0.4, 1 + m('speedPct')),
      crit: clamp(0.05 + m('crit'), 0, 1),
      critDmg: 1.5 + m('critDmg'),
      armor: Math.max(0, m('armor') * (1 + m('armorPct'))),
      dr: clamp(m('dr') + (RT ? RT.dr : 0), 0, 0.8),
      dodge: clamp(m('dodge'), 0, 0.75),
      lifesteal: m('lifesteal'),
      xpMult: 1 + m('xpMult'),
      pickup: 85 * (1 + m('pickupPct')),
      cdr: clamp(m('cdr'), 0, 0.6),
      resist: clamp(m('resist'), 0, 0.8),
      maxShield: maxHp * clamp(m('shieldPct'), 0, 1.5),
      regen: m('regen'),
      range: 1 + m('range'),
      projCount: Math.floor(m('projCount')),
      pierce: Math.floor(m('pierce')),
      explDmg: 1 + m('explDmg'),
      explRad: 1 + m('explRad'),
      area: 1 + m('area'),
      goldMult: 1 + m('goldMult'),
      rareDrop: m('rareDrop'),
      dashCd: 2.1 * (1 - clamp(m('dashCd') + m('cdr') * 0.5, 0, 0.75)),
      dashDist: 165 * (1 + m('dashDist')),
      freezeCh: m('freezeCh'), burnCh: m('burnCh'), poisonCh: m('poisonCh'),
      summonDmg: 1 + m('summonDmg'),
      execute: m('execute'), rage: m('rage'), onKillHeal: m('onKillHeal'), lastStand: clamp(m('lastStand'), 0, 0.7), thorns: m('thorns'),
      abilityDmg: 1 + m('abilityDmg'), abilityCdr: clamp(m('abilityCdr') + m('cdr'), 0, 0.7), abilityArea: 1 + m('abilityArea'),
      ultDmg: 1 + m('ultDmg'), ultCharge: 1 + m('ultCharge'), ultArea: 1 + m('ultArea'),
      spirits: Math.floor(m('spirits')),
    };
    return s;
  },
};
const TARGET_MODES = {
  smart: { name: 'Smart', short: 'AUTO', color: '#80e0ff', desc: 'Nearest foe, the guardian when nothing is on you' },
  nearest: { name: 'Nearest', short: 'NEAR', color: '#a0ff80', desc: 'Always the closest foe' },
  weakest: { name: 'Weakest', short: 'LOW', color: '#ffd84a', desc: 'Finish off the lowest HP foe' },
  strongest: { name: 'Strongest', short: 'BIG', color: '#ff6a50', desc: 'Guardian, then elites, then the toughest' },
  off: { name: 'Off', short: 'OFF', color: '#9aa4b8', desc: 'Aim yourself (by moving on touch, the mouse on desktop)' },
};
// two materials (build 13): shards come from elites and are spent on gear; cores come from guardians and are spent on classes
const MAT_NAMES = { shard: 'Soul Shard', core: 'Guardian Core' };
const MAT_ICONS = { shard: 'shard', core: 'core' };
