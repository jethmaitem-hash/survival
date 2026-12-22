'use strict';
// =====================================================================
// PERMANENT EQUIPMENT — 7 slots, rarity, stats, unique bonuses,
// upgrade levels (+1..+10) and class compatibility (weapon slot).
// =====================================================================
const SLOTS = ['helmet', 'chest', 'gloves', 'boots', 'weapon', 'ring', 'amulet'];
const SLOT_NAMES = { helmet: 'Helmet', chest: 'Chest Armor', gloves: 'Gloves', boots: 'Boots', weapon: 'Weapon', ring: 'Ring', amulet: 'Amulet' };
const EQ_BASES = {
  helmet: ['Leather Cap', 'Iron Helm', 'Knight Helm', 'Runic Crown', 'Celestial Diadem'],
  chest: ['Padded Vest', 'Chainmail', 'Plate Cuirass', 'Runeforged Plate', 'Astral Aegis'],
  gloves: ['Cloth Wraps', 'Leather Gloves', 'Steel Gauntlets', 'Runed Grips', 'Titan Fists'],
  boots: ['Sandals', 'Leather Boots', 'Iron Greaves', 'Windwalkers', 'Voidstriders'],
  ring: ['Copper Band', 'Silver Ring', 'Gold Signet', 'Runed Loop', 'Star Ring'],
  amulet: ['Bone Charm', 'Jade Pendant', 'Sun Amulet', 'Arcane Talisman', 'Heart of Eternity'],
};
const EQ_WEAPON_BASES = {
  warrior: ['Rusty Blade', 'Steel Sword', 'Knight Blade', 'Runeblade', 'Godslayer'],
  archer: ['Short Bow', 'Hunting Bow', 'Elven Longbow', 'Runic Bow', 'Starstring'],
  mage: ['Oak Wand', 'Apprentice Staff', 'Sage Staff', 'Runestaff', 'Cosmic Rod'],
  assassin: ['Shivs', 'Twin Daggers', 'Fang Blades', 'Rune Kris', 'Void Fangs'],
};
// Each slot can roll from a wide pool; items lean toward the stats of the
// class they dropped for (see EQ_ARCH_STATS), so most loot suits your build.
const EQ_STATS = {
  helmet: [['hp', 14], ['armor', 3], ['resist', 0.04], ['cdr', 0.03], ['xpMult', 0.05], ['abilityDmg', 0.05], ['crit', 0.015], ['regen', 0.4], ['area', 0.04], ['ultCharge', 0.05]],
  chest: [['hp', 22], ['armor', 5], ['dr', 0.02], ['regen', 0.6], ['hpPct', 0.04], ['armorPct', 0.05], ['thorns', 0.12], ['shieldPct', 0.04], ['resist', 0.04], ['onKillHeal', 0.0012]],
  gloves: [['atkPct', 0.05], ['atkSpd', 0.04], ['crit', 0.02], ['critDmg', 0.08], ['lifesteal', 0.006], ['explDmg', 0.07], ['burnCh', 0.03], ['poisonCh', 0.03], ['execute', 0.05], ['summonDmg', 0.08]],
  boots: [['speedPct', 0.04], ['dodge', 0.02], ['dashCd', 0.05], ['pickupPct', 0.08], ['hp', 10], ['dashDist', 0.07], ['armor', 2], ['regen', 0.4], ['resist', 0.03]],
  weapon: [['atk', 2.2], ['atkPct', 0.06], ['crit', 0.02], ['critDmg', 0.1], ['atkSpd', 0.04], ['range', 0.05], ['area', 0.05], ['explRad', 0.06], ['abilityDmg', 0.06], ['freezeCh', 0.025], ['burnCh', 0.03], ['poisonCh', 0.03]],
  ring: [['crit', 0.02], ['critDmg', 0.1], ['lifesteal', 0.008], ['goldMult', 0.08], ['rareDrop', 0.06], ['atkSpd', 0.03], ['atkPct', 0.04], ['abilityCdr', 0.03], ['execute', 0.04], ['dodge', 0.015]],
  amulet: [['abilityDmg', 0.08], ['ultCharge', 0.08], ['xpMult', 0.06], ['resist', 0.05], ['abilityCdr', 0.04], ['ultDmg', 0.08], ['hpPct', 0.04], ['summonDmg', 0.08], ['freezeCh', 0.025], ['lifesteal', 0.006]],
};
// stats each archetype favours (x3 roll weight) when an item drops for that class
const EQ_ARCH_STATS = {
  warrior: new Set(['hp', 'hpPct', 'armor', 'armorPct', 'dr', 'regen', 'thorns', 'onKillHeal', 'atkPct', 'critDmg', 'explDmg', 'lifesteal', 'shieldPct', 'atk']),
  archer: new Set(['atkSpd', 'crit', 'critDmg', 'range', 'speedPct', 'atkPct', 'dashCd', 'pickupPct', 'execute', 'atk']),
  mage: new Set(['abilityDmg', 'abilityCdr', 'cdr', 'ultCharge', 'ultDmg', 'area', 'explRad', 'burnCh', 'freezeCh', 'resist', 'shieldPct', 'summonDmg', 'atk']),
  assassin: new Set(['crit', 'critDmg', 'dodge', 'dashCd', 'dashDist', 'poisonCh', 'speedPct', 'execute', 'lifesteal', 'atkSpd', 'atk']),
};
const STAT_LABEL = {
  hp: 'Max HP', hpPct: 'Max HP %', armor: 'Armor', armorPct: 'Armor %', resist: 'Elemental Resist', cdr: 'Cooldown Reduction', xpMult: 'XP Gain', dr: 'Damage Reduction', regen: 'HP Regen/s',
  atk: 'Attack', atkPct: 'Damage', atkSpd: 'Attack Speed', crit: 'Crit Chance', critDmg: 'Crit Damage', lifesteal: 'Life Steal', speedPct: 'Move Speed', dodge: 'Dodge',
  dashCd: 'Dash Cooldown', pickupPct: 'Pickup Range', goldMult: 'Coin Gain', rareDrop: 'Rare Drops', abilityDmg: 'Ability Damage', ultCharge: 'Ultimate Charge', abilityCdr: 'Ability Cooldown',
  shieldPct: 'Shield', range: 'Range', projCount: 'Projectiles', pierce: 'Pierce', explDmg: 'Explosion Damage', explRad: 'Explosion Range', dashDist: 'Dash Distance', freezeCh: 'Freeze Chance', burnCh: 'Burn Chance',
  poisonCh: 'Poison Chance', summonDmg: 'Summon Damage', area: 'Area', execute: 'Execute', rage: 'Rage', onKillHeal: 'Heal on Kill', lastStand: 'Last Stand', thorns: 'Thorns', ultDmg: 'Ultimate Damage',
};
const FLAT_STATS = new Set(['hp', 'armor', 'atk', 'regen', 'projCount', 'pierce']);
function statText(k, v) { return FLAT_STATS.has(k) ? `+${+v.toFixed(1)} ${STAT_LABEL[k] || k}` : `+${+(v * 100).toFixed(1)}% ${STAT_LABEL[k] || k}`; }

