'use strict';
// =====================================================================
// PERMANENT EQUIPMENT — class-bound gear.
// Every item belongs to ONE class line (warrior/archer/mage/assassin) and only
// works for that line. Structure of an item, top to bottom:
//   class line  → its own base names per slot and tier (plate vs robe...)
//   item tier   → base name tier I..V from item level (= floor) + rarity
//   implicit    → a guaranteed main stat for that class and slot
//   path        → leans the affixes toward one of the class's 3 paths
//   affixes     → rolled only from that class's own affix pool
//   unique/set  → legendary/mythic (sometimes epic) powers tied to the
//                 class's passive, active ability and ultimate

// =====================================================================
const SLOTS = ['helmet', 'chest', 'gloves', 'boots', 'weapon', 'ring', 'amulet'];
const SLOT_NAMES = { helmet: 'Helmet', chest: 'Chest Armor', gloves: 'Gloves', boots: 'Boots', weapon: 'Weapon', ring: 'Ring', amulet: 'Amulet' };
// base names: class line -> slot -> 5 tiers
const EQ_CLASS_BASES = {
  warrior: {
    helmet: ['Iron Cap', 'Barbute', 'Great Helm', 'Runic Warhelm', 'Crown of Titans'], chest: ['Padded Hauberk', 'Chainmail', 'Plate Cuirass', 'Runeforged Plate', 'Aegis of Ages'],
    gloves: ['Leather Bracers', 'Steel Gauntlets', 'Knight Gauntlets', 'Runed Fists', 'Titan Grips'], boots: ['Sabatons', 'Iron Greaves', 'Knight Greaves', 'Runic Stompers', 'Colossus Treads'],
    weapon: ['Rusty Blade', 'Steel Sword', 'Knight Blade', 'Runeblade', 'Godslayer'], ring: ['Iron Band', 'Soldier Ring', 'Champion Signet', 'Runic Loop', 'Ring of Valor'], amulet: ['Wolf Tooth', 'War Medal', 'Lion Pendant', 'Runic Torc', 'Heart of the Titan'],
  },
  archer: {
    helmet: ['Leather Hood', 'Ranger Cowl', 'Hawk Helm', 'Runed Hood', 'Starwatcher Crown'], chest: ['Hide Vest', 'Ranger Jerkin', 'Studded Brigandine', 'Windweave Coat', 'Mantle of the Sky'],
    gloves: ['Archer Wraps', 'Bracer Gloves', 'Hawkgrip Gloves', 'Runed Bracers', 'Starstring Grips'], boots: ['Soft Boots', 'Tracker Boots', 'Windwalkers', 'Runed Striders', 'Skydancer Boots'],
    weapon: ['Short Bow', 'Hunting Bow', 'Elven Longbow', 'Runic Bow', 'Starstring'], ring: ['Bone Ring', 'Hunter Band', 'Falcon Signet', 'Runed Loop', 'Ring of the Hunt'], amulet: ['Feather Charm', 'Fang Necklace', 'Eagle Talisman', 'Runic Pendant', 'Heart of the Wild'],
  },
  mage: {
    helmet: ['Cloth Hat', 'Apprentice Hood', 'Sage Circlet', 'Runic Diadem', 'Celestial Crown'], chest: ['Linen Robe', 'Apprentice Robe', 'Sage Vestments', 'Runewoven Robe', 'Astral Raiment'],
    gloves: ['Silk Gloves', 'Spellweave Gloves', 'Sage Handwraps', 'Runed Gloves', 'Void Grasp'], boots: ['Sandals', 'Spellwalkers', 'Sage Slippers', 'Runed Boots', 'Starwalkers'],
    weapon: ['Oak Wand', 'Apprentice Staff', 'Sage Staff', 'Runestaff', 'Cosmic Rod'], ring: ['Copper Band', 'Focus Ring', 'Sage Signet', 'Runed Loop', 'Ring of Stars'], amulet: ['Crystal Charm', 'Mana Pendant', 'Sun Amulet', 'Arcane Talisman', 'Heart of Eternity'],
  },
  assassin: {
    helmet: ['Cloth Mask', 'Shadow Hood', 'Night Cowl', 'Runed Veil', 'Eclipse Mask'], chest: ['Dark Tunic', 'Shadow Garb', 'Night Leathers', 'Umbral Wraps', 'Shroud of the Void'],
    gloves: ['Cloth Wraps', 'Cutpurse Gloves', 'Night Grips', 'Runed Claws', 'Void Talons'], boots: ['Soft Shoes', 'Silent Boots', 'Night Treads', 'Runed Footwraps', 'Voidstriders'],
    weapon: ['Shivs', 'Twin Daggers', 'Fang Blades', 'Rune Kris', 'Void Fangs'], ring: ['Thief Band', 'Viper Ring', 'Night Signet', 'Runed Loop', 'Ring of Shadows'], amulet: ['Skull Charm', 'Venom Vial', 'Raven Pendant', 'Runic Locket', 'Heart of Night'],
  },
};
// implicit: the guaranteed main stat of each class's slot
const EQ_IMPLICIT = {
  warrior: { weapon: ['atk', 2.6], helmet: ['hp', 16], chest: ['armor', 6], gloves: ['atkPct', 0.05], boots: ['hp', 12], ring: ['critDmg', 0.1], amulet: ['lifesteal', 0.006] },
  archer: { weapon: ['atk', 2.2], helmet: ['crit', 0.015], chest: ['hp', 18], gloves: ['atkSpd', 0.04], boots: ['speedPct', 0.04], ring: ['crit', 0.02], amulet: ['range', 0.05] },
  mage: { weapon: ['atk', 2.2], helmet: ['abilityDmg', 0.06], chest: ['shieldPct', 0.05], gloves: ['atkPct', 0.05], boots: ['hp', 10], ring: ['ultCharge', 0.06], amulet: ['abilityCdr', 0.04] },
  assassin: { weapon: ['atk', 2.0], helmet: ['crit', 0.015], chest: ['dodge', 0.02], gloves: ['critDmg', 0.08], boots: ['dashCd', 0.05], ring: ['crit', 0.02], amulet: ['poisonCh', 0.03] },
};
// affixes: [stat, base value, path, slots] (slots: h helmet c chest g gloves b boots w weapon r ring a amulet)
const SPOIL_AFFIX = [['goldMult', 0.08, 'spoils', 'r'], ['xpMult', 0.05, 'spoils', 'ha'], ['pickupPct', 0.08, 'spoils', 'b']];
const EQ_AFFIX = {
  warrior: [
    ['atkPct', 0.05, 'off', 'gwra'], ['critDmg', 0.09, 'off', 'gwr'], ['atkSpd', 0.035, 'off', 'gw'], ['explDmg', 0.07, 'off', 'gwa'], ['execute', 0.05, 'off', 'ra'], ['range', 0.04, 'off', 'w'],
    ['hp', 14, 'def', 'hcb'], ['hpPct', 0.04, 'def', 'hca'], ['armor', 4, 'def', 'hcbg'], ['armorPct', 0.05, 'def', 'hc'], ['dr', 0.018, 'def', 'c'], ['resist', 0.04, 'def', 'hba'], ['thorns', 0.12, 'def', 'c'], ['abilityDmg', 0.06, 'def', 'ga'], ['abilityCdr', 0.03, 'def', 'ha'],
    ['lifesteal', 0.006, 'com', 'gwr'], ['regen', 0.5, 'com', 'hcba'], ['onKillHeal', 0.0012, 'com', 'ra'], ['rage', 0.05, 'com', 'r'], ['ultCharge', 0.05, 'com', 'ha'], ['ultDmg', 0.07, 'com', 'a'], ['speedPct', 0.035, 'com', 'b'],
  ],
  archer: [
    ['crit', 0.018, 'off', 'hgwr'], ['critDmg', 0.09, 'off', 'gwr'], ['atkPct', 0.05, 'off', 'gwra'], ['range', 0.05, 'off', 'wa'], ['execute', 0.05, 'off', 'ra'],
    ['speedPct', 0.04, 'def', 'b'], ['dodge', 0.018, 'def', 'cbr'], ['dashCd', 0.05, 'def', 'b'], ['hp', 12, 'def', 'hcb'], ['hpPct', 0.04, 'def', 'ca'], ['regen', 0.4, 'def', 'ha'], ['resist', 0.04, 'def', 'hc'], ['armor', 3, 'def', 'hc'],
    ['atkSpd', 0.04, 'com', 'gwr'], ['abilityDmg', 0.06, 'com', 'ha'], ['abilityCdr', 0.03, 'com', 'a'], ['ultCharge', 0.05, 'com', 'ha'], ['ultDmg', 0.07, 'com', 'a'], ['lifesteal', 0.005, 'com', 'g'],
  ],
  mage: [
    ['atkPct', 0.05, 'off', 'gwra'], ['critDmg', 0.09, 'off', 'gr'], ['explDmg', 0.07, 'off', 'wga'], ['explRad', 0.06, 'off', 'wa'], ['crit', 0.015, 'off', 'hr'],
    ['abilityCdr', 0.035, 'def', 'hra'], ['ultCharge', 0.06, 'def', 'ha'], ['shieldPct', 0.04, 'def', 'hc'], ['hp', 12, 'def', 'hcb'], ['hpPct', 0.04, 'def', 'ca'], ['resist', 0.05, 'def', 'hcb'], ['cdr', 0.025, 'def', 'a'], ['speedPct', 0.03, 'def', 'b'],
    ['burnCh', 0.03, 'com', 'gwr'], ['freezeCh', 0.025, 'com', 'gwa'], ['area', 0.05, 'com', 'wha'], ['abilityDmg', 0.07, 'com', 'ga'], ['ultDmg', 0.08, 'com', 'a'], ['lifesteal', 0.005, 'com', 'r'],
  ],
  assassin: [
    ['crit', 0.02, 'off', 'hgwr'], ['critDmg', 0.1, 'off', 'gwr'], ['atkPct', 0.05, 'off', 'gwa'], ['execute', 0.05, 'off', 'ra'], ['ultDmg', 0.07, 'off', 'a'],
    ['dodge', 0.02, 'def', 'hcbr'], ['dashCd', 0.05, 'def', 'b'], ['dashDist', 0.07, 'def', 'b'], ['speedPct', 0.04, 'def', 'b'], ['hp', 10, 'def', 'hcb'], ['hpPct', 0.035, 'def', 'ca'], ['resist', 0.03, 'def', 'hc'],
    ['poisonCh', 0.03, 'com', 'gwa'], ['atkSpd', 0.04, 'com', 'gwr'], ['lifesteal', 0.006, 'com', 'gr'], ['abilityDmg', 0.06, 'com', 'ha'], ['abilityCdr', 0.03, 'com', 'ha'], ['onKillHeal', 0.001, 'com', 'a'],
  ],
};
const SLOT_LETTER = { helmet: 'h', chest: 'c', gloves: 'g', boots: 'b', weapon: 'w', ring: 'r', amulet: 'a' };
const STAT_LABEL = {
  hp: 'Max HP', hpPct: 'Max HP %', armor: 'Armor', armorPct: 'Armor %', resist: 'Elemental Resist', cdr: 'Cooldown Reduction', xpMult: 'XP Gain', dr: 'Damage Reduction', regen: 'HP Regen/s',
  atk: 'Attack', atkPct: 'Damage', atkSpd: 'Attack Speed', crit: 'Crit Chance', critDmg: 'Crit Damage', lifesteal: 'Life Steal', speedPct: 'Move Speed', dodge: 'Dodge',
  dashCd: 'Dash Cooldown', pickupPct: 'Pickup Range', goldMult: 'Coin Gain', rareDrop: 'Rare Drops', abilityDmg: 'Ability Damage', ultCharge: 'Ultimate Charge', abilityCdr: 'Ability Cooldown',
  shieldPct: 'Shield', range: 'Range', projCount: 'Projectiles', pierce: 'Pierce', explDmg: 'Explosion Damage', explRad: 'Explosion Range', dashDist: 'Dash Distance', freezeCh: 'Freeze Chance', burnCh: 'Burn Chance',
  poisonCh: 'Poison Chance', summonDmg: 'Summon Damage', area: 'Area', execute: 'Execute', rage: 'Rage', onKillHeal: 'Heal on Kill', lastStand: 'Last Stand', thorns: 'Thorns', ultDmg: 'Ultimate Damage',
};
const FLAT_STATS = new Set(['hp', 'armor', 'atk', 'regen', 'projCount', 'pierce']);
function statText(k, v) { return FLAT_STATS.has(k) ? `+${+v.toFixed(1)} ${STAT_LABEL[k] || k}` : `+${+(v * 100).toFixed(1)}% ${STAT_LABEL[k] || k}`; }

