'use strict';
// =====================================================================
// TEMPORARY RUN UPGRADES (level-up choices). 29 upgrades in 5 categories.
// Each rolls a rarity (Common/Rare/Epic/Legendary) scaling its value.
// =====================================================================
const UPGRADES = {
  // OFFENSIVE
  dmg: { cat: 'Offensive', name: 'Might', icon: 'atk', stat: 'atkPct', val: 0.2, max: 10, fmt: 'pct', label: 'Damage' },
  atkspd: { cat: 'Offensive', name: 'Haste', icon: 'atkSpd', stat: 'atkSpd', val: 0.15, max: 8, fmt: 'pct', label: 'Attack speed' },
  crit: { cat: 'Offensive', name: 'Precision', icon: 'crit', stat: 'crit', val: 0.05, max: 8, fmt: 'pct', label: 'Critical chance' },
  critdmg: { cat: 'Offensive', name: 'Brutality', icon: 'critDmg', stat: 'critDmg', val: 0.3, max: 8, fmt: 'pct', label: 'Critical damage' },
  proj: { cat: 'Offensive', name: 'Multishot', icon: 'proj', stat: 'projCount', val: 1, max: 4, fmt: 'flat', label: 'Projectile count', flat: true },
  pierce: { cat: 'Offensive', name: 'Penetration', icon: 'pierce', stat: 'pierce', val: 1, max: 4, fmt: 'flat', label: 'Projectile penetration', flat: true },
  expldmg: { cat: 'Offensive', name: 'Demolition', icon: 'expl', stat: 'explDmg', val: 0.25, max: 6, fmt: 'pct', label: 'Explosion & slam damage' },
  range: { cat: 'Offensive', name: 'Long Reach', icon: 'range', stat: 'range', val: 0.2, max: 5, fmt: 'pct', label: 'Weapon range' },
  explrad: { cat: 'Offensive', name: 'Shockwave', icon: 'explRad', stat: 'explRad', val: 0.2, max: 5, fmt: 'pct', label: 'Explosion & slam radius' },
  // DEFENSIVE
  maxhp: { cat: 'Defensive', name: 'Vitality', icon: 'hp', stat: 'hpPct', val: 0.25, max: 8, fmt: 'pct', label: 'Maximum HP', heal: true },
  armor: { cat: 'Defensive', name: 'Plating', icon: 'armor', stat: 'armorPct', val: 0.1, max: 6, fmt: 'pct', label: 'Armor', extra: { armor: 6 } },
  shield: { cat: 'Defensive', name: 'Barrier', icon: 'shield', stat: 'shieldPct', val: 0.2, max: 5, fmt: 'pct', label: 'Shield (of max HP)' },
  regen: { cat: 'Defensive', name: 'Regeneration', icon: 'regen', stat: 'regen', val: 1.5, max: 6, fmt: 'flat', label: 'HP regeneration/s' },
  dodge: { cat: 'Defensive', name: 'Evasion', icon: 'dodge', stat: 'dodge', val: 0.05, max: 5, fmt: 'pct', label: 'Dodge chance' },
  lifesteal: { cat: 'Defensive', name: 'Vampirism', icon: 'lifesteal', stat: 'lifesteal', val: 0.03, max: 5, fmt: 'pct', label: 'Life steal' },
  resist: { cat: 'Defensive', name: 'Warding', icon: 'resist', stat: 'resist', val: 0.1, max: 5, fmt: 'pct', label: 'Elemental resistance' },
  // MOVEMENT
  speed: { cat: 'Movement', name: 'Swiftness', icon: 'speed', stat: 'speedPct', val: 0.1, max: 6, fmt: 'pct', label: 'Movement speed' },
  dashcd: { cat: 'Movement', name: 'Quickstep', icon: 'dash', stat: 'dashCd', val: 0.12, max: 4, fmt: 'pct', label: 'Dash cooldown reduction' },
  dashdist: { cat: 'Movement', name: 'Long Stride', icon: 'dashDist', stat: 'dashDist', val: 0.2, max: 4, fmt: 'pct', label: 'Dash distance' },
  // UTILITY
  xp: { cat: 'Utility', name: 'Wisdom', icon: 'xp', stat: 'xpMult', val: 0.15, max: 6, fmt: 'pct', label: 'XP gain' },
  pickup: { cat: 'Utility', name: 'Magnetism', icon: 'pickup', stat: 'pickupPct', val: 0.25, max: 5, fmt: 'pct', label: 'Pickup range' },
  gold: { cat: 'Utility', name: 'Greed', icon: 'gold', stat: 'goldMult', val: 0.2, max: 5, fmt: 'pct', label: 'Coin gain' },
  rare: { cat: 'Utility', name: 'Fortune', icon: 'rare', stat: 'rareDrop', val: 0.2, max: 5, fmt: 'pct', label: 'Rare drop chance' },
  cdr: { cat: 'Utility', name: 'Focus', icon: 'cdr', stat: 'abilityCdr', val: 0.08, max: 5, fmt: 'pct', label: 'Ability cooldown reduction' },
  ultcharge: { cat: 'Utility', name: 'Momentum', icon: 'ult', stat: 'ultCharge', val: 0.2, max: 5, fmt: 'pct', label: 'Ultimate charge rate' },
  // SPECIAL
  freeze: { cat: 'Special', name: 'Frostbite', icon: 'freeze', stat: 'freezeCh', val: 0.05, max: 5, fmt: 'pct', label: 'Freeze chance' },
  burn: { cat: 'Special', name: 'Ignite', icon: 'burn', stat: 'burnCh', val: 0.08, max: 5, fmt: 'pct', label: 'Burn chance' },
  poison: { cat: 'Special', name: 'Venom', icon: 'poison', stat: 'poisonCh', val: 0.08, max: 5, fmt: 'pct', label: 'Poison chance' },
  spirit: { cat: 'Special', name: 'Guardian Spirit', icon: 'spirit', stat: 'spirits', val: 1, max: 3, fmt: 'flat', label: 'Protective spirit', flat: true },
};
for (const id in UPGRADES) UPGRADES[id].id = id;
const UP_RARITY_MULT = { common: 1, rare: 1.5, epic: 2.2, legendary: 3.2 };
function upgradeValue(id, rarity) {
  const U = UPGRADES[id];
  if (U.flat && (U.stat === 'projCount' || U.stat === 'pierce' || U.stat === 'spirits')) return rarity === 'legendary' ? 2 * U.val : U.val;
  return +(U.val * UP_RARITY_MULT[rarity]).toFixed(3);
}
function upgradeText(id, rarity) {
  const U = UPGRADES[id], v = upgradeValue(id, rarity);
  return U.fmt === 'pct' ? `${U.label} +${Math.round(v * 100)}%` : `${U.label} +${v}`;
}

// In-run pickups ("consumable equipment")
const PICKUPS = {
  potion: { name: 'Health Potion', desc: 'Restores 30% HP' },
  shieldorb: { name: 'Shield Orb', desc: 'Grants a 40% max HP shield' },
  dmgboost: { name: 'Damage Boost', desc: '+50% damage for 10s' },
  speedboost: { name: 'Speed Boost', desc: '+40% move speed for 10s' },
  magnet: { name: 'Magnet', desc: 'Pulls in all XP orbs' },
  bomb: { name: 'Bomb', desc: 'Damages all enemies on screen' },
  invuln: { name: 'Invincibility', desc: 'Invulnerable for 6s' },
  ultorb: { name: 'Ability Crystal', desc: 'Resets your ability cooldown and charges your ultimate by 25%' },
  goldchest: { name: 'Gold Chest', desc: 'Coins and a free upgrade' },
  legendchest: { name: 'Legendary Chest', desc: 'Equipment, coins and a legendary upgrade' },
  bosschest: { name: 'Boss Chest', desc: 'Boss rewards' },
};
