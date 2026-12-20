'use strict';
// =====================================================================
// ENEMIES — stats, AI type, rewards, wave introduction.
// =====================================================================
// el = elemental type of their damage (resisted by Elemental Resistance)
const ENEMIES = {
  slime: { name: 'Slime', hp: 22, speed: 62, dmg: 6, xp: 1, r: 14, ai: 'slime', wave: 1, w: 10, split: 'slimelet', desc: 'Slow. Splits into smaller slimes.' },
  slimelet: { name: 'Slimelet', hp: 8, speed: 95, dmg: 5, xp: 0.5, r: 9, ai: 'slime', wave: 99, w: 0 },
  zombie: { name: 'Zombie', hp: 34, speed: 72, dmg: 9, xp: 1.5, r: 14, ai: 'chaser', lunge: true, wave: 1, w: 9, desc: 'Lunges when close.' },
  goblin: { name: 'Goblin', hp: 24, speed: 118, dmg: 9, xp: 1.5, r: 12, ai: 'chaser', dodge: 0.2, wave: 3, w: 9, desc: 'Fast; dodges attacks.' },
  skeleton: { name: 'Skeleton Warrior', hp: 46, speed: 80, dmg: 12, xp: 2, r: 14, ai: 'chaser', block: 0.3, wave: 3, w: 8, desc: 'Blocks frontal attacks with a shield.' },
  orc: { name: 'Orc Brute', hp: 150, speed: 70, dmg: 22, xp: 6, r: 20, ai: 'charger', wave: 5, w: 5, desc: 'Massive HP; charges.' },
  bat: { name: 'Demon Bat', hp: 16, speed: 165, dmg: 7, xp: 1, r: 11, ai: 'bat', group: [4, 7], wave: 6, w: 6, flying: true, desc: 'Attacks in swarms.' },
  darkmage: { name: 'Dark Mage', hp: 48, speed: 80, dmg: 14, xp: 4, r: 14, ai: 'caster', keep: 300, shot: { cd: 2.4, speed: 300, sprite: 'orb', color: '#c060ff', r: 8, dmg: 1 }, teleport: true, wave: 6, w: 5, el: 'arcane', desc: 'Ranged magic; teleports away.' },
  exploder: { name: 'Exploder', hp: 30, speed: 135, dmg: 30, xp: 2, r: 13, ai: 'exploder', blast: 80, wave: 8, w: 5, el: 'fire', desc: 'Explodes when close.' },
  darkknight: { name: 'Dark Knight', hp: 420, speed: 72, dmg: 32, xp: 14, r: 20, ai: 'knight', armor: 0.4, wave: 11, w: 4, desc: 'Heavy armor; powerful cleaves.' },
  stalker: { name: 'Shadow Stalker', hp: 90, speed: 150, dmg: 22, xp: 7, r: 14, ai: 'stalker', wave: 11, w: 4, flying: true, desc: 'Teleports behind you to ambush.' },
  venom: { name: 'Venom Crawler', hp: 140, speed: 96, dmg: 16, xp: 7, r: 18, ai: 'crawler', wave: 16, w: 4, el: 'poison', desc: 'Leaves poison pools.' },
  reaper: { name: 'Soul Reaper', hp: 180, speed: 85, dmg: 18, xp: 10, r: 16, ai: 'reaper', keep: 260, shot: { cd: 2.2, speed: 220, sprite: 'orb', color: '#60ffd0', r: 8, homing: 2.2, dmg: 1 }, wave: 16, w: 3, flying: true, el: 'spirit', desc: 'Homing souls; summons spirits.' },
  firedemon: { name: 'Fire Demon', hp: 260, speed: 82, dmg: 22, xp: 12, r: 18, ai: 'caster', keep: 240, shot: { cd: 2.0, speed: 320, sprite: 'orb', color: '#ff6020', r: 9, dmg: 1, fireZone: true }, wave: 21, w: 3, el: 'fire', desc: 'Fireballs leave burning ground.' },
  icebeast: { name: 'Ice Beast', hp: 320, speed: 92, dmg: 24, xp: 12, r: 20, ai: 'icebeast', shot: { cd: 2.6, speed: 380, sprite: 'orb', color: '#a0e8ff', r: 7, dmg: 0.8, n: 3, slow: true }, wave: 21, w: 3, el: 'ice', desc: 'Ice shards slow you.' },
  necro: { name: 'Necromancer', hp: 220, speed: 70, dmg: 14, xp: 14, r: 15, ai: 'necro', keep: 340, wave: 21, w: 2, el: 'shadow', desc: 'Summons skeletons; revives the dead.' },
  voidm: { name: 'Void Monster', hp: 380, speed: 100, dmg: 34, xp: 18, r: 20, ai: 'void', wave: 21, w: 2, flying: true, el: 'void', desc: 'Teleports; dark energy bursts.' },
  // minions
  skelminion: { name: 'Risen Skeleton', hp: 30, speed: 88, dmg: 10, xp: 0.5, r: 13, ai: 'chaser', wave: 99, w: 0, look: 'skelminion' },
  spirit: { name: 'Wandering Spirit', hp: 14, speed: 150, dmg: 8, xp: 0.3, r: 10, ai: 'chaser', wave: 99, w: 0, flying: true, el: 'spirit' },
  imp: { name: 'Imp', hp: 40, speed: 130, dmg: 10, xp: 1, r: 12, ai: 'chaser', wave: 99, w: 0, flying: true, el: 'fire' },
  spiderling: { name: 'Spiderling', hp: 20, speed: 150, dmg: 8, xp: 0.5, r: 10, ai: 'chaser', wave: 99, w: 0, el: 'poison' },
  whelp: { name: 'Dragon Whelp', hp: 90, speed: 140, dmg: 16, xp: 2, r: 14, ai: 'bat', wave: 99, w: 0, flying: true, el: 'fire' },
  // objective entities (trials & boss wards)
  totem: { name: 'Cursed Totem', hp: 240, speed: 0, dmg: 0, xp: 4, r: 20, ai: 'totem', wave: 99, w: 0, noContact: true, objective: true },
  wardcrystal: { name: 'Ward Crystal', hp: 320, speed: 0, dmg: 0, xp: 3, r: 18, ai: 'totem', wave: 99, w: 0, noContact: true, objective: true, look: 'wardcrystal' },
  treasuregob: { name: 'Treasure Goblin', hp: 150, speed: 128, dmg: 0, xp: 6, r: 13, ai: 'flee', wave: 99, w: 0, noContact: true, objective: true },
};
for (const id in ENEMIES) { ENEMIES[id].id = id; ENEMIES[id].look = ENEMIES[id].look || id; }
const NORMAL_ENEMY_IDS = Object.keys(ENEMIES).filter((k) => ENEMIES[k].w > 0);

