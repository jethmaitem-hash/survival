'use strict';
// =====================================================================
// ARMORY WEAPONS — auto-firing secondary weapons acquired during a run,
// four per class line (Warrior steel, Archer bows, Mage spells, Assassin blades).
// Each has rarity, 8 upgrade levels, and an evolution recipe:
// max level + a specific in-run upgrade card (no meta requirement).
// =====================================================================
const RARITY = {
  common: { name: 'Common', color: '#c8ccd4', mult: 1, w: 60, n: 1 },
  rare: { name: 'Rare', color: '#4aa0ff', mult: 1.3, w: 28, n: 2 },
  epic: { name: 'Epic', color: '#c060ff', mult: 1.7, w: 10, n: 3 },
  legendary: { name: 'Legendary', color: '#ff9a20', mult: 2.3, w: 2.5, n: 4 },
};
const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'];
// Mythic exists only for equipment found high in the tower (floor 40+)
RARITY.mythic = { name: 'Mythic', color: '#ff3c6e', mult: 3.1, w: 0, n: 5 };
const ITEM_RARITY_ORDER = RARITY_ORDER.concat('mythic');

// stat keys: dmg (×Attack), cd (s), range, speed, count, spread, crit, pierce, special keys
const WEAPONS = {
  rifle: {
    name: 'Repeating Crossbow', arch: 'archer', kind: 'bullet', unlock: 0, dmg: 0.5, cd: 0.2, range: 520, speed: 950, count: 1, spread: 0.06, crit: 0.05, pierce: 0, sfx: 'bow', target: 'nearest',
    desc: 'Rapid volley of runed bolts at the nearest enemy.', look: {}, wart: { type: 'crossbow', color: '#8a8f9a', hilt: '#6b4426' }, proj: { sprite: 'arrow', color: '#e8d8a0' },
    evo: { into: 'stormrifle', need: 'atkspd' },
  },
  shotgun: {
    name: 'Scatter Bow', arch: 'archer', kind: 'shotgun', unlock: 0, dmg: 0.6, cd: 0.95, range: 260, speed: 780, count: 6, spread: 0.6, crit: 0.03, pierce: 1, sfx: 'bow', target: 'nearest', knock: 40,
    desc: 'Looses a close-range spread of arrows that knock foes back.', look: {}, wart: { type: 'bow', color: '#8a5a2c', trim: '#d4a63a' }, proj: { sprite: 'arrow', color: '#f0d090' },
    evo: { into: 'dragonshotgun', need: 'dmg' },
  },
  sniper: {
    name: 'Ballista Longbow', arch: 'archer', kind: 'bullet', unlock: 900, dmg: 3.2, cd: 1.6, range: 950, speed: 2200, count: 1, spread: 0, crit: 0.25, pierce: 3, sfx: 'bow', target: 'strongest',
    desc: 'Targets the toughest enemy with a piercing, high-crit siege arrow.', look: {}, wart: { type: 'bow', color: '#5a3a24', trim: '#60c0ff', size: 1.25 }, proj: { sprite: 'bolt', color: '#c0f0ff', len: 34 },
    evo: { into: 'phantompiercer', need: 'crit' },
  },
  mg: {
    name: 'Storm Quiver', arch: 'archer', kind: 'bullet', unlock: 1400, dmg: 0.3, cd: 0.085, range: 470, speed: 1000, count: 1, spread: 0.22, crit: 0.03, pierce: 0, sfx: 'bow', target: 'nearest',
    desc: 'An enchanted quiver that fires arrows at blistering speed.', look: {}, wart: { type: 'bow', color: '#4a6a3a', trim: '#fff080' }, proj: { sprite: 'arrow', color: '#fff0a0' },
    evo: { into: 'gatling', need: 'proj' },
  },
  rocket: {
    name: 'Fireball Staff', arch: 'mage', kind: 'rocket', unlock: 1600, dmg: 2.4, cd: 1.8, range: 620, speed: 420, count: 1, spread: 0.1, crit: 0.05, pierce: 0, explode: 85, sfx: 'magic', target: 'densest',
    desc: 'Hurls slow, homing fireballs that explode in a wide radius.', look: {}, wart: { type: 'staff', gem: '#ff6020', glow: '#ff4010', hilt2: '#c9a227' }, proj: { sprite: 'orb', color: '#ff7030' },
    evo: { into: 'meteorlauncher', need: 'explrad' },
  },
  flame: {
    name: 'Dragonfire Tome', arch: 'mage', kind: 'flame', unlock: 0, dmg: 0.32, cd: 0.07, range: 200, speed: 380, count: 1, spread: 0.35, crit: 0.0, pierce: 99, burn: 0.6, sfx: 'flame', target: 'nearest',
    desc: 'A spellbook that breathes a short-range torrent of fire.', look: {}, wart: { type: 'book', color: '#7a2a1a', gem: '#ff8030' }, proj: { color: '#ff7020' },
    evo: { into: 'infernocannon', need: 'dmg' },
  },
  laser: {
    name: 'Arcane Ray', arch: 'mage', kind: 'laser', unlock: 0, dmg: 1.4, cd: 0.7, range: 600, speed: 0, count: 1, spread: 0, crit: 0.08, pierce: 99, width: 10, sfx: 'laser', target: 'nearest',
    desc: 'An instant beam of pure arcana that pierces every enemy in a line.', look: {}, wart: { type: 'staff', head: 'star', gem: '#40ffff', glow: '#40e0ff' }, proj: { color: '#40ffff' },
    evo: { into: 'prism', need: 'critdmg' },
  },
  grenade: {
    name: 'Frost Bomb Orb', arch: 'mage', kind: 'grenade', unlock: 2200, dmg: 2.0, cd: 1.4, range: 480, speed: 1.0, count: 1, spread: 0.3, crit: 0.05, pierce: 0, explode: 80, frost: true, sfx: 'magic', target: 'random',
    desc: 'Lobs orbs of ice that burst and chill enemies on landing.', look: {}, wart: { type: 'orb', color: '#80d8ff', glow: '#40b0ff' }, proj: { sprite: 'orb', color: '#a0e8ff' },
    evo: { into: 'cluster', need: 'expldmg' },
  },
  // ---------- WARRIOR set: thrown steel, orbiting blades, ground slams ----------
  throwaxe: {
    name: 'Throwing Axes', arch: 'warrior', kind: 'bullet', unlock: 0, dmg: 1.5, cd: 1.05, range: 380, speed: 520, count: 1, spread: 0.3, crit: 0.05, pierce: 2, knock: 40, spin: true, sfx: 'heavy', target: 'nearest',
    desc: 'Hurls spinning axes that cleave through several enemies.', wart: { type: 'axe', color: '#c8ccd4' }, proj: { sprite: 'axe', color: '#c8ccd4', r: 9 },
    evo: { into: 'cycloneaxes', need: 'dmg' },
  },
  orbitblades: {
    name: 'Orbiting Blades', arch: 'warrior', kind: 'orbit', unlock: 0, dmg: 0.75, cd: 0.45, range: 80, speed: 3.2, count: 2, spread: 0, crit: 0.05, pierce: 0, knock: 25, sfx: 'swing', target: 'nearest',
    desc: 'Enchanted swords circle you, cutting anything that gets close.', wart: { type: 'sword', color: '#d8e0f0' }, proj: { sprite: 'sword', color: '#d8e0f0' },
    evo: { into: 'bladestorm', need: 'atkspd' },
  },
  quake: {
    name: 'Earthshaker', arch: 'warrior', kind: 'pulse', unlock: 1600, dmg: 1.7, cd: 2.6, range: 120, speed: 0, count: 1, spread: 0, crit: 0.05, pierce: 0, explode: 120, knock: 70, stun: 0.4, sfx: 'slam', target: 'nearest',
    desc: 'Periodically slams the ground, damaging, knocking back and stunning nearby foes.', wart: { type: 'hammer', color: '#a0a8b8' }, proj: { color: '#d0b080' },
    evo: { into: 'titanquake', need: 'armor' },
  },
  windslash: {
    name: 'Wind Slash', arch: 'warrior', kind: 'bullet', unlock: 2200, dmg: 1.3, cd: 1.3, range: 440, speed: 620, count: 1, spread: 0.2, crit: 0.08, pierce: 99, sfx: 'swing', target: 'nearest',
    desc: 'Releases a crescent of wind that slices through every enemy in a line.', wart: { type: 'greatsword', color: '#c0e8ff' }, proj: { sprite: 'slash', color: '#c0f0ff', r: 16 },
    evo: { into: 'tempestslash', need: 'critdmg' },
  },
  // ---------- ASSASSIN set: thrown stars, daggers, poison, shadow ----------
  starfan: {
    name: 'Shuriken Fan', arch: 'assassin', kind: 'shotgun', unlock: 0, dmg: 0.75, cd: 0.9, range: 420, speed: 700, count: 3, spread: 0.5, crit: 0.1, pierce: 1, spin: true, sfx: 'dagger', target: 'nearest',
    desc: 'Throws a fan of spinning shuriken.', wart: { type: 'shuriken', color: '#c0c8d4' }, proj: { sprite: 'shuriken', color: '#c0c8d4', r: 6 },
    evo: { into: 'hurricanestars', need: 'proj' },
  },
  kunai: {
    name: 'Throwing Kunai', arch: 'assassin', kind: 'bullet', unlock: 0, dmg: 0.6, cd: 0.32, range: 460, speed: 920, count: 1, spread: 0.08, crit: 0.15, pierce: 0, sfx: 'dagger', target: 'nearest',
    desc: 'A rapid stream of precise, high-crit throwing knives.', wart: { type: 'dagger', color: '#d8dde8' }, proj: { sprite: 'dagger', color: '#d8dde8', r: 5 },
    evo: { into: 'phantomkunai', need: 'crit' },
  },
  venomflask: {
    name: 'Venom Flask', arch: 'assassin', kind: 'grenade', unlock: 1600, dmg: 1.1, cd: 1.6, range: 440, speed: 1.0, count: 1, spread: 0.3, crit: 0.05, pierce: 0, explode: 70, poisonZone: true, sfx: 'grenade', target: 'densest',
    desc: 'Lobs flasks that shatter into lingering poison clouds.', wart: { type: 'orb', color: '#70e040' }, proj: { sprite: 'grenade', color: '#60c040' },
    evo: { into: 'plaguecauldron', need: 'poison' },
  },
  shadoworbit: {
    name: 'Shadow Ring', arch: 'assassin', kind: 'orbit', unlock: 2200, dmg: 0.6, cd: 0.35, range: 62, speed: 4.5, count: 3, spread: 0, crit: 0.12, pierce: 0, knock: 10, sfx: 'dagger', target: 'nearest',
    desc: 'Shadow daggers whirl tightly around you.', wart: { type: 'dagger', color: '#b080ff' }, proj: { sprite: 'dagger', color: '#b080ff' },
    evo: { into: 'eclipsering', need: 'dodge' },
  },
  // ---------- evolutions ----------
  stormrifle: { name: 'Thunderbolt Repeater', evolved: true, base: 'rifle', kind: 'bullet', dmg: 0.8, cd: 0.1, range: 600, speed: 1200, count: 2, spread: 0.08, crit: 0.1, pierce: 1, chain: 2, sfx: 'bow', target: 'nearest', desc: 'Bolts crackle with lightning and chain between foes.', look: {}, wart: { type: 'crossbow', color: '#c0c8e0', hilt: '#2a3a6a', glow: '#ffe040' }, proj: { sprite: 'bolt', color: '#ffe860', len: 20 } },
  dragonshotgun: { name: 'Dragonfire Volley', evolved: true, base: 'shotgun', kind: 'shotgun', dmg: 1.0, cd: 0.8, range: 320, speed: 820, count: 10, spread: 0.75, crit: 0.05, pierce: 2, burn: 1.2, knock: 60, sfx: 'bow', target: 'nearest', desc: 'A spread of flaming arrows that sets the ground ablaze.', look: {}, wart: { type: 'bow', color: '#5a1a14', trim: '#ff6020', glow: '#ff6020' }, proj: { sprite: 'orb', color: '#ff6020', r: 4 } },
  phantompiercer: { name: 'Phantom Longbow', evolved: true, base: 'sniper', kind: 'bullet', dmg: 6, cd: 1.3, range: 1200, speed: 2600, count: 1, spread: 0, crit: 0.45, pierce: 999, homing: 4, critExplode: 90, sfx: 'bow', target: 'strongest', desc: 'Spectral arrows pierce everything; crits explode.', look: {}, wart: { type: 'bow', color: '#2a2a44', trim: '#a0f0ff', glow: '#a0f0ff', size: 1.25 }, proj: { sprite: 'bolt', color: '#a0f0ff', len: 44 } },
  gatling: { name: 'Arrow Tempest', evolved: true, base: 'mg', kind: 'bullet', dmg: 0.45, cd: 0.05, range: 520, speed: 1150, count: 2, spread: 0.3, crit: 0.06, pierce: 1, sfx: 'bow', target: 'nearest', desc: 'A hurricane of twin arrows sweeps the field.', look: {}, wart: { type: 'bow', color: '#2a2a30', trim: '#ffb040', glow: '#ffb040' }, proj: { sprite: 'bullet', color: '#ffb040' } },
  meteorlauncher: { name: 'Meteor Staff', evolved: true, base: 'rocket', kind: 'meteor', dmg: 5, cd: 1.5, range: 700, speed: 0, count: 2, spread: 0, crit: 0.08, pierce: 0, explode: 140, burnZone: true, sfx: 'magic', target: 'densest', desc: 'Calls down burning meteors that leave fire zones.', look: {}, wart: { type: 'staff', head: 'skull', gem: '#ff6020', glow: '#ff6020' }, proj: { sprite: 'meteor', color: '#ff6020' } },
  infernocannon: { name: 'Inferno Grimoire', evolved: true, base: 'flame', kind: 'flame', dmg: 0.6, cd: 0.05, range: 300, speed: 480, count: 2, spread: 0.45, crit: 0.03, pierce: 99, burn: 1.5, burnZone: true, sfx: 'flame', target: 'nearest', desc: 'A roaring inferno that leaves scorched earth.', look: {}, wart: { type: 'book', color: '#3a1410', gem: '#ff3010' }, proj: { color: '#ff4010' } },
  prism: { name: 'Prismatic Ray', evolved: true, base: 'laser', kind: 'laser', dmg: 2.6, cd: 0.55, range: 720, speed: 0, count: 3, spread: 0.35, crit: 0.12, pierce: 99, width: 14, sfx: 'laser', target: 'nearest', desc: 'Splits into three rainbow beams of annihilation.', look: {}, wart: { type: 'staff', head: 'crescent', gem: '#ff80ff', glow: '#ff80ff' }, proj: { color: '#ff80ff', rainbow: true } },
  cluster: { name: 'Glacial Cataclysm', evolved: true, base: 'grenade', frost: true, kind: 'grenade', dmg: 3.2, cd: 1.2, range: 520, speed: 1.0, count: 2, spread: 0.4, crit: 0.06, pierce: 0, explode: 100, cluster: 5, sfx: 'magic', target: 'random', desc: 'Ice orbs shatter into a chain of freezing blasts.', look: {}, wart: { type: 'orb', color: '#c0f0ff', glow: '#60c0ff' }, proj: { sprite: 'grenade', color: '#a040ff' } },
  cycloneaxes: { name: 'Cyclone Axes', evolved: true, base: 'throwaxe', arch: 'warrior', kind: 'bullet', dmg: 2.4, cd: 0.8, range: 460, speed: 560, count: 3, spread: 0.6, crit: 0.08, pierce: 5, knock: 60, spin: true, homing: 2, sfx: 'heavy', target: 'nearest', desc: 'A storm of homing axes that cleave through crowds.', wart: { type: 'axe', color: '#ffb060', glow: '#ff8020' }, proj: { sprite: 'axe', color: '#ffb060', r: 10 } },
  bladestorm: { name: 'Blade Storm', evolved: true, base: 'orbitblades', arch: 'warrior', kind: 'orbit', dmg: 1.2, cd: 0.3, range: 105, speed: 4.2, count: 4, spread: 0, crit: 0.1, pierce: 0, knock: 40, sfx: 'swing', target: 'nearest', desc: 'Four radiant swords spin around you at blinding speed.', wart: { type: 'sword', color: '#ffe080', glow: '#ffd040' }, proj: { sprite: 'sword', color: '#ffe080', glow: true } },
  titanquake: { name: "Titan's Wrath", evolved: true, base: 'quake', arch: 'warrior', kind: 'pulse', dmg: 3, cd: 2.0, range: 170, speed: 0, count: 1, spread: 0, crit: 0.08, pierce: 0, explode: 170, knock: 110, stun: 0.8, aftershock: true, sfx: 'slam', target: 'nearest', desc: 'Earth-splitting slams followed by a second aftershock wave.', wart: { type: 'hammer', color: '#ffb060', glow: '#ff8020' }, proj: { color: '#ffb060' } },
  tempestslash: { name: 'Tempest Crescent', evolved: true, base: 'windslash', arch: 'warrior', kind: 'bullet', dmg: 2.1, cd: 1.0, range: 560, speed: 700, count: 3, spread: 0.7, crit: 0.12, pierce: 99, chain: 1, sfx: 'swing', target: 'nearest', desc: 'Three storm crescents that crackle with lightning.', wart: { type: 'greatsword', color: '#80e0ff', glow: '#40c0ff' }, proj: { sprite: 'slash', color: '#80e0ff', r: 18 } },
  hurricanestars: { name: 'Hurricane Stars', evolved: true, base: 'starfan', arch: 'assassin', kind: 'shotgun', dmg: 1.1, cd: 0.7, range: 480, speed: 760, count: 6, spread: 0.9, crit: 0.15, pierce: 3, homing: 2.5, spin: true, sfx: 'dagger', target: 'nearest', desc: 'A whirlwind of homing shuriken.', wart: { type: 'shuriken', color: '#ff80c0', glow: '#ff40a0' }, proj: { sprite: 'shuriken', color: '#ff80c0', r: 7 } },
  phantomkunai: { name: 'Phantom Kunai', evolved: true, base: 'kunai', arch: 'assassin', kind: 'bullet', dmg: 1.0, cd: 0.22, range: 540, speed: 1000, count: 2, spread: 0.12, crit: 0.3, pierce: 2, homing: 3, critExplode: 60, sfx: 'dagger', target: 'nearest', desc: 'Spectral knives seek their prey; critical hits burst in shadow.', wart: { type: 'dagger', color: '#c080ff', glow: '#a040ff' }, proj: { sprite: 'dagger', color: '#c080ff', r: 6 } },
  plaguecauldron: { name: 'Plague Cauldron', evolved: true, base: 'venomflask', arch: 'assassin', kind: 'grenade', dmg: 1.8, cd: 1.3, range: 500, speed: 1.0, count: 2, spread: 0.4, crit: 0.06, pierce: 0, explode: 95, poisonZone: true, cluster: 4, sfx: 'grenade', target: 'densest', desc: 'Flasks burst into chains of toxic explosions and wide plague clouds.', wart: { type: 'orb', color: '#40ffa0', glow: '#40ff80' }, proj: { sprite: 'grenade', color: '#40e080' } },
  eclipsering: { name: 'Eclipse Ring', evolved: true, base: 'shadoworbit', arch: 'assassin', kind: 'orbit', dmg: 1.0, cd: 0.25, range: 80, speed: 5.5, count: 6, spread: 0, crit: 0.2, pierce: 0, knock: 15, sfx: 'dagger', target: 'nearest', desc: 'Six void daggers form an eclipse around you.', wart: { type: 'dagger', color: '#8040ff', glow: '#6020ff' }, proj: { sprite: 'dagger', color: '#9060ff', glow: true } },
};
for (const id in WEAPONS) WEAPONS[id].id = id;
const ARMORY_IDS = Object.keys(WEAPONS).filter((k) => !WEAPONS[k].evolved);
// evolved weapons inherit the archetype of their base
for (const id in WEAPONS) if (WEAPONS[id].evolved && !WEAPONS[id].arch) WEAPONS[id].arch = WEAPONS[WEAPONS[id].base].arch;
const weaponsForArch = (arch) => ARMORY_IDS.filter((k) => WEAPONS[k].arch === arch);
const ARCH_NAMES = { warrior: 'Warrior', archer: 'Archer', mage: 'Mage', assassin: 'Assassin' };
// per-level bonuses (level 2..8)
const WEAPON_LEVELS = [
  null, null,
  { dmg: 0.2, t: '+20% damage' }, { count: 1, t: '+1 projectile' }, { dmg: 0.25, t: '+25% damage' },
  { cd: 0.15, t: '-15% cooldown' }, { dmg: 0.3, t: '+30% damage' }, { count: 1, pierce: 1, t: '+1 projectile, +1 pierce' }, { dmg: 0.4, cd: 0.1, t: '+40% damage, -10% cooldown (MAX)' },
];
const MAX_WEAPON_LEVEL = 8;
const MASTERY_XP = [0, 0, 80, 250, 600, 1200, 2200, 3800, 6000, 9000, 14000];
const MAX_MASTERY = 10;
// ARMORY LEVEL (build 13): mastery and refinement are one number per weapon. Kills raise it;
// it gives +5% damage per level and the weapon's starting rarity when it joins a run.
function armoryStartRarity(lvl) { return lvl >= 9 ? 'legendary' : lvl >= 6 ? 'epic' : lvl >= 3 ? 'rare' : 'common'; }
const MAX_RUN_WEAPONS = 3; // extra weapons per run; after that only their level-ups are offered
// legacy: refinement costs, used once to refund old saves
const REFINE_COST = { rare: { coins: 1500, shard: 5 }, epic: { coins: 6000, shard: 20 }, legendary: { coins: 20000, shard: 60, core: 4 } };