// unique bonuses (epic 25% chance, legendary always)
const UNIQUES = {
  phoenix: { name: 'Phoenix Heart', desc: 'Revive once per run with 50% HP.', flags: { revive: 1 } },
  vampire: { name: 'Vampire Fang', desc: '+4% life steal.', mods: { lifesteal: 0.04 } },
  thunder: { name: 'Thundergod', desc: '12% chance on hit to chain lightning.', flags: { chainOnHit: 0.12 } },
  frost: { name: 'Frostbite', desc: '+12% freeze chance.', mods: { freezeCh: 0.12 } },
  midas: { name: 'Midas Touch', desc: '+50% coin gain.', mods: { goldMult: 0.5 } },
  wrath: { name: 'Berserker\'s Wrath', desc: 'Up to +40% damage at low HP.', mods: { rage: 0.4 } },
  aegis: { name: 'Aegis', desc: 'Start each run with a 50% max HP shield; +15% shield.', mods: { shieldPct: 0.15 }, flags: { startShield: 0.5 } },
  swiftwind: { name: 'Swiftwind', desc: '+15% move speed, -25% dash cooldown.', mods: { speedPct: 0.15, dashCd: 0.25 } },
  battery: { name: 'Arcane Battery', desc: '+40% ultimate charge rate.', mods: { ultCharge: 0.4 } },
  executioner: { name: 'Executioner', desc: '+30% damage to enemies below 30% HP.', mods: { execute: 0.3 } },
  colossus: { name: 'Colossus', desc: '+20% max HP, +10% damage reduction.', mods: { hpPct: 0.2, dr: 0.1 } },
  hunter: { name: 'Monster Hunter', desc: '+35% damage to elites and bosses.', flags: { eliteBonus: 0.35 } },
  stormcaller: { name: 'Stormcaller', desc: '8% chance on attack hit to call down lightning.', flags: { strikeChance: 0.08 } },
  saint: { name: 'Saint\'s Grace', desc: 'Hits have a 4% chance to heal 2% HP; +2 HP regen.', flags: { holyHeal: 0.04 }, mods: { regen: 2 } },
  bloodletter: { name: 'Bloodletter', desc: 'Critical hits make enemies bleed; +20% crit damage.', flags: { critBleed: true }, mods: { critDmg: 0.2 } },
  glacier: { name: 'Glacier Soul', desc: 'Immune to slows; +15% elemental resist.', flags: { slowImmune: true }, mods: { resist: 0.15 } },
  emberheart: { name: 'Emberheart', desc: 'Immune to burning; +10% burn chance.', flags: { burnImmune: true }, mods: { burnCh: 0.1 } },
  fortune: { name: 'Lady Fortune', desc: '+30% rare drops, +20% XP.', mods: { rareDrop: 0.3, xpMult: 0.2 } },
  giant: { name: 'Giant\'s Reach', desc: '+20% area, +10% max HP.', mods: { area: 0.2, hpPct: 0.1 } },
  quicksilver: { name: 'Quicksilver', desc: '+20% attack speed.', mods: { atkSpd: 0.2 } },
  gravecaller: { name: 'Gravecaller', desc: '3% chance on kill to raise a skeleton; +30% summon damage.', flags: { summonOnKill: 0.03 }, mods: { summonDmg: 0.3 } },
  // class uniques (drop mostly for their own class)
  bulwark: { name: 'Bulwark', arch: 'warrior', desc: '12% chance to block hits; +20% armor.', flags: { block: 0.12 }, mods: { armorPct: 0.2 } },
  titan: { name: 'Titan\'s Hide', arch: 'warrior', desc: 'Reflect 60% of damage taken; +60 max HP.', mods: { thorns: 0.6, hp: 60 } },
  warlord: { name: 'Warlord', arch: 'warrior', desc: 'Heal 0.4% max HP per kill; +10% damage.', mods: { onKillHeal: 0.004, atkPct: 0.1 } },
  hawkeye: { name: 'Hawkeye', arch: 'archer', desc: '+25% range, +8% crit chance.', mods: { range: 0.25, crit: 0.08 } },
  splitter: { name: 'Splitshot', arch: 'archer', desc: '+1 projectile on every attack.', mods: { projCount: 1 } },
  piercer: { name: 'Heartseeker', arch: 'archer', desc: '+2 pierce, +20% crit damage.', mods: { pierce: 2, critDmg: 0.2 } },
  archmage: { name: 'Archmage Sigil', arch: 'mage', desc: '+30% ability damage, +10% ability cooldown reduction.', mods: { abilityDmg: 0.3, abilityCdr: 0.1 } },
  pyromancer: { name: 'Pyromancer', arch: 'mage', desc: '+20% burn chance, +20% explosion damage.', mods: { burnCh: 0.2, explDmg: 0.2 } },
  conduit: { name: 'Storm Conduit', arch: 'mage', desc: '10% chance on hit to chain lightning; +30% ultimate damage.', flags: { chainOnHit: 0.1 }, mods: { ultDmg: 0.3 } },
  shadowstep: { name: 'Shadowstep', arch: 'assassin', desc: 'Dodging releases a burst of spirit damage; +8% dodge.', flags: { dodgeBurst: true }, mods: { dodge: 0.08 } },
  nightblade: { name: 'Nightblade', arch: 'assassin', desc: '+2 guaranteed crits after each dash; +30% crit damage.', flags: { dashCrit: 2 }, mods: { critDmg: 0.3 } },
  venomweaver: { name: 'Venomweaver', arch: 'assassin', desc: '+25% poison chance, +20% execute damage.', mods: { poisonCh: 0.25, execute: 0.2 } },
};
// Class sets: pieces drop as epic/legendary items for your class; 2 and 4 equipped pieces give bonuses.
const EQ_SETS = {
  juggernaut: { name: 'Juggernaut', arch: 'warrior', color: '#e0a060', b2: { mods: { hpPct: 0.15, armor: 15 }, desc: '+15% max HP, +15 armor' }, b4: { mods: { dr: 0.1, thorns: 0.5 }, flags: { block: 0.1 }, desc: '+10% damage reduction, reflect 50%, 10% block' } },
  windrunner: { name: 'Windrunner', arch: 'archer', color: '#80e0a0', b2: { mods: { atkSpd: 0.15, range: 0.1 }, desc: '+15% attack speed, +10% range' }, b4: { mods: { projCount: 1, crit: 0.1 }, desc: '+1 projectile, +10% crit chance' } },
  archon: { name: 'Archon', arch: 'mage', color: '#80b0ff', b2: { mods: { abilityDmg: 0.25, cdr: 0.08 }, desc: '+25% ability damage, +8% cooldown reduction' }, b4: { mods: { ultCharge: 0.4, area: 0.2 }, flags: { chainOnHit: 0.08 }, desc: '+40% ultimate charge, +20% area, 8% chain lightning' } },
  nightstalker: { name: 'Nightstalker', arch: 'assassin', color: '#c080ff', b2: { mods: { crit: 0.08, critDmg: 0.3 }, desc: '+8% crit chance, +30% crit damage' }, b4: { mods: { dodge: 0.12 }, flags: { dodgeBurst: true, dashCrit: 2 }, desc: '+12% dodge, dodge bursts, +2 crits after dash' } },
};
const SET_BY_ARCH = { warrior: 'juggernaut', archer: 'windrunner', mage: 'archon', assassin: 'nightstalker' };
function setPieces(slots, setId) { let n = 0; for (const s of SLOTS) if (slots[s] && slots[s].set === setId) n++; return n; }
const UNIQUE_IDS = Object.keys(UNIQUES);
const EQ_PREFIX = { common: ['Worn', 'Plain', 'Sturdy'], rare: ['Fine', 'Tempered', 'Gleaming'], epic: ['Runed', 'Exalted', 'Mystic'], legendary: ['Mythforged', 'Ancient', 'Divine'], mythic: ['Godslayer', 'Worldbreaker', 'Eternal'] };
const EQ_SUFFIX = { range: 'of the Hawk', area: 'of the Titan', abilityDmg: 'of Sorcery', ultDmg: 'of Cataclysm', thorns: 'of Thorns', execute: 'of the Headsman', poisonCh: 'of Venom', burnCh: 'of Embers', freezeCh: 'of Frost', dashCd: 'of Blinking', armorPct: 'of the Fortress', explDmg: 'of Ruin', summonDmg: 'of the Grave', atkPct: 'of Power', crit: 'of Precision', hp: 'of the Bear', armor: 'of Iron', speedPct: 'of the Wind', lifesteal: 'of the Leech', xpMult: 'of Wisdom', goldMult: 'of Greed', resist: 'of Warding', abilityDmg: 'of Sorcery', critDmg: 'of Slaughter', dodge: 'of Shadows', regen: 'of Mending', atkSpd: 'of Haste', atk: 'of Might' };