// randomized modifiers (affixes)
const MODIFIERS = {
  burning: { name: 'Burning', color: '#ff6020', hp: 1.3, dmg: 1.15, minWave: 7, desc: 'Fire aura, leaves fire trails' },
  frozen: { name: 'Frozen', color: '#60c8ff', hp: 1.3, dmg: 1.1, minWave: 9, desc: 'Ice aura slows you nearby' },
  toxic: { name: 'Toxic', color: '#70e040', hp: 1.3, dmg: 1.1, minWave: 12, desc: 'Creates poison zones' },
  enlarged: { name: 'Enlarged', color: '#ffb040', hp: 2.6, dmg: 1.5, scale: 2, minWave: 10, desc: 'Double size, more HP/damage' },
  elite: { name: 'Elite', color: '#b050ff', hp: 3.2, dmg: 1.35, speed: 1.12, minWave: 5, desc: 'Purple aura, better rewards' },
  shielded: { name: 'Shielded', color: '#60a0ff', hp: 1.2, dmg: 1, minWave: 13, desc: 'A barrier absorbs damage until broken' },
  swift: { name: 'Swift', color: '#60ffc0', hp: 1.1, dmg: 1.1, speed: 1.45, minWave: 8, desc: 'Moves much faster' },
  vampiric: { name: 'Vampiric', color: '#ff3050', hp: 1.4, dmg: 1.15, minWave: 16, desc: 'Heals when it hurts you' },
};
const MOD_IDS = Object.keys(MODIFIERS);

// Wave themes (from wave 21): each wave leans heavily on one enemy family,
// often with a signature modifier, so late waves keep changing identity.
const WAVE_THEMES = [
  { id: 'undead', name: 'Undead Legion', color: '#80ff90', ids: ['zombie', 'skeleton', 'necro', 'reaper'], mod: 'shielded' },
  { id: 'beasts', name: 'Beast Stampede', color: '#ffb060', ids: ['goblin', 'orc', 'bat', 'venom'], mod: 'swift' },
  { id: 'inferno', name: 'Inferno Tide', color: '#ff6030', ids: ['exploder', 'firedemon', 'darkmage'], mod: 'burning' },
  { id: 'frost', name: 'Frozen March', color: '#80e0ff', ids: ['icebeast', 'skeleton', 'slime'], mod: 'frozen' },
  { id: 'shadow', name: 'Shadow Court', color: '#c070ff', ids: ['stalker', 'voidm', 'darkmage', 'bat'], mod: 'vampiric' },
  { id: 'iron', name: 'Iron Vanguard', color: '#c0c8d8', ids: ['darkknight', 'skeleton', 'orc'], mod: 'enlarged' },
  { id: 'plague', name: 'Plague Swarm', color: '#90ff40', ids: ['slime', 'venom', 'zombie'], mod: 'toxic' },
];

// difficulty modifiers stacked every 10 waves
const DIFFICULTY_MODS = [
  { id: 'frenzy', name: 'Frenzy', desc: 'Enemies move 12% faster', speed: 0.12 },
  { id: 'horde', name: 'Horde', desc: '+25% spawn rate and population', spawn: 0.25 },
  { id: 'thick', name: 'Thick Hide', desc: 'Enemies have +25% HP', hp: 0.25 },
  { id: 'brutal', name: 'Brutality', desc: 'Enemies deal +20% damage', dmg: 0.2 },
  { id: 'surge', name: 'Elite Surge', desc: 'Elite & modifier chance doubled', elite: 1 },
  { id: 'volatile', name: 'Volatile', desc: 'Enemies burst on death', volatile: true },
  { id: 'relentless', name: 'Relentless', desc: 'Enemies regenerate 1% HP/s', regen: 0.01 },
];

