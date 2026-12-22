'use strict';
// =====================================================================
// CLASS KITS — the single source of truth for class-unique progression.
//
// Every class line (warrior / archer / mage / assassin) has THREE PATHS.
// The same three paths drive all three progression systems:
//   1. In-run upgrades (level-up cards)      → RUN_CARDS
//   2. The permanent skill tree               → SKILL_PATHS (branches off/def/com)
//   3. Equipment affixes, uniques and sets    → equipment.js reads CLASS_PATHS
//
// In-run hierarchy (per path):
//   Tier I   Basics      always available; value scales with card rarity
//   Tier II  Techniques  needs an Advanced (tier 2+) class AND 3 ranks of
//                        Tier I cards in the same path. Mechanics that feed
//                        the class passive, active ability or ultimate.
//   Tier III Keystones   needs an Elite (tier 3+) class AND 2 ranks of Tier II
//                        cards in the same path. One pick each, build-defining.
//   Specialization       cards owned by one Advanced branch (knight, ninja...),
//                        offered while your current class descends from it.
//   Spoils               the class's own XP / coin / pickup cards.
// Nothing here is shared between class lines: a warrior never sees a bow card.
// =====================================================================
const CARD_TIER_NAMES = ['', 'Tier I · Basic', 'Tier II · Technique', 'Tier III · Keystone'];
const CLASS_PATHS = {
  warrior: {
    off: { name: 'Steel', color: '#ff7a5a', icon: 'atk', desc: 'Sword damage and Heavy Strike shockwaves.' },
    def: { name: 'Bulwark', color: '#5aa0ff', icon: 'armor', desc: 'Armor, blocking and Shield Charge.' },
    com: { name: 'Fury', color: '#ff4060', icon: 'lifesteal', desc: 'Rage, life steal and Whirlwind.' },
  },
  archer: {
    off: { name: 'Marksman', color: '#ffd060', icon: 'crit', desc: 'Critical shots, pierce and long range.' },
    def: { name: 'Wild', color: '#70e090', icon: 'speed', desc: 'Mobility, evasion and the hunt.' },
    com: { name: 'Volley', color: '#60c0ff', icon: 'proj', desc: 'Attack speed, multishot and arrow rains.' },
  },
  mage: {
    off: { name: 'Arcane', color: '#b070ff', icon: 'expl', desc: 'Spell power, blasts and Arcane Echo.' },
    def: { name: 'Ether', color: '#60d0ff', icon: 'cdr', desc: 'Cooldowns, ultimate charge and mana shields.' },
    com: { name: 'Elements', color: '#ff8040', icon: 'burn', desc: 'Burn, freeze, chain and storm.' },
  },
  assassin: {
    off: { name: 'Lethality', color: '#ff5060', icon: 'critDmg', desc: 'Crits, executions and Death Mark.' },
    def: { name: 'Shadow', color: '#a070ff', icon: 'dodge', desc: 'Dodge, dashes and backstabs.' },
    com: { name: 'Venom', color: '#70e040', icon: 'poison', desc: 'Poison, bleeding and blade flurries.' },
  },
};
const PATH_IDS = ['off', 'def', 'com'];

// --- card helpers -----------------------------------------------------
// t1(id, path, name, icon, stat, val, max, label, opts)
const t1 = (id, path, name, icon, stat, val, max, label, o = {}) => Object.assign({ id, path, tier: 1, name, icon, stat, val, max, label, fmt: o.flat ? 'flat' : 'pct' }, o);
// t2/t3(id, path, name, icon, max, text, effects)
const t2 = (id, path, name, icon, max, text, fx) => Object.assign({ id, path, tier: 2, name, icon, max, text }, fx);
const t3 = (id, path, name, icon, text, fx) => Object.assign({ id, path, tier: 3, name, icon, max: 1, text }, fx);