// UNIQUE POWERS — every unique belongs to one class line and one of its paths.
// 'min' lowers an "every Nth attack" counter (Heavy Strike, Piercing Arrow, Arcane Echo).
const UNIQUES = {
  // warrior
  titanedge: { name: "Titan's Edge", arch: 'warrior', path: 'off', desc: 'Heavy Strike every 3rd swing; +15% damage.', min: { heavyEvery: 3 }, mods: { atkPct: 0.15 } },
  headsman: { name: "Headsman's Oath", arch: 'warrior', path: 'off', desc: '+30% damage to enemies below 30% HP; +15% crit damage.', mods: { execute: 0.3, critDmg: 0.15 } },
  bulwark: { name: 'Bulwark', arch: 'warrior', path: 'def', desc: '12% chance to block hits; +20% armor.', flags: { block: 0.12 }, mods: { armorPct: 0.2 } },
  titan: { name: "Titan's Hide", arch: 'warrior', path: 'def', desc: 'Reflect 60% of damage taken; +60 max HP.', mods: { thorns: 0.6, hp: 60 } },
  oathshield: { name: 'Oathshield', arch: 'warrior', path: 'def', desc: 'Start each run with a 50% max HP shield; Shield Charge (E) +30% damage.', flags: { startShield: 0.5 }, mods: { abilityDmg: 0.3 } },
  wrath: { name: "Berserker's Wrath", arch: 'warrior', path: 'com', desc: 'Up to +40% damage at low HP.', mods: { rage: 0.4 } },
  warlord: { name: 'Warlord', arch: 'warrior', path: 'com', desc: 'Heal 0.4% max HP per kill; Whirlwind (Q) +30% damage.', mods: { onKillHeal: 0.004, ultDmg: 0.3 } },
  // archer
  hawkeye: { name: 'Hawkeye', arch: 'archer', path: 'off', desc: '+25% range, +8% crit chance.', mods: { range: 0.25, crit: 0.08 } },
  heartseeker: { name: 'Heartseeker', arch: 'archer', path: 'off', desc: 'Piercing Arrow every 4th shot; +2 pierce; +20% crit damage.', min: { pierceEvery: 4 }, mods: { pierce: 2, critDmg: 0.2 } },
  hunter: { name: 'Monster Hunter', arch: 'archer', path: 'off', desc: '+35% damage to elites and bosses.', flags: { eliteBonus: 0.35 } },
  swiftwind: { name: 'Swiftwind', arch: 'archer', path: 'def', desc: '+15% move speed, -25% dash cooldown.', mods: { speedPct: 0.15, dashCd: 0.25 } },
  phantomcloak: { name: 'Phantom Cloak', arch: 'archer', path: 'def', desc: 'Dodging releases a spirit burst; +6% dodge.', flags: { dodgeBurst: true }, mods: { dodge: 0.06 } },
  splitter: { name: 'Splitshot', arch: 'archer', path: 'com', desc: '+1 arrow on every shot; Rain of Arrows (E) +20% damage.', mods: { projCount: 1, abilityDmg: 0.2 } },
  stormquiver: { name: 'Storm Quiver', arch: 'archer', path: 'com', desc: '8% chance on hit to call lightning; +10% attack speed.', flags: { strikeChance: 0.08 }, mods: { atkSpd: 0.1 } },
  // mage
  echostone: { name: 'Echo Stone', arch: 'mage', path: 'off', desc: 'Arcane Echo every 4th spell; +15% blast radius.', min: { echoEvery: 4 }, mods: { explRad: 0.15 } },
  starcore: { name: 'Starfall Core', arch: 'mage', path: 'off', desc: '+30% blast damage, +20% crit damage.', mods: { explDmg: 0.3, critDmg: 0.2 } },
  archmage: { name: 'Archmage Sigil', arch: 'mage', path: 'def', desc: '+30% ability damage, +10% ability cooldown reduction.', mods: { abilityDmg: 0.3, abilityCdr: 0.1 } },
  battery: { name: 'Arcane Battery', arch: 'mage', path: 'def', desc: '+40% ultimate charge rate; +15% shield.', mods: { ultCharge: 0.4, shieldPct: 0.15 } },
  pyromancer: { name: 'Pyromancer', arch: 'mage', path: 'com', desc: '+20% burn chance, +20% blast damage.', mods: { burnCh: 0.2, explDmg: 0.2 } },
  conduit: { name: 'Storm Conduit', arch: 'mage', path: 'com', desc: '10% chance on hit to chain lightning; +30% ultimate damage.', flags: { chainOnHit: 0.1 }, mods: { ultDmg: 0.3 } },
  glacier: { name: 'Glacier Soul', arch: 'mage', path: 'com', desc: '+12% freeze chance; immune to slows.', flags: { slowImmune: true }, mods: { freezeCh: 0.12 } },
  // assassin
  executioner: { name: 'Executioner', arch: 'assassin', path: 'off', desc: '+30% damage to enemies below 30% HP; +10% crit chance.', mods: { execute: 0.3, crit: 0.1 } },
  deathmark: { name: 'Mark of Death', arch: 'assassin', path: 'off', desc: 'Death Mark (Q) +40% damage; +30% crit damage.', mods: { ultDmg: 0.4, critDmg: 0.3 } },
  nightblade: { name: 'Nightblade', arch: 'assassin', path: 'def', desc: '+2 guaranteed crits after each dash; +30% crit damage.', flags: { dashCrit: 2 }, mods: { critDmg: 0.3 } },
  shadowstep: { name: 'Shadowstep', arch: 'assassin', path: 'def', desc: 'Dodging releases a spirit burst; +8% dodge.', flags: { dodgeBurst: true }, mods: { dodge: 0.08 } },
  riftwalker: { name: 'Riftwalker', arch: 'assassin', path: 'def', desc: 'Dashes tear damaging rifts; -20% dash cooldown.', flags: { dashRift: true }, mods: { dashCd: 0.2 } },
  bloodletter: { name: 'Bloodletter', arch: 'assassin', path: 'com', desc: 'Critical hits make enemies bleed; +20% crit damage.', flags: { critBleed: true }, mods: { critDmg: 0.2 } },
  venomweaver: { name: 'Venomweaver', arch: 'assassin', path: 'com', desc: '+25% poison chance, +12% attack speed.', mods: { poisonCh: 0.25, atkSpd: 0.12 } },
};
// SETS — one per path of every class line (2 and 4 equipped pieces give bonuses).
const EQ_SETS = {
  warbringer: { name: 'Warbringer', arch: 'warrior', path: 'off', color: '#ff8a5a', b2: { mods: { atkPct: 0.12, critDmg: 0.2 }, desc: '+12% damage, +20% crit damage' }, b4: { mods: { explDmg: 0.3 }, min: { heavyEvery: 3 }, desc: 'Heavy Strike every 3rd swing, +30% shockwave damage' } },
  juggernaut: { name: 'Juggernaut', arch: 'warrior', path: 'def', color: '#e0a060', b2: { mods: { hpPct: 0.15, armor: 15 }, desc: '+15% max HP, +15 armor' }, b4: { mods: { dr: 0.1, thorns: 0.5 }, flags: { block: 0.1 }, desc: '+10% damage reduction, reflect 50%, 10% block' } },
  bloodlord: { name: 'Bloodlord', arch: 'warrior', path: 'com', color: '#ff4060', b2: { mods: { lifesteal: 0.03, regen: 3 }, desc: '+3% life steal, +3 HP regen' }, b4: { mods: { rage: 0.25, onKillHeal: 0.004 }, desc: 'Up to +25% damage at low HP, heal 0.4% per kill' } },
  deadeye: { name: 'Deadeye', arch: 'archer', path: 'off', color: '#ffd060', b2: { mods: { crit: 0.08, range: 0.1 }, desc: '+8% crit chance, +10% range' }, b4: { mods: { critDmg: 0.4 }, min: { pierceEvery: 3 }, desc: 'Piercing Arrow every 3rd shot, +40% crit damage' } },
  stalker: { name: 'Stalker', arch: 'archer', path: 'def', color: '#70e090', b2: { mods: { speedPct: 0.1, dodge: 0.05 }, desc: '+10% move speed, +5% dodge' }, b4: { flags: { dodgeBurst: true, eliteBonus: 0.2 }, desc: 'Dodge bursts, +20% damage to elites and bosses' } },
  windrunner: { name: 'Windrunner', arch: 'archer', path: 'com', color: '#80e0ff', b2: { mods: { atkSpd: 0.15, range: 0.1 }, desc: '+15% attack speed, +10% range' }, b4: { mods: { projCount: 1, abilityDmg: 0.25 }, desc: '+1 arrow per shot, +25% ability damage' } },
  astral: { name: 'Astral', arch: 'mage', path: 'off', color: '#b070ff', b2: { mods: { atkPct: 0.12, explRad: 0.15 }, desc: '+12% spell damage, +15% blast radius' }, b4: { mods: { explDmg: 0.3 }, min: { echoEvery: 3 }, desc: 'Arcane Echo every 3rd spell, +30% blast damage' } },
  archon: { name: 'Archon', arch: 'mage', path: 'def', color: '#80b0ff', b2: { mods: { abilityDmg: 0.25, cdr: 0.08 }, desc: '+25% ability damage, +8% cooldown reduction' }, b4: { mods: { ultCharge: 0.4, shieldPct: 0.2 }, desc: '+40% ultimate charge, +20% shield' } },
  pyre: { name: 'Pyre', arch: 'mage', path: 'com', color: '#ff8040', b2: { mods: { burnCh: 0.1, freezeCh: 0.06 }, desc: '+10% burn, +6% freeze chance' }, b4: { mods: { area: 0.15 }, flags: { chainOnHit: 0.1, strikeChance: 0.06 }, desc: '10% chain lightning, 6% lightning strikes, +15% area' } },
  reaper: { name: 'Reaper', arch: 'assassin', path: 'off', color: '#ff5060', b2: { mods: { critDmg: 0.3, execute: 0.15 }, desc: '+30% crit damage, +15% execute' }, b4: { mods: { crit: 0.1 }, flags: { eliteBonus: 0.2 }, desc: '+10% crit chance, +20% damage to elites and bosses' } },
  nightstalker: { name: 'Nightstalker', arch: 'assassin', path: 'def', color: '#c080ff', b2: { mods: { crit: 0.08, dodge: 0.06 }, desc: '+8% crit chance, +6% dodge' }, b4: { mods: { dodge: 0.06 }, flags: { dodgeBurst: true, dashCrit: 2 }, desc: 'Dodge bursts, +2 crits after dash, +6% dodge' } },
  viper: { name: 'Viper', arch: 'assassin', path: 'com', color: '#70e040', b2: { mods: { poisonCh: 0.12, atkSpd: 0.1 }, desc: '+12% poison chance, +10% attack speed' }, b4: { mods: { lifesteal: 0.03 }, flags: { critBleed: true }, desc: 'Crits bleed, +3% life steal' } },
};
function setFor(arch, path) { return Object.keys(EQ_SETS).find((k) => EQ_SETS[k].arch === arch && EQ_SETS[k].path === path); }
function setPieces(slots, setId) { let n = 0; for (const s of SLOTS) if (slots[s] && slots[s].set === setId) n++; return n; }
const UNIQUE_IDS = Object.keys(UNIQUES);
// an item only works for the class line it was made for
function itemFits(it, arch) { return !!it && (!it.arch || it.arch === arch); }
const EQ_PREFIX = { common: ['Worn', 'Plain', 'Sturdy'], rare: ['Fine', 'Tempered', 'Gleaming'], epic: ['Runed', 'Exalted', 'Mystic'], legendary: ['Mythforged', 'Ancient', 'Divine'], mythic: ['Godslayer', 'Worldbreaker', 'Eternal'] };

