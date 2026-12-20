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
const EQ_STATS = {
  helmet: [['hp', 14], ['armor', 3], ['resist', 0.04], ['cdr', 0.03], ['xpMult', 0.05]],
  chest: [['hp', 22], ['armor', 5], ['dr', 0.02], ['regen', 0.6], ['hpPct', 0.04]],
  gloves: [['atkPct', 0.05], ['atkSpd', 0.04], ['crit', 0.02], ['critDmg', 0.08], ['lifesteal', 0.006]],
  boots: [['speedPct', 0.04], ['dodge', 0.02], ['dashCd', 0.05], ['pickupPct', 0.08], ['hp', 10]],
  weapon: [['atk', 2.2], ['atkPct', 0.06], ['crit', 0.02], ['critDmg', 0.1], ['atkSpd', 0.04]],
  ring: [['crit', 0.02], ['critDmg', 0.1], ['lifesteal', 0.008], ['goldMult', 0.08], ['rareDrop', 0.06]],
  amulet: [['abilityDmg', 0.08], ['ultCharge', 0.08], ['xpMult', 0.06], ['resist', 0.05], ['abilityCdr', 0.04]],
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
};
const UNIQUE_IDS = Object.keys(UNIQUES);
const EQ_PREFIX = { common: ['Worn', 'Plain', 'Sturdy'], rare: ['Fine', 'Tempered', 'Gleaming'], epic: ['Runed', 'Exalted', 'Mystic'], legendary: ['Mythforged', 'Ancient', 'Divine'] };
const EQ_SUFFIX = { atkPct: 'of Power', crit: 'of Precision', hp: 'of the Bear', armor: 'of Iron', speedPct: 'of the Wind', lifesteal: 'of the Leech', xpMult: 'of Wisdom', goldMult: 'of Greed', resist: 'of Warding', abilityDmg: 'of Sorcery', critDmg: 'of Slaughter', dodge: 'of Shadows', regen: 'of Mending', atkSpd: 'of Haste', atk: 'of Might' };

function rollRarity(luck = 0, minRarity = 'common') {
  const r = weightedPick(RARITY_ORDER, (k) => RARITY[k].w * (k === 'common' ? 1 : 1 + luck));
  return RARITY_ORDER.indexOf(r) < RARITY_ORDER.indexOf(minRarity) ? minRarity : r;
}
// generate a random equipment item
function genItem(ilvl, luck = 0, forceRarity, forceSlot, arch) {
  const rarity = forceRarity || rollRarity(luck);
  const slot = forceSlot || pick(SLOTS);
  const tierIdx = clamp(Math.floor(ilvl / 10) + RARITY_ORDER.indexOf(rarity) - 1, 0, 4);
  let itemArch = null, base;
  if (slot === 'weapon') { itemArch = arch || pick(BASE_CLASSES); base = EQ_WEAPON_BASES[itemArch][tierIdx]; }
  else base = EQ_BASES[slot][tierIdx];
  const pool = shuffle(EQ_STATS[slot].slice());
  const n = RARITY[rarity].n;
  const scale = (1 + ilvl * 0.035) * RARITY[rarity].mult;
  const stats = {};
  for (let i = 0; i < Math.min(n, pool.length); i++) { const [k, v] = pool[i]; stats[k] = +(v * scale * rand(0.85, 1.15)).toFixed(4); }
  let unique = null;
  if (rarity === 'legendary' || (rarity === 'epic' && chance(0.25))) unique = pick(UNIQUE_IDS);
  const mainStat = Object.keys(stats)[0];
  const name = unique ? `${UNIQUES[unique].name} ${base}` : `${pick(EQ_PREFIX[rarity])} ${base} ${EQ_SUFFIX[mainStat] || ''}`.trim();
  return { id: 'i' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), slot, rarity, ilvl, base, name, stats, unique, arch: itemArch, up: 0 };
}
function itemStatMult(item) { return 1 + item.up * 0.1; }
function itemUpgradeCost(item) {
  const r = RARITY_ORDER.indexOf(item.rarity) + 1, n = item.up + 1;
  return { coins: Math.round(120 * Math.pow(n, 1.6) * r), shard: n >= 6 ? (n - 5) * r : 0 };
}
function itemSalvage(item) { return Math.round((20 + item.ilvl * 3) * RARITY[item.rarity].mult * (1 + item.up * 0.3)); }
const MAX_ITEM_UP = 10;
const INVENTORY_MAX = 100;