function rollRarity(luck = 0, minRarity = 'common') {
  const r = weightedPick(RARITY_ORDER, (k) => RARITY[k].w * (k === 'common' ? 1 : 1 + luck));
  return RARITY_ORDER.indexOf(r) < RARITY_ORDER.indexOf(minRarity) ? minRarity : r;
}
// generate a random equipment item
// flat stats grow steadily with item level; percentage stats grow slowly (log) so
// high-floor gear is stronger without pushing crit/dodge/cdr to absurd values
const EQ_FLAT = new Set(['hp', 'armor', 'atk', 'regen']);
function eqScale(stat, ilvl) { return EQ_FLAT.has(stat) ? 1 + ilvl * 0.045 : 1 + 0.6 * Math.log2(1 + ilvl / 10); }
function genItem(ilvl, luck = 0, forceRarity, forceSlot, arch) {
  let rarity = forceRarity || rollRarity(luck);
  // legendaries found at floor 40+ can awaken into Mythic (more likely higher up)
  if (rarity === 'legendary' && ilvl >= 40 && chance(Math.min(0.45, 0.1 + (ilvl - 40) * 0.003))) rarity = 'mythic';
  const slot = forceSlot || pick(SLOTS);
  const tierIdx = clamp(Math.floor(ilvl / 10) + ITEM_RARITY_ORDER.indexOf(rarity) - 1, 0, 4);
  let itemArch = null, base;
  if (slot === 'weapon') { itemArch = arch || pick(BASE_CLASSES); base = EQ_WEAPON_BASES[itemArch][tierIdx]; }
  else base = EQ_BASES[slot][tierIdx];
  const focus = arch || null, fav = focus ? EQ_ARCH_STATS[focus] : null;
  const pool = EQ_STATS[slot].slice();
  const n = RARITY[rarity].n + (rarity === 'legendary' && chance(0.35) ? 1 : 0);
  const stats = {};
  for (let i = 0; i < n && pool.length; i++) {
    const j = weightedPick(pool.map((_, q) => q), (q) => (fav && fav.has(pool[q][0]) ? 3 : 1));
    const [k, v] = pool.splice(j, 1)[0];
    stats[k] = +(v * eqScale(k, ilvl) * RARITY[rarity].mult * rand(0.85, 1.15)).toFixed(4);
  }
  let unique = null, set = null;
  const top = rarity === 'legendary' || rarity === 'mythic';
  if (focus && (rarity === 'epic' || top) && chance(top ? 0.3 : 0.2)) set = SET_BY_ARCH[focus];
  else if (top || (rarity === 'epic' && chance(0.25))) {
    const own = UNIQUE_IDS.filter((u) => UNIQUES[u].arch === focus), general = UNIQUE_IDS.filter((u) => !UNIQUES[u].arch);
    unique = own.length && chance(0.5) ? pick(own) : pick(focus ? general : UNIQUE_IDS);
  }
  const mainStat = Object.keys(stats)[0];
  const name = set ? `${EQ_SETS[set].name}'s ${base}` : unique ? `${UNIQUES[unique].name} ${base}` : `${pick(EQ_PREFIX[rarity])} ${base} ${EQ_SUFFIX[mainStat] || ''}`.trim();
  return { id: 'i' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), slot, rarity, ilvl, base, name, stats, unique, set, focus, arch: itemArch, up: 0 };
}
function itemStatMult(item) { return 1 + item.up * 0.1; }
function itemUpgradeCost(item) {
  const r = ITEM_RARITY_ORDER.indexOf(item.rarity) + 1, n = item.up + 1;
  return { coins: Math.round(120 * Math.pow(n, 1.6) * r), shard: n >= 6 ? (n - 5) * r : 0 };
}
function itemSalvage(item) { return Math.round((20 + item.ilvl * 3) * RARITY[item.rarity].mult * (1 + item.up * 0.3)); }
const MAX_ITEM_UP = 10;
const INVENTORY_MAX = 100;