const RUN_CARDS = {
  warrior: [
    // Steel — the sword and the Heavy Strike
    t1('w_edge', 'off', 'Tempered Edge', 'atk', 'atkPct', 0.18, 8, 'Damage', { key: 'dmg', lb: true }),
    t1('w_tempo', 'off', 'Battle Tempo', 'atkSpd', 'atkSpd', 0.1, 6, 'Attack speed', { key: 'atkspd' }),
    t1('w_crush', 'off', 'Crushing Blows', 'critDmg', 'critDmg', 0.25, 6, 'Critical damage', { key: 'critdmg', lb: true }),
    t1('w_reach', 'off', 'Long Cleave', 'range', 'range', 0.12, 4, 'Sword reach'),
    t2('w_shatter', 'off', 'Shattering Strike', 'expl', 1, 'Heavy Strike every 3rd swing · +25% shockwave damage', { flagsMin: { heavyEvery: 3 }, mods: { explDmg: 0.25 } }),
    t2('w_execute', 'off', 'Executioner', 'execute', 2, '+20% damage to enemies below 30% HP', { mods: { execute: 0.2 } }),
    t3('w_titan', 'off', "Titan's Edge", 'crown', 'Heavy Strike every 2nd swing · +50% critical damage', { flagsMin: { heavyEvery: 2 }, mods: { critDmg: 0.5 } }),
    // Bulwark — armor, blocks and Shield Charge
    t1('w_iron', 'def', 'Iron Skin', 'hp', 'hpPct', 0.2, 8, 'Maximum HP', { key: 'maxhp', heal: true, lb: true }),
    t1('w_plate', 'def', 'Plate Armor', 'armor', 'armorPct', 0.1, 6, 'Armor', { key: 'armor', extra: { armor: 6 } }),
    t1('w_resolve', 'def', 'Resolve', 'resist', 'resist', 0.1, 4, 'Elemental resistance'),
    t1('w_guard', 'def', 'Guard Stance', 'shield', 'dr', 0.025, 4, 'Damage reduction'),
    t2('w_block', 'def', 'Shield Mastery', 'armor', 2, '+8% chance to block a hit completely', { flagsAdd: { block: 0.08 } }),
    t2('w_bash', 'def', 'Shield Bash', 'ability', 3, 'Active ability: +30% damage · -8% cooldown', { mods: { abilityDmg: 0.3, abilityCdr: 0.08 } }),
    t3('w_fortress', 'def', 'Unbreakable', 'crown', 'Take 30% less damage below 35% HP · reflect 50% · +10% block', { mods: { lastStand: 0.3, thorns: 0.5 }, flagsAdd: { block: 0.1 } }),
    // Fury — rage, sustain and Whirlwind
    t1('w_blood', 'com', 'Bloodthirst', 'lifesteal', 'lifesteal', 0.025, 5, 'Life steal'),
    t1('w_wind', 'com', 'Second Wind', 'regen', 'regen', 1.5, 6, 'HP regeneration/s', { flat: true, lb: true }),
    t1('w_stride', 'com', 'War Stride', 'speed', 'speedPct', 0.08, 4, 'Movement speed'),
    t1('w_momentum', 'com', 'Momentum', 'ult', 'ultCharge', 0.18, 4, 'Ultimate charge rate'),
    t2('w_rage', 'com', 'Berserk Blood', 'atk', 2, 'Up to +15% damage as your HP drops', { mods: { rage: 0.15 } }),
    t2('w_whirl', 'com', 'Whirlwind Mastery', 'ult', 3, 'Ultimate: +30% damage · +12% area', { mods: { ultDmg: 0.3, ultArea: 0.12 } }),
    t3('w_undying', 'com', 'Undying Rage', 'crown', 'Revive once with 45% HP · heal 0.6% max HP per kill', { flagsAdd: { revive: 1 }, mods: { onKillHeal: 0.006 } }),
  ],
  archer: [
    // Marksman
    t1('a_keen', 'off', 'Keen Eye', 'crit', 'crit', 0.05, 8, 'Critical chance', { key: 'crit' }),
    t1('a_vital', 'off', 'Vital Shot', 'critDmg', 'critDmg', 0.25, 6, 'Critical damage', { lb: true }),
    t1('a_draw', 'off', 'Heavy Draw', 'atk', 'atkPct', 0.18, 8, 'Damage', { key: 'dmg', lb: true }),
    t1('a_bodkin', 'off', 'Bodkin Points', 'pierce', 'pierce', 1, 3, 'Arrow pierce', { flat: true }),
    t2('a_pierce', 'off', 'Piercing Volley', 'pierce', 1, 'Every 3rd arrow pierces everything for double damage', { flagsMin: { pierceEvery: 3 } }),
    t2('a_deadeye', 'off', 'Deadeye', 'range', 2, '+25% damage to distant targets · +5% crit chance', { flagsAdd: { farBonus: 0.25 }, mods: { crit: 0.05 } }),
    t3('a_true', 'off', 'True Shot', 'crown', 'Every 2nd arrow pierces everything · +60% critical damage', { flagsMin: { pierceEvery: 2 }, mods: { critDmg: 0.6 } }),
    // Wild
    t1('a_fleet', 'def', 'Fleet Foot', 'speed', 'speedPct', 0.08, 5, 'Movement speed'),
    t1('a_tumble', 'def', 'Tumble', 'dash', 'dashCd', 0.1, 4, 'Dash cooldown reduction'),
    t1('a_hide', 'def', "Hunter's Hide", 'hp', 'hpPct', 0.15, 6, 'Maximum HP', { key: 'maxhp', heal: true, extra: { dodge: 0.015 }, lb: true }),
    t1('a_forage', 'def', 'Forager', 'regen', 'regen', 1, 4, 'HP regeneration/s', { flat: true, extra: { pickupPct: 0.1 } }),
    t2('a_dancer', 'def', 'Wind Dancer', 'dodge', 2, '+6% dodge · +6% movement speed', { mods: { dodge: 0.06, speedPct: 0.06 } }),
    t2('a_instinct', 'def', "Hunter's Instinct", 'crit', 2, '+20% damage to elites and bosses', { flagsAdd: { eliteBonus: 0.2 } }),
    t3('a_phantom', 'def', 'Phantom Step', 'crown', 'Dodging releases a spirit burst · -20% dash cooldown · +5% dodge', { flagsSet: { dodgeBurst: true }, mods: { dashCd: 0.2, dodge: 0.05 } }),
    // Volley
    t1('a_quick', 'com', 'Quick Draw', 'atkSpd', 'atkSpd', 0.12, 8, 'Attack speed', { key: 'atkspd' }),
    t1('a_split', 'com', 'Split Shot', 'proj', 'projCount', 1, 3, 'Arrows per shot', { key: 'proj', flat: true }),
    t1('a_longbow', 'com', 'Longbow', 'range', 'range', 0.15, 5, 'Range'),
    t1('a_rain', 'com', 'Rain Caller', 'ability', 'abilityDmg', 0.2, 4, 'Active ability damage', { extra: { abilityCdr: 0.05 } }),
    t2('a_barrage', 'com', 'Barrage', 'ult', 3, 'Ultimate: +30% damage · +15% charge rate', { mods: { ultDmg: 0.3, ultCharge: 0.15 } }),
    t2('a_hail', 'com', 'Hailstorm', 'area', 2, 'Active ability: +20% area · +20% damage', { mods: { abilityArea: 0.2, abilityDmg: 0.2 } }),
    t3('a_storm', 'com', 'Arrow Storm', 'crown', '+2 arrows per shot · +15% attack speed', { mods: { projCount: 2, atkSpd: 0.15 } }),
  ],
  mage: [
    // Arcane
    t1('m_power', 'off', 'Spell Power', 'atk', 'atkPct', 0.18, 8, 'Spell damage', { key: 'dmg', lb: true }),
    t1('m_over', 'off', 'Overcharge', 'critDmg', 'critDmg', 0.25, 6, 'Critical damage', { key: 'critdmg' }),
    t1('m_volatile', 'off', 'Volatile Magic', 'expl', 'explDmg', 0.25, 6, 'Blast damage', { key: 'expldmg', lb: true }),
    t1('m_wide', 'off', 'Wide Blast', 'explRad', 'explRad', 0.2, 5, 'Blast radius', { key: 'explrad', extra: { area: 0.04 } }),
    t2('m_echo', 'off', 'Arcane Echo', 'expl', 1, 'Every 4th spell echoes · +10% spell damage', { flagsMin: { echoEvery: 4 }, mods: { atkPct: 0.1 } }),
    t2('m_quick', 'off', 'Quick Cast', 'atkSpd', 3, '+12% casting speed', { mods: { atkSpd: 0.12 }, key: 'atkspd' }),
    t3('m_astral', 'off', 'Astral Resonance', 'crown', 'Every 3rd spell echoes · +30% blast radius', { flagsMin: { echoEvery: 3 }, mods: { explRad: 0.3 } }),
    // Ether
    t1('m_focus', 'def', 'Focus', 'cdr', 'abilityCdr', 0.07, 5, 'Ability cooldown reduction'),
    t1('m_flow', 'def', 'Mana Flow', 'ult', 'ultCharge', 0.18, 5, 'Ultimate charge rate'),
    t1('m_shield', 'def', 'Mana Shield', 'shield', 'shieldPct', 0.18, 5, 'Shield (of max HP)'),
    t1('m_vital', 'def', 'Arcane Vitality', 'hp', 'hpPct', 0.18, 6, 'Maximum HP', { key: 'maxhp', heal: true, lb: true }),
    t2('m_empower', 'def', 'Empowered Spells', 'ability', 3, 'Active ability: +30% damage · +10% area', { mods: { abilityDmg: 0.3, abilityArea: 0.1 } }),
    t2('m_cata', 'def', 'Cataclysm', 'ult', 3, 'Ultimate: +35% damage · +12% area', { mods: { ultDmg: 0.35, ultArea: 0.12 } }),
    t3('m_time', 'def', 'Time Warp', 'crown', '-20% ability cooldown · +30% ultimate charge · +30% shield', { mods: { abilityCdr: 0.2, ultCharge: 0.3, shieldPct: 0.3 } }),
    // Elements
    t1('m_ignite', 'com', 'Ignite', 'burn', 'burnCh', 0.08, 5, 'Burn chance'),
    t1('m_frost', 'com', 'Frostbite', 'freeze', 'freezeCh', 0.05, 5, 'Freeze chance'),
    t1('m_ward', 'com', 'Elemental Ward', 'resist', 'resist', 0.12, 4, 'Elemental resistance'),
    t1('m_reach', 'com', 'Arcane Reach', 'area', 'area', 0.08, 4, 'Spell area'),
    t2('m_chain', 'com', 'Chain Lightning', 'expl', 2, '8% chance on hit to chain lightning', { flagsAdd: { chainOnHit: 0.08 } }),
    t2('m_storm', 'com', 'Storm Touch', 'ult', 2, '5% chance on attack hit to call a lightning strike', { flagsAdd: { strikeChance: 0.05 } }),
    t3('m_prime', 'com', 'Primal Storm', 'crown', '+15% chain lightning · +8% lightning strikes · +10% burn chance', { flagsAdd: { chainOnHit: 0.15, strikeChance: 0.08 }, mods: { burnCh: 0.1 } }),
  ],
  assassin: [
    // Lethality
    t1('s_prec', 'off', 'Precision', 'crit', 'crit', 0.05, 8, 'Critical chance', { key: 'crit' }),
    t1('s_leth', 'off', 'Lethality', 'critDmg', 'critDmg', 0.3, 6, 'Critical damage', { lb: true }),
    t1('s_edge', 'off', 'Sharpened Edge', 'atk', 'atkPct', 0.16, 8, 'Damage', { key: 'dmg', lb: true }),
    t1('s_flurry', 'off', 'Flurry', 'atkSpd', 'atkSpd', 0.12, 6, 'Attack speed', { key: 'atkspd' }),
    t2('s_assassinate', 'off', 'Assassinate', 'execute', 2, '+25% damage to enemies below 30% HP', { mods: { execute: 0.25 } }),
    t2('s_mark', 'off', 'Death Mark', 'ult', 3, 'Ultimate: +30% damage · +15% charge rate', { mods: { ultDmg: 0.3, ultCharge: 0.15 } }),
    t3('s_reaper', 'off', 'Reaper', 'crown', '+40% damage to enemies below 30% HP · +50% critical damage', { mods: { execute: 0.4, critDmg: 0.5 } }),
    // Shadow
    t1('s_evade', 'def', 'Evasion', 'dodge', 'dodge', 0.04, 5, 'Dodge chance', { key: 'dodge' }),
    t1('s_step', 'def', 'Shadow Step', 'dash', 'dashCd', 0.12, 4, 'Dash cooldown reduction'),
    t1('s_long', 'def', 'Long Shadow', 'dashDist', 'dashDist', 0.2, 3, 'Dash distance'),
    t1('s_swift', 'def', 'Swiftness', 'speed', 'speedPct', 0.08, 5, 'Movement speed'),
    t2('s_backstab', 'def', 'Backstab', 'crit', 2, '+1 guaranteed critical hit after each dash', { flagsAdd: { dashCrit: 1 } }),
    t2('s_ethereal', 'def', 'Ethereal', 'dodge', 1, 'Dodging releases a spirit burst · +3% dodge', { flagsSet: { dodgeBurst: true }, mods: { dodge: 0.03 } }),
    t3('s_void', 'def', 'Void Walk', 'crown', 'Dashes tear damaging rifts · +2 crits after dash · -20% dash cooldown', { flagsSet: { dashRift: true }, flagsAdd: { dashCrit: 2 }, mods: { dashCd: 0.2 } }),
    // Venom
    t1('s_venom', 'com', 'Venom', 'poison', 'poisonCh', 0.08, 5, 'Poison chance', { key: 'poison' }),
    t1('s_fan', 'com', 'Fan of Knives', 'proj', 'projCount', 1, 3, 'Blades per throw', { key: 'proj', flat: true }),
    t1('s_letting', 'com', 'Bloodletting', 'lifesteal', 'lifesteal', 0.025, 5, 'Life steal'),
    t1('s_tough', 'com', 'Toughness', 'hp', 'hpPct', 0.15, 6, 'Maximum HP', { key: 'maxhp', heal: true, lb: true }),
    t2('s_bleed', 'com', 'Hemorrhage', 'poison', 1, 'Critical hits make enemies bleed · +5% poison chance', { flagsSet: { critBleed: true }, mods: { poisonCh: 0.05 } }),
    t2('s_toxin', 'com', 'Toxic Blades', 'ability', 3, 'Active ability: +30% damage · -6% cooldown', { mods: { abilityDmg: 0.3, abilityCdr: 0.06 } }),
    t3('s_plague', 'com', 'Plague Lord', 'crown', '+20% poison chance · crits bleed · +15% attack speed', { mods: { poisonCh: 0.2, atkSpd: 0.15 }, flagsSet: { critBleed: true } }),
  ],
};
// Specializations: owned by one Advanced branch; offered while your class descends from it.
const sp = (id, branch, path, name, icon, max, text, fx) => Object.assign({ id, branch, path, tier: 'spec', name, icon, max, text }, fx);
const BRANCH_CARDS = [
  sp('k_aegis', 'knight', 'def', 'Aegis', 'shield', 3, '+20% shield of max HP', { mods: { shieldPct: 0.2 } }),
  sp('k_vow', 'knight', 'def', 'Holy Vow', 'heal', 2, 'Hits have a 5% chance to heal 2% HP', { flagsAdd: { holyHeal: 0.05 } }),
  sp('b_frenzy', 'berserker', 'com', 'Frenzy', 'atkSpd', 3, '+12% attack speed · up to +5% damage at low HP', { mods: { atkSpd: 0.12, rage: 0.05 } }),
  sp('b_carnage', 'berserker', 'com', 'Carnage', 'heal', 3, '+10% damage · heal 0.4% max HP per kill', { mods: { atkPct: 0.1, onKillHeal: 0.004 } }),
  sp('r_eagle', 'ranger', 'off', 'Eagle Eye', 'range', 2, '+20% damage to distant targets · +10% range', { flagsAdd: { farBonus: 0.2 }, mods: { range: 0.1 } }),
  sp('r_mark', 'ranger', 'off', "Hunter's Mark", 'crit', 2, '+25% damage to elites and bosses', { flagsAdd: { eliteBonus: 0.25 } }),
  sp('bm_pack', 'beastmaster', 'def', 'Pack Tactics', 'spirit', 3, '+30% companion damage', { mods: { summonDmg: 0.3 } }),
  sp('bm_bond', 'beastmaster', 'def', 'Feral Bond', 'lifesteal', 2, '+2% life steal · +5% movement speed', { mods: { lifesteal: 0.02, speedPct: 0.05 } }),
  sp('el_conduct', 'elementalist', 'com', 'Conduction', 'expl', 2, '8% chance on hit to chain lightning', { flagsAdd: { chainOnHit: 0.08 } }),
  sp('el_flux', 'elementalist', 'com', 'Elemental Flux', 'burn', 3, '+8% burn chance · +5% freeze chance', { mods: { burnCh: 0.08, freezeCh: 0.05 } }),
  sp('nc_harvest', 'necromancer', 'com', 'Grave Harvest', 'spirit', 2, '+5% chance on kill to raise a skeleton', { flagsAdd: { summonOnKill: 0.05 } }),
  sp('nc_lord', 'necromancer', 'com', 'Bone Lord', 'spirit', 3, '+35% summon damage', { mods: { summonDmg: 0.35 } }),
  sp('sb_hemo', 'shadowblade', 'off', 'Shadow Edge', 'critDmg', 3, '+25% critical damage · crits bleed', { mods: { critDmg: 0.25 }, flagsSet: { critBleed: true } }),
  sp('sb_cut', 'shadowblade', 'off', 'Phantom Cut', 'ability', 2, 'Active ability: +30% damage · +10% area', { mods: { abilityDmg: 0.3, abilityArea: 0.1 } }),
  sp('nj_storm', 'ninja', 'com', 'Shuriken Storm', 'proj', 2, '+1 blade per throw · +8% attack speed', { mods: { projCount: 1, atkSpd: 0.08 } }),
  sp('nj_smoke', 'ninja', 'def', 'Smoke Veil', 'dodge', 3, '+4% dodge · -10% dash cooldown', { mods: { dodge: 0.04, dashCd: 0.1 } }),
];
// Spoils: each class line's own utility cards
const SPOILS = {
  warrior: [['Plunder', 'goldMult', 0.2, 'Coin gain', 'gold'], ['Veteran', 'xpMult', 0.15, 'XP gain', 'xp'], ['War Banner', 'pickupPct', 0.25, 'Pickup range', 'pickup']],
  archer: [['Scavenger', 'goldMult', 0.2, 'Coin gain', 'gold'], ['Tracker', 'xpMult', 0.15, 'XP gain', 'xp'], ['Keen Senses', 'pickupPct', 0.25, 'Pickup range', 'pickup']],
  mage: [['Alchemy', 'goldMult', 0.2, 'Coin gain', 'gold'], ['Insight', 'xpMult', 0.15, 'XP gain', 'xp'], ['Telekinesis', 'pickupPct', 0.25, 'Pickup range', 'pickup']],
  assassin: [['Pickpocket', 'goldMult', 0.2, 'Coin gain', 'gold'], ['Cunning', 'xpMult', 0.15, 'XP gain', 'xp'], ['Quick Hands', 'pickupPct', 0.25, 'Pickup range', 'pickup']],
};
for (const a in SPOILS) SPOILS[a].forEach(([name, stat, val, label, icon], i) => RUN_CARDS[a].push(t1(`${({ warrior: "w", archer: "a", mage: "m", assassin: "s" })[a]}_spoil${i}`, 'spoils', name, icon, stat, val, 5, label, { spoils: true, lb: stat !== 'pickupPct' })));