// =====================================================================
// BOSSES — 4 majors with phases, warnings and evolved variants.
// =====================================================================
const BOSSES = {
  demonlord: { name: 'Demon Lord', evoName: 'Archdemon Overlord', look: 'demonlord', hp: 3800, speed: 78, dmg: 30, r: 46, xp: 300, color: '#ff4010', el: 'fire', attacks: ['fireballs', 'slam', 'summon_imps', 'fire_explosion'], evoAttacks: ['fire_ring', 'meteor_rain'], deathColor: '#ff6020', intro: 'The ground cracks open... THE DEMON LORD rises!' },
  golem: { name: 'Stone Golem', evoName: 'Obsidian Colossus', look: 'golem', hp: 6500, speed: 52, dmg: 38, r: 50, xp: 420, color: '#5ad0ff', el: 'earth', attacks: ['slam', 'shockwave', 'rock_throw', 'stance'], evoAttacks: ['rock_storm', 'quake'], deathColor: '#a09888', intro: 'Ancient stone awakens... THE STONE GOLEM approaches!' },
  spiderqueen: { name: 'Spider Queen', evoName: 'Void Spider Empress', look: 'spiderqueen', hp: 5600, speed: 96, dmg: 28, r: 44, xp: 520, color: '#ff4070', el: 'poison', attacks: ['summon_spiders', 'poison_pools', 'web_trap', 'radial_spit'], evoAttacks: ['web_ring', 'leap'], deathColor: '#70e040', intro: 'Webs cover the arena... THE SPIDER QUEEN descends!' },
  lich: { name: 'Lich King', evoName: 'Eternal Lich Sovereign', look: 'lich', hp: 5000, speed: 70, dmg: 30, r: 40, xp: 600, color: '#80e8ff', el: 'ice', attacks: ['soul_bolts', 'summon_skeletons', 'frost_nova', 'bone_ring'], evoAttacks: ['blink_nova', 'grave_field'], deathColor: '#80e8ff', intro: 'The air freezes... THE LICH KING returns from the grave!' },
  dragon: { name: 'Ancient Dragon', evoName: 'Elder Storm Dragon', look: 'dragon', hp: 9000, speed: 90, dmg: 40, r: 56, xp: 800, color: '#ff8020', el: 'fire', attacks: ['fire_breath', 'fireballs', 'wing_shock', 'summon_whelps'], evoAttacks: ['dive', 'meteor_rain'], deathColor: '#ffb040', intro: 'A shadow blots out the sun... THE ANCIENT DRAGON!' },
};
// The final guardian of the Journey (wave 60, then every 60 waves). Never rolled into a normal cycle.
BOSSES.hollowking = { name: 'The Hollow King', evoName: 'The Hollow King Unbound', look: 'hollowking', hp: 14000, speed: 84, dmg: 44, r: 46, xp: 1600, color: '#d060ff', el: 'void', attacks: ['soul_bolts', 'fireballs', 'slam', 'summon_skeletons', 'fire_ring', 'blink_nova'], evoAttacks: ['meteor_rain', 'grave_field', 'quake', 'frost_nova'], deathColor: '#ffd860', intro: 'The thousandth floor. THE HOLLOW KING rises from his throne!', final: true };
const BOSS_ORDER = ['demonlord', 'golem', 'spiderqueen', 'lich', 'dragon'];

// Boss affixes: from the second boss of a run, each boss rolls 1 (2 from wave 40)
const BOSS_AFFIXES = {
  warded: { name: 'Warded', color: '#80c0ff', desc: 'At each phase it shields itself — destroy the Ward Crystals!' },
  summoner: { name: 'Summoner', color: '#80ff90', desc: 'Calls in reinforcements every few seconds' },
  volcanic: { name: 'Volcanic', color: '#ff6020', desc: 'Leaves burning ground in its wake' },
  frenzied: { name: 'Frenzied', color: '#ff4060', desc: 'Moves and attacks much faster' },
  vengeful: { name: 'Vengeful', color: '#c060ff', desc: 'Enrages early and lashes out with shockwaves' },
  frostbound: { name: 'Frostbound', color: '#a0e8ff', desc: 'Freezing novas slow you down' },
};
const BOSS_AFFIX_IDS = Object.keys(BOSS_AFFIXES);
for (const id in BOSSES) BOSSES[id].id = id;

const GAME_MODES = {
  endless: { name: 'The Hollow Tower', desc: 'Climb 1000 floors. Clear each floor, beat a guardian every 10th, and face the Hollow King at the top.', icon: 'skull' },
  bossrush: { name: 'Boss Rush', desc: 'Fight every boss back to back, growing stronger each round. Big boss rewards.', icon: 'crown', unlock: 10 },
  challenge: { name: 'Survival Challenge', desc: 'Survive 10 minutes of accelerated waves. Win for a large bonus.', icon: 'clock', unlock: 5 },
};
