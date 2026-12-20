'use strict';
// =====================================================================
// GUARDIANS — every 10th floor of the tower holds a unique guardian.
// Floors 10-50 are the five hand-made story bosses and floor 1000 is the
// Hollow King. Every other guardian is forged from its floor number: its
// own name, body, colours, size, speed, element, attack set and affixes,
// and no two share a name or an attack set. Guardian fights are duels:
// no adds, no summons.
// =====================================================================
const GUARD_ATTACKS = ['fireballs', 'slam', 'fire_explosion', 'meteor_rain', 'rock_storm', 'poison_pools', 'soul_bolts', 'frost_nova', 'blink_nova', 'grave_field',
  'fire_ring', 'radial_spit', 'bone_ring', 'shockwave', 'quake', 'wing_shock', 'rock_throw', 'stance', 'web_trap', 'web_ring', 'leap', 'dive', 'fire_breath'];
const SUMMON_ATTACKS = new Set(['summon_imps', 'summon_spiders', 'summon_whelps', 'summon_skeletons']);
// duel replacements for the hand-made bosses' summon attacks
const DUEL_SWAP = { summon_imps: 'fire_ring', summon_spiders: 'web_ring', summon_whelps: 'dive', summon_skeletons: 'grave_field' };
const GUARD_ELEMENTS = {
  fire: { el: 'fire', main: '#4a1410', accent: '#ff7030', glow: '#ffd040', adj: ['Cinder', 'Molten', 'Ashen', 'Blazing'], prefs: ['fireballs', 'fire_explosion', 'meteor_rain', 'fire_ring', 'fire_breath'], taunt: ['I will burn your name out of history.', 'Kneel in the ash, Warden.'] },
  frost: { el: 'ice', main: '#14284a', accent: '#80e8ff', glow: '#e0ffff', adj: ['Rime', 'Frostbound', 'Glacial', 'Winter'], prefs: ['frost_nova', 'blink_nova', 'soul_bolts', 'bone_ring'], taunt: ['Your blood will freeze before your blade lands.', 'Winter does not end. Neither do I.'] },
  venom: { el: 'poison', main: '#1e3414', accent: '#90ff40', glow: '#e0ff80', adj: ['Venom', 'Blighted', 'Rotting', 'Plague'], prefs: ['poison_pools', 'radial_spit', 'web_trap', 'web_ring'], taunt: ['One scratch is all it takes.', 'Breathe deep, little Warden.'] },
  void: { el: 'void', main: '#1c1030', accent: '#d060ff', glow: '#ffb0ff', adj: ['Hollow', 'Void-touched', 'Starless', 'Abyssal'], prefs: ['soul_bolts', 'blink_nova', 'grave_field', 'dive'], taunt: ['The King sees you through my eyes.', 'There is nothing beyond this floor. Only me.'] },
  stone: { el: 'earth', main: '#3a3228', accent: '#e0c080', glow: '#fff0c0', adj: ['Iron', 'Granite', 'Ancient', 'Mountain'], prefs: ['slam', 'shockwave', 'quake', 'rock_throw', 'rock_storm', 'stance'], taunt: ['I have stood here for a thousand years.', 'You will break before I do.'] },
  storm: { el: 'lightning', main: '#1a2440', accent: '#ffe040', glow: '#ffffff', adj: ['Storm', 'Thunder', 'Tempest', 'Skyrender'], prefs: ['leap', 'wing_shock', 'dive', 'shockwave', 'fireballs'], taunt: ['Can you outrun lightning?', 'The sky answers to me.'] },
  shadow: { el: 'shadow', main: '#141018', accent: '#b070ff', glow: '#e0c0ff', adj: ['Dusk', 'Shade', 'Nightborn', 'Gloom'], prefs: ['blink_nova', 'grave_field', 'leap', 'bone_ring'], taunt: ['I was here before your torch was lit.', 'Look behind you, Warden.'] },
  blood: { el: 'blood', main: '#3a0a12', accent: '#ff3050', glow: '#ffa0b0', adj: ['Crimson', 'Bloodsworn', 'Scarlet', 'Sanguine'], prefs: ['slam', 'leap', 'radial_spit', 'fire_ring'], taunt: ['I can hear your heart. It is racing.', 'Your blood will feed the tower.'] },
  radiant: { el: 'holy', main: '#3a3420', accent: '#fff0a0', glow: '#ffffff', adj: ['Fallen', 'Gilded', 'Dawn-forsaken', 'Radiant'], prefs: ['soul_bolts', 'fire_ring', 'meteor_rain', 'shockwave'], taunt: ['I served the Sun once. Look where it left me.', 'Light burns too, Warden.'] },
};
const GUARD_BODIES = [
  { base: 'demonlord', nouns: ['Tyrant', 'Warlord', 'Fiend', 'Overlord'], keep: 120 },
  { base: 'lich', nouns: ['Sorcerer', 'Archmage', 'Witch-King', 'Oracle'], keep: 230 },
  { base: 'hollowking', nouns: ['Knight', 'Reaver', 'Archon', 'Duke'], keep: 120 },
  { base: 'golem', nouns: ['Colossus', 'Juggernaut', 'Titan', 'Behemoth'], keep: 120 },
  { base: 'spiderqueen', nouns: ['Broodmother', 'Weaver', 'Matriarch', 'Stalker'], keep: 150 },
  { base: 'dragon', nouns: ['Wyrm', 'Drake', 'Serpent', 'Wyvern'], keep: 260 },
];
const GUARD_SYL = [['Vor', 'Ka', 'Zel', 'Mor', 'Thra', 'Ul', 'Xa', 'Bel', 'Gri', 'Sy', 'Nar', 'Oz', 'Ves', 'Dra', 'Ith', 'Kor', 'Mal', 'Rhe', 'Sa', 'Tor', 'Ae', 'Gol', 'Hex', 'Ny'],
  ['gath', 'zul', 'mira', 'thos', 'rak', 'vex', 'dor', 'neth', 'ira', 'grim', 'oth', 'ys', 'mar', 'khan', 'ra', 'lis', 'goth', 'mael', 'sorn', 'trix']];