const CARD_BY_ID = {};
for (const a in RUN_CARDS) for (const c of RUN_CARDS[a]) { c.arch = a; CARD_BY_ID[c.id] = c; }
for (const c of BRANCH_CARDS) { c.arch = CLASSES[c.branch].arch; CARD_BY_ID[c.id] = c; }
const CARD_RARITY_MULT = { common: 1, rare: 1.5, epic: 2.2, legendary: 3.2 };
function cardValue(c, rarity) {
  if (c.fmt === 'flat' && (c.stat === 'projCount' || c.stat === 'pierce')) return rarity === 'legendary' ? 2 * c.val : c.val;
  return +(c.val * CARD_RARITY_MULT[rarity || 'common']).toFixed(3);
}
function cardText(c, rarity, mult = 1) {
  if (c.tier !== 1) return c.text;
  const v = cardValue(c, rarity) * mult;
  let s = c.fmt === 'pct' ? `${c.label} +${Math.round(v * 100)}%` : `${c.label} +${+v.toFixed(2)}`;
  if (c.extra) for (const k in c.extra) s += ' · ' + statText(k, c.extra[k] * CARD_RARITY_MULT[rarity || 'common'] * mult);
  return s;
}
function pathOf(arch, path) { return path === 'spoils' ? { name: 'Spoils', color: '#ffd84a' } : CLASS_PATHS[arch][path]; }
// the card (of your class line) that a weapon evolution needs, by recipe key
function cardForKey(arch, key) { return RUN_CARDS[arch].find((c) => c.key === key) || null; }