function rollRarity(luck = 0, minRarity = 'common') {
  const r = weightedPick(RARITY_ORDER, (k) => RARITY[k].w * (k === 'common' ? 1 : 1 + luck));
  return RARITY_ORDER.indexOf(r) < RARITY_ORDER.indexOf(minRarity) ? minRarity : r;
}
// generate a random equipment item for a class line
// flat stats grow steadily with item level; percentage stats grow slowly (log) so
// high-floor gear is stronger without pushing crit/dodge/cdr to absurd values
const EQ_FLAT = new Set(['hp', 'armor', 'atk', 'regen']);
function eqScale(stat, ilvl) { return EQ_FLAT.has(stat) ? 1 + ilvl * 0.045 : 1 + 0.6 * Math.log2(1 + ilvl / 10); }
const ITEM_TIER_NAMES = ['I', 'II', 'III', 'IV', 'V'];
function genItem(ilvl, luck = 0, forceRarity, forceSlot, arch) {
  arch = BASE_CLASSES.includes(arch) ? arch : 'warrior';
  let rarity = forceRarity || rollRarity(luck);
  // legendaries found at floor 40+ can awaken into Mythic (more likely higher up)
  if (rarity === 'legendary' && ilvl >= 40 && chance(Math.min(0.45, 0.1 + (ilvl - 40) * 0.003))) rarity = 'mythic';
  const slot = forceSlot || pick(SLOTS);
  const tierIdx = clamp(Math.floor(ilvl / 10) + ITEM_RARITY_ORDER.indexOf(rarity) - 1, 0, 4);
  const base = EQ_CLASS_BASES[arch][slot][tierIdx];
  const path = pick(PATH_IDS); // the item's direction: its affixes lean toward this path
  const roll = (k, v) => +(v * eqScale(k, ilvl) * RARITY[rarity].mult * rand(0.85, 1.15)).toFixed(4);
  const stats = {};
  const [ik, iv] = EQ_IMPLICIT[arch][slot]; stats[ik] = roll(ik, iv);
  const L = SLOT_LETTER[slot];
  const pool = EQ_AFFIX[arch].concat(SPOIL_AFFIX).filter((a) => a[3].includes(L) && a[0] !== ik);
  const n = RARITY[rarity].n - 1 + (rarity === 'legendary' && chance(0.35) ? 1 : 0);
  for (let i = 0; i < n && pool.length; i++) {
    const j = weightedPick(pool.map((_, q) => q), (q) => (pool[q][2] === path ? 3 : pool[q][2] === 'spoils' ? 0.4 : 1));
    const [k, v] = pool.splice(j, 1)[0];
    stats[k] = roll(k, v);
  }
  let unique = null, set = null;
  const top = rarity === 'legendary' || rarity === 'mythic';
  if ((rarity === 'epic' || top) && chance(top ? 0.3 : 0.2)) set = setFor(arch, path);
  else if (top || (rarity === 'epic' && chance(0.25))) {
    const own = UNIQUE_IDS.filter((u) => UNIQUES[u].arch === arch), onPath = own.filter((u) => UNIQUES[u].path === path);
    unique = onPath.length && chance(0.65) ? pick(onPath) : pick(own);
  }
  const P = CLASS_PATHS[arch][path];
  const name = set ? `${EQ_SETS[set].name} ${base}` : unique ? `${UNIQUES[unique].name} ${base}` : `${pick(EQ_PREFIX[rarity])} ${base} of ${P.name}`;
  return { id: 'i' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), slot, rarity, ilvl, tier: tierIdx, base, name, stats, implicit: ik, unique, set, arch, path, up: 0 };
}
function itemStatMult(item) { return 1 + item.up * 0.1; }
function itemUpgradeCost(item) {
  const r = ITEM_RARITY_ORDER.indexOf(item.rarity) + 1, n = item.up + 1;
  return { coins: Math.round(120 * Math.pow(n, 1.6) * r), shard: n >= 6 ? (n - 5) * r : 0 };
}
function itemSalvage(item) { return Math.round((20 + item.ilvl * 3) * RARITY[item.rarity].mult * (1 + item.up * 0.3)); }
const MAX_ITEM_UP = 10;
const INVENTORY_MAX = 100;