const _guardCache = {}, _guardNames = new Set(), _guardSets = new Set();
let _guardBuilt = 0;
function recolorSpec(spec, P, rnd) {
  const out = {};
  for (const [k, v] of Object.entries(spec)) {
    if (v && typeof v === 'object') { out[k] = recolorSpec(v, P, rnd); continue; }
    if (typeof v !== 'string' || v[0] !== '#') { out[k] = v; continue; }
    if (/trim|Gem|eyeGlow|^eye$|aura|rune|mark|glow|Spikes|spike|crystals|gem|capeTrim|robeRunes/i.test(k)) out[k] = P.accent;
    else if (/skin/.test(k)) out[k] = shade(P.main, 0.35 + rnd() * 0.3);
    else if (/belly|horn|head/.test(k)) out[k] = P.glow;
    else out[k] = shade(P.main, (rnd() - 0.3) * 0.5);
  }
  return out;
}
function makeGuardian(floor) {
  for (let k = 0; k < 40; k++) {
    const rnd = mulberry32(floor * 7919 + k * 104729 + 17);
    const pickR = (a) => a[Math.floor(rnd() * a.length)];
    const ek = pickR(Object.keys(GUARD_ELEMENTS)), P = GUARD_ELEMENTS[ek], body = pickR(GUARD_BODIES);
    const name = pickR(GUARD_SYL[0]) + pickR(GUARD_SYL[1]);
    if (_guardNames.has(name)) continue;
    // 2-3 signature attacks from the element, the rest from anywhere
    const prefs = P.prefs.slice().sort(() => rnd() - 0.5), atk = prefs.slice(0, 2 + Math.floor(rnd() * 2));
    const rest = GUARD_ATTACKS.filter((a) => !atk.includes(a)).sort(() => rnd() - 0.5);
    while (atk.length < 4) atk.push(rest.shift());
    const evoAtk = rest.slice(0, 2);
    const sig = atk.slice().sort().join() + '|' + evoAtk.slice().sort().join();
    if (_guardSets.has(sig)) continue;
    _guardNames.add(name); _guardSets.add(sig);
    const id = 'gd' + floor, L = ENEMY_LOOKS[body.base], sc = 0.9 + rnd() * 0.3;
    const s = recolorSpec(L.s, P, rnd); s.scale = (L.s.scale || 1) * sc; s.aura = P.accent;
    ENEMY_LOOKS[id] = Object.assign({}, L, { s, e: { aura: P.accent } });
    const B0 = BOSSES[body.base];
    const title = `${pickR(P.adj)} ${pickR(body.nouns)}`;
    const affixes = BOSS_AFFIX_IDS.filter((a) => a !== 'summoner').sort(() => rnd() - 0.5).slice(0, floor < 200 ? 2 : 3);
    BOSSES[id] = { id, name: `${name}, the ${title}`, evoName: `${name}, the ${title}`, look: id, hp: 12000 * (0.85 + rnd() * 0.35), speed: Math.round(B0.speed * (0.85 + rnd() * 0.35)), dmg: Math.round(B0.dmg * (0.9 + rnd() * 0.25)),
      r: Math.round(B0.r * sc), xp: 1200, color: P.accent, el: P.el, attacks: atk, evoAttacks: evoAtk, deathColor: P.glow, keep: body.keep, gen: true, title, element: ek, affixes,
      intro: `Floor ${floor}. ${name}, the ${title}, bars the stairway!`, taunt: pickR(P.taunt) };
    return BOSSES[id];
  }
  return BOSSES.golem;
}
// unique guardian for a guardian floor >= 60 (built in floor order so names/sets never repeat)
function guardianFor(floor) {
  for (let f = Math.max(60, _guardBuilt + 10); f <= floor; f += 10) { if (f % 10 === 0 && f < TOWER_FLOORS) _guardCache[f] = makeGuardian(f); _guardBuilt = f; }
  return _guardCache[floor];
}
