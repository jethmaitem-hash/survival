'use strict';
// =====================================================================
// TALENT TREE — one per hero: the class line's three paths (see classKit.js),
// Active and Ultimate, five rows opened by class tier. Never stacks across classes.
// =====================================================================
const BRANCHES = [
  { id: 'off', name: 'Offensive', color: '#ff6a5a' },
  { id: 'def', name: 'Defensive', color: '#5aa0ff' },
  { id: 'com', name: 'Combat', color: '#ffb040' },
  { id: 'act', name: 'Active', color: '#a070ff' },
  { id: 'ult', name: 'Ultimate', color: '#ffd84a' },
];
// stat, per-level value, max level, icon
const SLOT_FX = {
  off1: ['atkPct', 0.05, 5, 'atk'], off2: ['crit', 0.02, 5, 'crit'], off3: ['critDmg', 0.1, 5, 'critDmg'], off4: ['atkSpd', 0.05, 5, 'atkSpd'],
  def1: ['hpPct', 0.06, 5, 'hp'], def2: ['armor', 4, 5, 'armor'], def3: ['dr', 0.02, 5, 'dr'], def4: ['lastStand', 0.08, 3, 'shield'],
  com1: ['lifesteal', 0.01, 5, 'lifesteal'], com2: ['execute', 0.08, 3, 'execute'], com3: ['rage', 0.1, 3, 'rage'], com4: ['onKillHeal', 0.004, 3, 'heal'],
  act1: ['abilityDmg', 0.1, 5, 'ability'], act2: ['abilityCdr', 0.05, 5, 'cdr'], act3: ['abilityArea', 0.08, 5, 'area'], act4: ['abilityDmg', 0.15, 3, 'ability'],
  ult1: ['ultDmg', 0.12, 5, 'ult'], ult2: ['ultCharge', 0.1, 5, 'cdr'], ult3: ['ultArea', 0.1, 3, 'area'], ult4: ['ultDmg', 0.3, 1, 'crown'],
};
const STAT_ICON = { burnCh: 'burn', freezeCh: 'freeze', poisonCh: 'poison', summonDmg: 'spirit', dodge: 'dodge', range: 'range', speedPct: 'speed', regen: 'regen', resist: 'resist', pierce: 'pierce', projCount: 'proj', area: 'area', critDmg: 'critDmg', crit: 'crit', atkSpd: 'atkSpd', hpPct: 'hp' };
const SLOT_DESC = {
  atkPct: (v) => `+${Math.round(v * 100)}% damage`, crit: (v) => `+${Math.round(v * 100)}% critical chance`, critDmg: (v) => `+${Math.round(v * 100)}% critical damage`,
  atkSpd: (v) => `+${Math.round(v * 100)}% attack speed`, hpPct: (v) => `+${Math.round(v * 100)}% maximum HP`, armor: (v) => `+${v} armor`, dr: (v) => `+${Math.round(v * 100)}% damage reduction`,
  lastStand: (v) => `Take ${Math.round(v * 100)}% less damage while below 35% HP`, lifesteal: (v) => `+${(v * 100).toFixed(1)}% life steal`, execute: (v) => `+${Math.round(v * 100)}% damage to enemies below 30% HP`, explDmg: (v) => `+${Math.round(v * 100)}% blast & shockwave damage`, explRad: (v) => `+${Math.round(v * 100)}% blast radius`, shieldPct: (v) => `+${Math.round(v * 100)}% shield of max HP`, resist: (v) => `+${Math.round(v * 100)}% elemental resistance`, cdr: (v) => `-${Math.round(v * 100)}% all cooldowns`, speedPct: (v) => `+${Math.round(v * 100)}% movement speed`, dashCd: (v) => `-${Math.round(v * 100)}% dash cooldown`, dashDist: (v) => `+${Math.round(v * 100)}% dash distance`, poisonCh: (v) => `+${Math.round(v * 100)}% poison chance`,
  rage: (v) => `Up to +${Math.round(v * 100)}% damage as HP drops`, onKillHeal: (v) => `Heal ${(v * 100).toFixed(1)}% max HP per kill`, abilityDmg: (v) => `+${Math.round(v * 100)}% active ability damage`,
  abilityCdr: (v) => `-${Math.round(v * 100)}% active ability cooldown`, abilityArea: (v) => `+${Math.round(v * 100)}% active ability area`, ultDmg: (v) => `+${Math.round(v * 100)}% ultimate damage`,
  ultCharge: (v) => `+${Math.round(v * 100)}% ultimate charge rate`, ultArea: (v) => `+${Math.round(v * 100)}% ultimate area`, burnCh: (v) => `+${Math.round(v * 100)}% chance to burn`,
  freezeCh: (v) => `+${Math.round(v * 100)}% chance to freeze`, summonDmg: (v) => `+${Math.round(v * 100)}% summon damage`, dodge: (v) => `+${(v * 100).toFixed(1)}% dodge chance`,
  range: (v) => `+${Math.round(v * 100)}% attack range`, pierce: (v) => `+${v} projectile pierce`, projCount: (v) => `+${v} projectile`, area: (v) => `+${Math.round(v * 100)}% area`, regen: (v) => `+${v} HP regeneration/s`,
};
// ONE TALENT TREE PER HERO (build 12). Five columns: the class line's three paths, Active and Ultimate.
// Five rows: each row opens when the hero first reaches that class tier (row 1 = basic class ... row 5 = Mythic).
// The ♛ capstone always grows the passive of the class you are playing. Talents are stored once per hero
// (Save.data.talents) and never stack across classes.
const TALENT_ROW_LEVEL = [1, 5, 12, 22, 35];      // hero level needed per row
const TALENT_ROW_COST = [1, 1, 1, 2, 3];          // skill points per rank
const ROW5 = {                                     // the top node of each column
  act: ['abilityDmg', 0.12, 3, 'crown', 'Ability Apex'], ult: ['ultCharge', 0.12, 3, 'crown', 'Ultimate Apex'],
};
const _treeCache = {};
function treeBranches(arch) {
  const P = CLASS_PATHS[arch];
  return [
    { id: 'off', name: P.off.name, color: P.off.color, desc: P.off.desc },
    { id: 'def', name: P.def.name, color: P.def.color, desc: P.def.desc },
    { id: 'com', name: P.com.name, color: P.com.color, desc: P.com.desc },
    { id: 'act', name: 'Active', color: '#a070ff', desc: 'Your E ability.' },
    { id: 'ult', name: 'Ultimate', color: '#ffd84a', desc: 'Your Q ultimate.' },
  ];
}
// the hero's talent tree, seen through the class being played (only the capstone and the ability names change)
function getSkillTree(classId) {
  if (_treeCache[classId]) return _treeCache[classId];
  const C = CLASSES[classId], arch = C.arch, SP = SKILL_PATHS[arch];
  const act = ABILITIES[C.active].name, ult = ABILITIES[C.ult].name;
  const cap = passiveCapstone(C), capPath = PASSIVE_PATH[Object.keys((C.passive && C.passive.flags) || {})[0]] || 'off';
  const branches = treeBranches(arch), nodes = [];
  const fmtNode = (stat, v) => (SLOT_DESC[stat] || ((x) => `+${x} ${stat}`))(v);
  branches.forEach((b, bi) => {
    for (let i = 1; i <= 5; i++) {
      const slot = b.id + i, base = { id: slot, slot, branch: b.id, bi, row: i - 1, tierReq: i, cost: TALENT_ROW_COST[i - 1], req: i > 1 ? { node: b.id + (i - 1), lvl: 2 } : null, reqLevel: TALENT_ROW_LEVEL[i - 1] };
      let n;
      if (SP[b.id] && i <= 4) {
        const [nm, stat, val, max, icon] = SP[b.id][i - 1];
        n = Object.assign(base, { name: nm, stat, val, max, icon, desc: fmtNode(stat, val) });
      } else if (SP[b.id]) {
        // row 5 of a path: its mastery, three times the first node's value per rank
        const [nm, stat, val, , icon] = SP[b.id][0], v = FLAT_TALENT.has(stat) ? val : +(val * 3).toFixed(4);
        n = Object.assign(base, { name: `${b.name} Mastery`, stat, val: v, max: 3, icon, desc: fmtNode(stat, v) });
      } else if (i <= 4) {
        const [stat, val, max, icon] = SLOT_FX[slot];
        const names = b.id === 'act' ? [`Empowered ${act}`, `Swift ${act}`, `Expansive ${act}`, `${act} Mastery`] : [`${ult}: Power`, `${ult}: Momentum`, `${ult}: Reach`, `${ult}: Apex`];
        n = Object.assign(base, { name: names[i - 1], stat, val, max, icon, desc: fmtNode(stat, val) });
      } else {
        const [stat, val, max, icon, nm] = ROW5[b.id];
        n = Object.assign(base, { name: nm, stat, val, max, icon, desc: fmtNode(stat, val) });
      }
      nodes.push(n);
    }
  });
  // ♛ capstone of the CURRENT class's passive: sits on top of its path, needs that path's row 2
  {
    const [name, kind, key, val, max, desc] = cap, bi = branches.findIndex((b) => b.id === capPath);
    nodes.push({ id: 'cap', slot: 'cap', branch: capPath, bi, row: 5, tierReq: 1, cost: 2, req: { node: capPath + '2', lvl: 2 }, reqLevel: 10,
      name, stat: kind === 'mod' ? key : null, flag: kind !== 'mod' ? key : null, flagKind: kind, val, max, icon: 'crown', desc, capstone: true });
  }
  return (_treeCache[classId] = { classId, nodes, branches, byId: Object.fromEntries(nodes.map((n) => [n.id, n])) });
}
const FLAT_TALENT = new Set(['pierce', 'projCount', 'armor', 'regen']);
// highest class tier the hero has reached in its line (opens talent rows)
function heroTierReached() { const d = Save.data; return Math.max(1, ...d.unlockedClasses.map((c) => (CLASSES[c] ? CLASSES[c].tier : 1))); }