// =====================================================================
// SKILL TREE PATHS — branches off/def/com are the class line's paths.
// [name, stat, value per level, max level, icon]; row 3 is the path's
// signature node; row 4 (capstone) grows the CURRENT class's own passive.
// =====================================================================
const SKILL_PATHS = {
  warrior: {
    off: [['Sword Mastery', 'atkPct', 0.05, 5, 'atk'], ['Crushing Force', 'critDmg', 0.1, 5, 'critDmg'], ['Battle Tempo', 'atkSpd', 0.04, 5, 'atkSpd'], ['Shockwave', 'explDmg', 0.12, 3, 'expl']],
    def: [['Iron Skin', 'hpPct', 0.06, 5, 'hp'], ['Plate Mastery', 'armor', 4, 5, 'armor'], ['Fortitude', 'dr', 0.02, 5, 'shield'], ['Last Stand', 'lastStand', 0.08, 3, 'shield']],
    com: [['Bloodthirst', 'lifesteal', 0.01, 5, 'lifesteal'], ['Combat Rage', 'rage', 0.1, 3, 'atk'], ['War Stride', 'speedPct', 0.03, 5, 'speed'], ['Soul Feast', 'onKillHeal', 0.004, 3, 'heal']],
  },
  archer: {
    off: [['Archery', 'atkPct', 0.05, 5, 'atk'], ['Keen Eye', 'crit', 0.02, 5, 'crit'], ['Vital Shot', 'critDmg', 0.1, 5, 'critDmg'], ['Far Sight', 'range', 0.06, 3, 'range']],
    def: [['Endurance', 'hpPct', 0.05, 5, 'hp'], ['Evasive Stance', 'dodge', 0.02, 5, 'dodge'], ['Fleet Foot', 'speedPct', 0.03, 5, 'speed'], ['Tumble', 'dashCd', 0.06, 3, 'dash']],
    com: [['Quick Draw', 'atkSpd', 0.05, 5, 'atkSpd'], ['Adrenaline', 'lifesteal', 0.008, 5, 'lifesteal'], ['Mercy Shot', 'execute', 0.08, 3, 'execute'], ['Split Arrow', 'projCount', 1, 1, 'proj']],
  },
  mage: {
    off: [['Spell Power', 'atkPct', 0.05, 5, 'atk'], ['Overload', 'critDmg', 0.1, 5, 'critDmg'], ['Volatile Magic', 'explDmg', 0.08, 5, 'expl'], ['Wide Blast', 'explRad', 0.08, 3, 'explRad']],
    def: [['Arcane Vitality', 'hpPct', 0.06, 5, 'hp'], ['Mana Shield', 'shieldPct', 0.05, 5, 'shield'], ['Warding', 'resist', 0.04, 5, 'resist'], ['Spell Flow', 'cdr', 0.04, 3, 'cdr']],
    com: [['Ignition', 'burnCh', 0.03, 5, 'burn'], ['Frost Touch', 'freezeCh', 0.025, 5, 'freeze'], ['Widen Spells', 'area', 0.05, 5, 'area'], ['Siphon Mana', 'lifesteal', 0.008, 3, 'lifesteal']],
  },
  assassin: {
    off: [['Blade Mastery', 'atkPct', 0.05, 5, 'atk'], ['Precision', 'crit', 0.02, 5, 'crit'], ['Lethality', 'critDmg', 0.12, 5, 'critDmg'], ['Assassinate', 'execute', 0.08, 3, 'execute']],
    def: [['Toughness', 'hpPct', 0.05, 5, 'hp'], ['Evasion', 'dodge', 0.025, 5, 'dodge'], ['Shadow Step', 'dashCd', 0.05, 5, 'dash'], ['Long Shadow', 'dashDist', 0.08, 3, 'dashDist']],
    com: [['Venom', 'poisonCh', 0.03, 5, 'poison'], ['Flurry', 'atkSpd', 0.04, 5, 'atkSpd'], ['Bloodletting', 'lifesteal', 0.01, 5, 'lifesteal'], ['Killing Spree', 'onKillHeal', 0.003, 3, 'heal']],
  },
};
// Which path a class passive belongs to (its capstone replaces that path's row 4)
const PASSIVE_PATH = { heavyEvery: 'off', block: 'def', rage: 'com', pierceEvery: 'off', companion: 'def', echoEvery: 'off', elementCycle: 'com', summonOnKill: 'com', critBleed: 'off', dashCrit: 'def', holyHeal: 'def', thorns: 'def', warmonger: 'com', onKillHeal: 'com', farBonus: 'off', revive: 'def', dodgeBurst: 'def', execute: 'off', flow: 'com', eliteBonus: 'off', strikeChance: 'com', dashRift: 'def', slowImmune: 'def', burnImmune: 'def' };
// Capstone built from the current class's passive, so every class has its own top node.
// returns [name, kind, key, value, max, desc]  (kind 'flag' = adds to flags, 'mod' = stat, 'min' = lowers an "every Nth" counter)
function passiveCapstone(C) {
  const f = (C.passive && C.passive.flags) || {}, pn = C.passive ? C.passive.name : 'Mastery';
  const every = ['heavyEvery', 'pierceEvery', 'echoEvery'].find((k) => f[k]);
  if (every) return [`${pn}: Rhythm`, 'min', every, f[every] - 1, 1, `${pn} triggers every ${f[every] - 1} attacks instead of ${f[every]}`];
  const chanceKeys = { block: 'block chance', holyHeal: 'chance to heal on hit', summonOnKill: 'chance to raise a skeleton on kill', strikeChance: 'lightning strike chance', eliteBonus: 'damage to elites and bosses', farBonus: 'damage to distant targets', warmonger: 'Warmonger damage' };
  for (const k in chanceKeys) if (typeof f[k] === 'number') { const v = +(f[k] * 0.25).toFixed(3); return [`${pn} Mastery`, 'flag', k, v, 3, `+${Math.round(v * 100)}% ${chanceKeys[k]} per level`]; }
  const modKeys = { thorns: ['thorns', 'damage reflected'], onKillHeal: ['onKillHeal', 'max HP healed per kill'], execute: ['execute', 'damage to low-HP enemies'], rage: ['rage', 'maximum Rage damage'] };
  for (const k in modKeys) if (typeof f[k] === 'number') { const v = +(f[k] * 0.25).toFixed(4); return [`${pn} Mastery`, 'mod', modKeys[k][0], v, 3, `+${(v * 100).toFixed(1)}% ${modKeys[k][1]} per level`]; }
  if (f.dashCrit) return [`${pn}: Ambush`, 'flag', 'dashCrit', 1, 1, '+1 guaranteed critical hit after each dash'];
  if (f.companion) return [`${pn}: Bond`, 'mod', 'summonDmg', 0.12, 3, '+12% companion damage per level'];
  if (f.critBleed) return [`${pn}: Deep Cuts`, 'mod', 'critDmg', 0.1, 3, '+10% critical damage per level (crits bleed)'];
  if (f.elementCycle) return [`${pn}: Prism`, 'mod', 'area', 0.06, 3, '+6% spell area per level'];
  if (f.flow) return [`${pn}: Tempo`, 'mod', 'atkSpd', 0.05, 3, '+5% attack speed per level'];
  if (f.revive) return [`${pn}: Phylactery`, 'mod', 'hpPct', 0.08, 3, '+8% maximum HP per level'];
  if (f.dodgeBurst || f.dashRift) return [`${pn}: Veil`, 'mod', 'dodge', 0.02, 3, '+2% dodge per level'];
  return [`${pn} Mastery`, 'mod', 'atkPct', 0.06, 3, '+6% damage per level'];
}
