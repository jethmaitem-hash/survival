'use strict';
// =====================================================================
// SKILL TREES — every class has its own tree with five branches:
// Offensive, Defensive, Combat, Active Ability, Ultimate Ability.
// Trees of the whole evolution lineage stack (an evolved class keeps
// the bonuses you invested in its ancestors' trees).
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
// class twists replace certain slots with specialised stats
const TWISTS = {
  warrior: { com3: ['rage', 0.12, 3] }, knight: { def4: ['dr', 0.03, 3] }, berserker: { com1: ['lifesteal', 0.015, 5] },
  archer: { off4: ['range', 0.06, 5] }, ranger: { com3: ['pierce', 1, 2] }, beastmaster: { com3: ['summonDmg', 0.12, 3] },
  mage: { com3: ['area', 0.06, 3] }, elementalist: { com3: ['burnCh', 0.05, 3], com4: ['freezeCh', 0.04, 3] }, necromancer: { com3: ['summonDmg', 0.15, 3] },
  assassin: { def2: ['dodge', 0.025, 5] }, shadowblade: { com3: ['critDmg', 0.15, 3] }, ninja: { def2: ['dodge', 0.03, 5], com3: ['projCount', 1, 1] },
  paladin: { com4: ['regen', 1, 3] }, guardian: { com3: ['armor', 8, 3] }, warlord: { com3: ['atkPct', 0.06, 3] }, bloodreaver: { com3: ['lifesteal', 0.02, 3] },
  sniper: { off4: ['critDmg', 0.15, 5] }, windarcher: { com3: ['projCount', 1, 1] }, spiritkeeper: { com3: ['summonDmg', 0.15, 3] }, wildlord: { com3: ['summonDmg', 0.18, 3] },
  archmage: { com3: ['area', 0.08, 3] }, stormcaller: { com3: ['atkSpd', 0.06, 3] }, lich: { com3: ['freezeCh', 0.05, 3] }, deathsummoner: { com3: ['summonDmg', 0.2, 3] },
  phantom: { def2: ['dodge', 0.03, 5] }, nightstalker: { com3: ['critDmg', 0.2, 3] }, bladedancer: { com3: ['atkSpd', 0.07, 3] }, shadowmaster: { com3: ['summonDmg', 0.15, 3] },
  divinechampion: { com4: ['regen', 2, 3] }, dragonknight: { com3: ['burnCh', 0.07, 3] }, demonslayer: { com3: ['critDmg', 0.2, 3] }, celestialarchmage: { com3: ['area', 0.1, 3] },
  voidassassin: { com3: ['critDmg', 0.25, 3] }, spiritmonarch: { com3: ['summonDmg', 0.25, 3] }, deathsovereign: { com3: ['summonDmg', 0.25, 3] }, stormemperor: { com3: ['atkSpd', 0.08, 3] },
  godemperor: { com4: ['regen', 3, 3] }, dragonsovereign: { com3: ['burnCh', 0.08, 3] }, cosmicoverlord: { com3: ['area', 0.12, 3] }, eternalshadow: { com3: ['critDmg', 0.3, 3] },
};
// handcrafted names for the four basic trees
const BASE_NAMES = {
  warrior: { off1: 'Sword Mastery', off2: 'Heavy Strike', off3: 'Critical Slash', off4: 'Whirlwind Attack', def1: 'Iron Skin', def2: 'Shield Mastery', def3: 'Damage Reduction', def4: 'Last Stand', com1: 'Life Steal', com2: 'Execution', com3: 'Combat Rage', com4: 'Berserker Mode' },
  archer: { off1: 'Archery', off2: 'Keen Eye', off3: 'Vital Shot', off4: 'Far Sight', def1: 'Endurance', def2: 'Leather Craft', def3: 'Evasive Stance', def4: 'Second Wind', com1: 'Hunter\'s Feast', com2: 'Mercy Shot', com3: 'Adrenaline', com4: 'Trophy Hunter' },
  mage: { off1: 'Spell Power', off2: 'Focus', off3: 'Overload', off4: 'Quick Cast', def1: 'Arcane Vitality', def2: 'Mana Shield', def3: 'Warding', def4: 'Last Rites', com1: 'Siphon Mana', com2: 'Disintegrate', com3: 'Widen Spells', com4: 'Soul Echo' },
  assassin: { off1: 'Blade Mastery', off2: 'Precision', off3: 'Lethality', off4: 'Flurry', def1: 'Toughness', def2: 'Evasion', def3: 'Slippery', def4: 'Escape Artist', com1: 'Bloodletting', com2: 'Assassinate', com3: 'Killing Spree', com4: 'Reaper\'s Due' },
};
const SLOT_DESC = {
  atkPct: (v) => `+${Math.round(v * 100)}% damage`, crit: (v) => `+${Math.round(v * 100)}% critical chance`, critDmg: (v) => `+${Math.round(v * 100)}% critical damage`,
  atkSpd: (v) => `+${Math.round(v * 100)}% attack speed`, hpPct: (v) => `+${Math.round(v * 100)}% maximum HP`, armor: (v) => `+${v} armor`, dr: (v) => `+${Math.round(v * 100)}% damage reduction`,
  lastStand: (v) => `Take ${Math.round(v * 100)}% less damage while below 35% HP`, lifesteal: (v) => `+${(v * 100).toFixed(1)}% life steal`, execute: (v) => `+${Math.round(v * 100)}% damage to enemies below 30% HP`,
  rage: (v) => `Up to +${Math.round(v * 100)}% damage as HP drops`, onKillHeal: (v) => `Heal ${(v * 100).toFixed(1)}% max HP per kill`, abilityDmg: (v) => `+${Math.round(v * 100)}% active ability damage`,
  abilityCdr: (v) => `-${Math.round(v * 100)}% active ability cooldown`, abilityArea: (v) => `+${Math.round(v * 100)}% active ability area`, ultDmg: (v) => `+${Math.round(v * 100)}% ultimate damage`,
  ultCharge: (v) => `+${Math.round(v * 100)}% ultimate charge rate`, ultArea: (v) => `+${Math.round(v * 100)}% ultimate area`, burnCh: (v) => `+${Math.round(v * 100)}% chance to burn`,
  freezeCh: (v) => `+${Math.round(v * 100)}% chance to freeze`, summonDmg: (v) => `+${Math.round(v * 100)}% summon damage`, dodge: (v) => `+${(v * 100).toFixed(1)}% dodge chance`,
  range: (v) => `+${Math.round(v * 100)}% attack range`, pierce: (v) => `+${v} projectile pierce`, projCount: (v) => `+${v} projectile`, area: (v) => `+${Math.round(v * 100)}% area`, regen: (v) => `+${v} HP regeneration/s`,
};
const TIER_FACTOR = [1, 1, 1.2, 1.45, 1.75, 2.1];
const _treeCache = {};
function getSkillTree(classId) {
  if (_treeCache[classId]) return _treeCache[classId];
  const C = CLASSES[classId], tf = TIER_FACTOR[C.tier], tw = TWISTS[classId] || {};
  const act = ABILITIES[C.active].name, ult = ABILITIES[C.ult].name, w = C.theme.w, e = C.theme.e;
  const gen = {
    off1: `${w} Mastery`, off2: `${e} Precision`, off3: `Critical ${w}`, off4: `${e} Fury`,
    def1: `${e} Vitality`, def2: `${e} Plating`, def3: 'Fortitude', def4: 'Last Stand',
    com1: `Blood ${w}`, com2: 'Execution', com3: `${e} Rage`, com4: 'Soul Feast',
  };
  const names = Object.assign(gen, BASE_NAMES[classId] || {}, {
    act1: `Empowered ${act}`, act2: `Swift ${act}`, act3: `Expansive ${act}`, act4: `${act} Mastery`,
    ult1: `${ult}: Power`, ult2: `${ult}: Momentum`, ult3: `${ult}: Reach`, ult4: `${ult}: Apex`,
  });
  const nodes = [];
  BRANCHES.forEach((b, bi) => {
    for (let i = 1; i <= 4; i++) {
      const slot = b.id + i;
      let [stat, val, max, icon] = SLOT_FX[slot];
      if (tw[slot]) { [stat, val, max] = tw[slot]; icon = STAT_ICON[stat] || icon; }
      const flat = stat === 'pierce' || stat === 'projCount';
      const v = flat ? val : +(val * tf).toFixed(stat === 'armor' || stat === 'regen' ? 0 : 4);
      nodes.push({
        id: slot, slot, branch: b.id, bi, row: i - 1, name: names[slot], stat, val: v, max, icon,
        cost: C.tier >= 4 ? 2 : 1,
        req: i > 1 ? { node: b.id + (i - 1), lvl: 2 } : null,
        reqLevel: [1, 4, 9, 15][i - 1] + (C.tier - 1) * 6,
        desc: (SLOT_DESC[stat] || ((x) => `+${x} ${stat}`))(v),
      });
    }
  });
  return (_treeCache[classId] = { classId, nodes, byId: Object.fromEntries(nodes.map((n) => [n.id, n])) });
}
