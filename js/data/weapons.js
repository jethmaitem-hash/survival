'use strict';
// =====================================================================
// ARMORY WEAPONS — auto-firing arcane firearms acquired during a run.
// Each has rarity, 8 upgrade levels, and an evolution recipe:
// max level + a specific temporary upgrade + Weapon Mastery 3.
// =====================================================================
const RARITY = {
  common: { name: 'Common', color: '#c8ccd4', mult: 1, w: 60, n: 1 },
  rare: { name: 'Rare', color: '#4aa0ff', mult: 1.3, w: 28, n: 2 },
  epic: { name: 'Epic', color: '#c060ff', mult: 1.7, w: 10, n: 3 },
  legendary: { name: 'Legendary', color: '#ff9a20', mult: 2.3, w: 2.5, n: 4 },
};
const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'];

// stat keys: dmg (×Attack), cd (s), range, speed, count, spread, crit, pierce, special keys
const WEAPONS = {
  rifle: {
    name: 'Assault Rifle', kind: 'bullet', unlock: 0, dmg: 0.5, cd: 0.2, range: 520, speed: 950, count: 1, spread: 0.06, crit: 0.05, pierce: 0, sfx: 'gun', target: 'nearest',
    desc: 'Steady stream of runed bullets at the nearest enemy.', look: { shape: 'rifle', body: '#5a3a24', metal: '#8a909c', accent: '#d4a63a' }, proj: { sprite: 'bullet', color: '#ffd060' },
    evo: { into: 'stormrifle', need: 'atkspd' },
  },
  shotgun: {
    name: 'Shotgun', kind: 'shotgun', unlock: 0, dmg: 0.6, cd: 0.95, range: 260, speed: 780, count: 6, spread: 0.6, crit: 0.03, pierce: 1, sfx: 'shotgun', target: 'nearest', knock: 40,
    desc: 'Close-range spread of pellets with knockback.', look: { shape: 'shotgun', body: '#6a3a20', metal: '#9aa0ac', accent: '#c08030' }, proj: { sprite: 'bullet', color: '#ffb040' },
    evo: { into: 'dragonshotgun', need: 'dmg' },
  },
  sniper: {
    name: 'Sniper Rifle', kind: 'bullet', unlock: 900, dmg: 3.2, cd: 1.6, range: 950, speed: 2200, count: 1, spread: 0, crit: 0.25, pierce: 3, sfx: 'sniper', target: 'strongest',
    desc: 'Targets the toughest enemy with a piercing, high-crit round.', look: { shape: 'sniper', body: '#3a3a44', metal: '#7a808c', accent: '#60c0ff', glow: null }, proj: { sprite: 'bolt', color: '#c0f0ff', len: 34 },
    evo: { into: 'phantompiercer', need: 'crit' },
  },
  mg: {
    name: 'Machine Gun', kind: 'bullet', unlock: 1400, dmg: 0.3, cd: 0.085, range: 470, speed: 1000, count: 1, spread: 0.22, crit: 0.03, pierce: 0, sfx: 'gun', target: 'nearest',
    desc: 'Extreme fire rate with wide spread.', look: { shape: 'mg', body: '#4a4a50', metal: '#7a808c', accent: '#d4a63a' }, proj: { sprite: 'bullet', color: '#fff080' },
    evo: { into: 'gatling', need: 'proj' },
  },
  rocket: {
    name: 'Rocket Launcher', kind: 'rocket', unlock: 1800, dmg: 2.4, cd: 1.8, range: 620, speed: 420, count: 1, spread: 0.1, crit: 0.05, pierce: 0, explode: 85, sfx: 'rocket', target: 'densest',
    desc: 'Slow rockets that explode in a wide radius.', look: { shape: 'rocket', body: '#4a5a3a', metal: '#8a909c', accent: '#e04030' }, proj: { sprite: 'rocket', color: '#e04030' },
    evo: { into: 'meteorlauncher', need: 'explrad' },
  },
  flame: {
    name: 'Flamethrower', kind: 'flame', unlock: 1600, dmg: 0.32, cd: 0.07, range: 200, speed: 380, count: 1, spread: 0.35, crit: 0.0, pierce: 99, burn: 0.6, sfx: 'flame', target: 'nearest',
    desc: 'Short-range torrent of fire that ignites enemies.', look: { shape: 'flame', body: '#5a3a24', metal: '#9a8a7a', accent: '#e05020' }, proj: { color: '#ff7020' },
    evo: { into: 'infernocannon', need: 'dmg' },
  },
  laser: {
    name: 'Laser Gun', kind: 'laser', unlock: 2400, dmg: 1.4, cd: 0.7, range: 600, speed: 0, count: 1, spread: 0, crit: 0.08, pierce: 99, width: 10, sfx: 'laser', target: 'nearest',
    desc: 'Instant beam that pierces every enemy in a line.', look: { shape: 'laser', body: '#3a3a5a', metal: '#b0b8d0', accent: '#40ffff', glow: '#40ffff', runes: true }, proj: { color: '#40ffff' },
    evo: { into: 'prism', need: 'critdmg' },
  },
  grenade: {
    name: 'Grenade Launcher', kind: 'grenade', unlock: 2000, dmg: 2.0, cd: 1.4, range: 480, speed: 1.0, count: 1, spread: 0.3, crit: 0.05, pierce: 0, explode: 80, sfx: 'grenade', target: 'random',
    desc: 'Lobs grenades that explode on landing.', look: { shape: 'grenade', body: '#4a5a3a', metal: '#7a808c', accent: '#c0a040' }, proj: { sprite: 'grenade', color: '#5a7a3a' },
    evo: { into: 'cluster', need: 'expldmg' },
  },
  // ---------- evolutions ----------
  stormrifle: { name: 'Rapid Storm Rifle', evolved: true, base: 'rifle', kind: 'bullet', dmg: 0.8, cd: 0.1, range: 600, speed: 1200, count: 2, spread: 0.08, crit: 0.1, pierce: 1, chain: 2, sfx: 'gun', target: 'nearest', desc: 'Bullets crackle with lightning and chain between foes.', look: { shape: 'rifle', body: '#2a3a6a', metal: '#c0c8e0', accent: '#ffe040', glow: '#ffe040', runes: true }, proj: { sprite: 'bolt', color: '#ffe860', len: 20 } },
  dragonshotgun: { name: 'Dragon Breath Shotgun', evolved: true, base: 'shotgun', kind: 'shotgun', dmg: 1.0, cd: 0.8, range: 320, speed: 820, count: 10, spread: 0.75, crit: 0.05, pierce: 2, burn: 1.2, knock: 60, sfx: 'shotgun', target: 'nearest', desc: 'Pellets of dragonfire that set the ground ablaze.', look: { shape: 'shotgun', body: '#5a1a14', metal: '#e0a040', accent: '#ff6020', glow: '#ff6020', runes: true }, proj: { sprite: 'orb', color: '#ff6020', r: 4 } },
  phantompiercer: { name: 'Phantom Piercer', evolved: true, base: 'sniper', kind: 'bullet', dmg: 6, cd: 1.3, range: 1200, speed: 2600, count: 1, spread: 0, crit: 0.45, pierce: 999, homing: 4, critExplode: 90, sfx: 'sniper', target: 'strongest', desc: 'Spectral rounds pierce everything; crits explode.', look: { shape: 'sniper', body: '#2a2a44', metal: '#c0f0ff', accent: '#a0f0ff', glow: '#a0f0ff', runes: true }, proj: { sprite: 'bolt', color: '#a0f0ff', len: 44 } },
  gatling: { name: 'Gatling Tempest', evolved: true, base: 'mg', kind: 'bullet', dmg: 0.45, cd: 0.05, range: 520, speed: 1150, count: 2, spread: 0.3, crit: 0.06, pierce: 1, sfx: 'gun', target: 'nearest', desc: 'Twin barrels sweep a hurricane of lead.', look: { shape: 'mg', body: '#2a2a30', metal: '#d0b060', accent: '#ff8020', glow: '#ffb040', runes: true }, proj: { sprite: 'bullet', color: '#ffb040' } },
  meteorlauncher: { name: 'Meteor Launcher', evolved: true, base: 'rocket', kind: 'meteor', dmg: 5, cd: 1.5, range: 700, speed: 0, count: 2, spread: 0, crit: 0.08, pierce: 0, explode: 140, burnZone: true, sfx: 'rocket', target: 'densest', desc: 'Calls down burning meteors that leave fire zones.', look: { shape: 'rocket', body: '#5a2a14', metal: '#e0a040', accent: '#ff6020', glow: '#ff6020', runes: true }, proj: { sprite: 'meteor', color: '#ff6020' } },
  infernocannon: { name: 'Inferno Cannon', evolved: true, base: 'flame', kind: 'flame', dmg: 0.6, cd: 0.05, range: 300, speed: 480, count: 2, spread: 0.45, crit: 0.03, pierce: 99, burn: 1.5, burnZone: true, sfx: 'flame', target: 'nearest', desc: 'A roaring inferno that leaves scorched earth.', look: { shape: 'flame', body: '#3a1410', metal: '#e0a040', accent: '#ff3010', glow: '#ff5020', runes: true }, proj: { color: '#ff4010' } },
  prism: { name: 'Prism Annihilator', evolved: true, base: 'laser', kind: 'laser', dmg: 2.6, cd: 0.55, range: 720, speed: 0, count: 3, spread: 0.35, crit: 0.12, pierce: 99, width: 14, sfx: 'laser', target: 'nearest', desc: 'Splits into three rainbow beams of annihilation.', look: { shape: 'laser', body: '#2a2a4a', metal: '#ffffff', accent: '#ff60ff', glow: '#ff80ff', runes: true }, proj: { color: '#ff80ff', rainbow: true } },
  cluster: { name: 'Cluster Cataclysm', evolved: true, base: 'grenade', kind: 'grenade', dmg: 3.2, cd: 1.2, range: 520, speed: 1.0, count: 2, spread: 0.4, crit: 0.06, pierce: 0, explode: 100, cluster: 5, sfx: 'grenade', target: 'random', desc: 'Grenades burst into a chain of cluster bombs.', look: { shape: 'grenade', body: '#3a2a4a', metal: '#c0a0ff', accent: '#ff60a0', glow: '#ff60a0', runes: true }, proj: { sprite: 'grenade', color: '#a040ff' } },
};
for (const id in WEAPONS) WEAPONS[id].id = id;
const ARMORY_IDS = ['rifle', 'shotgun', 'sniper', 'mg', 'rocket', 'flame', 'laser', 'grenade'];
// per-level bonuses (level 2..8)
const WEAPON_LEVELS = [
  null, null,
  { dmg: 0.2, t: '+20% damage' }, { count: 1, t: '+1 projectile' }, { dmg: 0.25, t: '+25% damage' },
  { cd: 0.15, t: '-15% cooldown' }, { dmg: 0.3, t: '+30% damage' }, { count: 1, pierce: 1, t: '+1 projectile, +1 pierce' }, { dmg: 0.4, cd: 0.1, t: '+40% damage, -10% cooldown (MAX)' },
];
const MAX_WEAPON_LEVEL = 8;
const MASTERY_XP = [0, 0, 80, 250, 600, 1200, 2200, 3800, 6000, 9000, 14000];
const MAX_MASTERY = 10;
const REFINE_COST = { rare: { coins: 1500, shard: 5 }, epic: { coins: 6000, shard: 20 }, legendary: { coins: 20000, shard: 60, core: 4 } };
