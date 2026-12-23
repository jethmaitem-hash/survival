'use strict';
// =====================================================================
// CLASS ARTS (build 32) — two signature upgrade cards for EVERY class, offered only while you ARE
// that class (an ancestor's Arts stop appearing once you ascend). Each Art is a real mechanic,
// a trigger and an effect, and no two classes share one (tests/class_arts.js checks it).
//   triggers: kill · crit · hit · nth (every Nth attack) · dash · skill · ult · hurt · lowhp · timer
//   effects:  nova · bolt · chain · meteor · blades · heal · shield · summon · buff · mark · vortex ·
//             burn · drain · rain
// Power is a multiple of your Attack (like abilities); rank II gives +60% power.
// Runtime: js/game/classArts.js
// =====================================================================
const ART_MAX = 2, ART_RANK2 = 1.6;
// artDef(class, id, name, trigger, arg, effect, element, power, extra)
//   arg: chance (kill/hit/crit), N (nth), seconds (timer), cooldown seconds (other triggers)
const artDef = (cls, id, name, on, arg, fx, el, pow, o = {}) => Object.assign({ id: 'art_' + id, cls, name, on, arg, fx, el, pow, tier: 'art', max: ART_MAX, icon: ART_ICON[fx] }, o);
const ART_ICON = { nova: 'expl', bolt: 'crit', chain: 'crit', meteor: 'expl', blades: 'proj', heal: 'heal', shield: 'shield', summon: 'spirit', buff: 'atk', mark: 'crit', vortex: 'ability', burn: 'burn', drain: 'lifesteal', rain: 'ult' };
const CLASS_ARTS = [
  // ---------------- warrior line ----------------
  artDef('warrior', 'battlecry', 'Battle Cry', 'skill', 8, 'buff', 'blood', 0, { mods: { atkPct: 0.2 }, dur: 5 }),
  artDef('warrior', 'shockwave', 'Shockwave', 'nth', 5, 'nova', 'earth', 2, { r: 110, stun: 0.4 }),
  artDef('knight', 'bulwark', 'Bulwark Pulse', 'hurt', 3, 'shield', 'physical', 0.08),
  artDef('knight', 'lance', 'Holy Lance', 'crit', 0.25, 'bolt', 'holy', 2.5, { r: 70 }),
  artDef('berserker', 'bloodfeast', 'Blood Feast', 'kill', 1, 'heal', 'blood', 0.01, { icd: 0.25 }),
  artDef('berserker', 'rampage', 'Rampage', 'lowhp', 15, 'buff', 'blood', 0, { mods: { atkPct: 0.35, atkSpd: 0.25 }, dur: 6 }),
  artDef('paladin', 'consecrate', 'Consecration', 'timer', 6, 'nova', 'holy', 1.6, { r: 140 }),
  artDef('paladin', 'layhands', 'Lay on Hands', 'lowhp', 20, 'heal', 'holy', 0.25),
  artDef('guardian', 'retribution', 'Retribution', 'hurt', 2, 'nova', 'physical', 2.2, { r: 100, knock: 160 }),
  artDef('guardian', 'ironwill', 'Iron Will', 'skill', 6, 'shield', 'physical', 0.2),
  artDef('warlord', 'warhorn', 'War Horn', 'ult', 10, 'buff', 'physical', 0, { mods: { atkPct: 0.3, atkSpd: 0.2 }, dur: 8 }),
  artDef('warlord', 'cleavingarc', 'Cleaving Arcs', 'nth', 4, 'blades', 'physical', 1.2, { n: 6 }),
  artDef('bloodreaver', 'crimsontide', 'Crimson Tide', 'kill', 1, 'nova', 'blood', 1.2, { r: 90, icd: 0.3 }),
  artDef('bloodreaver', 'sanguine', 'Sanguine Drain', 'hit', 0.15, 'drain', 'blood', 1.5, { n: 1, leech: 0.3, icd: 0.3 }),
  artDef('divinechampion', 'judgment', 'Judgment', 'skill', 6, 'rain', 'holy', 2, { n: 5 }),
  artDef('divinechampion', 'divineaegis', 'Divine Aegis', 'dash', 4, 'shield', 'holy', 0.1),
  artDef('ironcolossus', 'earthshaker', 'Earthshaker', 'dash', 3, 'nova', 'earth', 2.5, { r: 130, stun: 0.8 }),
  artDef('ironcolossus', 'unbreakable', 'Unbreakable', 'lowhp', 25, 'shield', 'earth', 0.4),
  artDef('dragonknight', 'dragonbreath', 'Dragon Breath', 'nth', 6, 'burn', 'fire', 0.6, { r: 160 }),
  artDef('dragonknight', 'wyrmfall', 'Wyrmfall', 'ult', 10, 'meteor', 'fire', 6, { r: 160 }),
  artDef('sanguinelord', 'bloodmoon', 'Blood Moon', 'timer', 8, 'drain', 'blood', 1.8, { n: 3, leech: 0.25 }),
  artDef('sanguinelord', 'vampirelord', 'Vampire Lord', 'crit', 1, 'heal', 'blood', 0.008, { icd: 0.5 }),
  artDef('godemperor', 'decree', "Heaven's Decree", 'ult', 10, 'nova', 'holy', 6, { r: 300 }),
  artDef('godemperor', 'legion', 'Celestial Legion', 'kill', 0.08, 'summon', 'holy', 1, { ally: 'guardian', life: 12, n: 1, icd: 3 }),
  artDef('dragonsovereign', 'roar', 'Draconic Roar', 'skill', 8, 'summon', 'fire', 1, { ally: 'allywhelp', life: 12, n: 2 }),
  artDef('dragonsovereign', 'infernorain', 'Inferno Rain', 'timer', 7, 'rain', 'fire', 1.8, { n: 6 }),
  // ---------------- archer line ----------------
  artDef('archer', 'quickdraw', 'Quick Draw', 'dash', 3, 'buff', 'physical', 0, { mods: { atkSpd: 0.3 }, dur: 3 }),
  artDef('archer', 'splitshot', 'Split Shot', 'crit', 0.35, 'blades', 'physical', 1, { n: 4, icd: 0.4 }),
  artDef('ranger', 'snare', "Hunter's Snare", 'hit', 0.1, 'mark', 'physical', 0.3, { r: 0, icd: 0.5 }),
  artDef('ranger', 'volley', 'Volley', 'skill', 6, 'rain', 'physical', 1.8, { n: 6 }),
  artDef('beastmaster', 'callwild', 'Call of the Wild', 'timer', 15, 'summon', 'physical', 1, { ally: 'wolf', life: 12, n: 1 }),
  artDef('beastmaster', 'feralroar', 'Feral Roar', 'ult', 10, 'buff', 'spirit', 0, { mods: { summonDmg: 0.6, atkPct: 0.15 }, dur: 8 }),
  artDef('sniper', 'weakpoint', 'Weak Point', 'crit', 1, 'mark', 'physical', 0.25, { r: 0, icd: 0.3 }),
  artDef('sniper', 'ricochet', 'Ricochet', 'kill', 1, 'chain', 'physical', 1.5, { n: 3, icd: 0.3 }),
  artDef('windarcher', 'galeburst', 'Gale Burst', 'dash', 3, 'blades', 'spirit', 1.4, { n: 8 }),
  artDef('windarcher', 'cyclone', 'Cyclone', 'timer', 9, 'vortex', 'spirit', 0.6, { r: 120, dur: 3 }),
  artDef('spiritkeeper', 'blessing', "Ancestors' Blessing", 'timer', 10, 'heal', 'spirit', 0.05),
  artDef('spiritkeeper', 'spiritwolves', 'Spirit Pack', 'skill', 8, 'summon', 'spirit', 1, { ally: 'spiritwolf', life: 10, n: 2 }),
  artDef('wildlord', 'thornburst', 'Thorn Burst', 'hurt', 2, 'blades', 'poison', 1.5, { n: 8 }),
  artDef('wildlord', 'stampede', 'Stampede', 'ult', 10, 'summon', 'physical', 1, { ally: 'wolf', life: 12, n: 4 }),
  artDef('demonslayer', 'purge', 'Purging Shot', 'crit', 0.3, 'nova', 'holy', 1.5, { r: 90, icd: 0.4 }),
  artDef('demonslayer', 'demonbane', 'Demonbane', 'hit', 0.12, 'burn', 'holy', 0.5, { r: 0, icd: 0.3 }),
  artDef('tempestranger', 'thunderarrow', 'Thunder Arrow', 'nth', 5, 'chain', 'lightning', 1.5, { n: 4 }),
  artDef('tempestranger', 'stormeye', 'Eye of the Storm', 'ult', 10, 'vortex', 'lightning', 1.2, { r: 160, dur: 4 }),
  artDef('spiritmonarch', 'royalguard', 'Royal Guard', 'timer', 12, 'summon', 'spirit', 1, { ally: 'spiritwolf', life: 15, n: 1 }),
  artDef('spiritmonarch', 'soullink', 'Soul Link', 'hurt', 2, 'heal', 'spirit', 0.03),
  artDef('primalalpha', 'alphastrike', 'Alpha Strike', 'dash', 3, 'mark', 'physical', 0.3, { r: 140 }),
  artDef('primalalpha', 'bloodhowl', 'Blood Howl', 'kill', 0.06, 'summon', 'blood', 1, { ally: 'wolf', life: 8, n: 1, icd: 2 }),
  artDef('starsovereign', 'starfall', 'Starfall', 'timer', 6, 'rain', 'arcane', 2, { n: 5 }),
  artDef('starsovereign', 'supernova', 'Supernova Arrow', 'crit', 0.2, 'meteor', 'arcane', 2.5, { r: 110, icd: 0.8 }),
  artDef('verdantsovereign', 'entangle', 'Entangling Roots', 'skill', 6, 'vortex', 'earth', 0.8, { r: 150, dur: 3 }),
  artDef('verdantsovereign', 'overgrowth', 'Overgrowth', 'timer', 14, 'summon', 'earth', 1, { ally: 'spiritwolf', life: 12, n: 2 }),
  // ---------------- mage line ----------------
  artDef('mage', 'missiles', 'Arcane Missiles', 'nth', 4, 'blades', 'arcane', 1, { n: 3, homing: 4 }),
  artDef('mage', 'manashield', 'Mana Shield', 'skill', 6, 'shield', 'arcane', 0.1),
  artDef('elementalist', 'surge', 'Elemental Surge', 'crit', 0.3, 'nova', 'fire', 1.4, { r: 80, icd: 0.4 }),
  artDef('elementalist', 'frozenorb', 'Frozen Orb', 'skill', 6, 'nova', 'ice', 1.5, { r: 150, freeze: 1 }),
  artDef('necromancer', 'raisedead', 'Raise Dead', 'kill', 0.08, 'summon', 'shadow', 1, { ally: 'allyskel', life: 15, n: 1, icd: 1 }),
  artDef('necromancer', 'bonespikes', 'Bone Spikes', 'dash', 3, 'blades', 'shadow', 1.4, { n: 6 }),
  artDef('archmage', 'barrage', 'Arcane Barrage', 'ult', 10, 'rain', 'arcane', 2.2, { n: 10 }),
  artDef('archmage', 'spellburst', 'Spellburst', 'skill', 6, 'meteor', 'arcane', 3, { r: 120 }),
  artDef('stormcaller', 'static', 'Static Discharge', 'hit', 0.12, 'bolt', 'lightning', 1.6, { r: 60, icd: 0.3 }),
  artDef('stormcaller', 'stormshield', 'Storm Shield', 'hurt', 2, 'chain', 'lightning', 2, { n: 3 }),
  artDef('lich', 'frostnova', 'Frost Nova', 'hurt', 4, 'nova', 'ice', 1.5, { r: 130, freeze: 1.2 }),
  artDef('lich', 'phylactery', 'Phylactery', 'lowhp', 25, 'shield', 'ice', 0.35),
  artDef('deathsummoner', 'bonewall', 'Bone Wall', 'lowhp', 20, 'summon', 'shadow', 1, { ally: 'allyskel', life: 14, n: 4 }),
  artDef('deathsummoner', 'corpseblast', 'Corpse Explosion', 'kill', 1, 'nova', 'poison', 1.3, { r: 80, icd: 0.3 }),
  artDef('celestialarchmage', 'comet', 'Comet', 'nth', 6, 'meteor', 'holy', 2.5, { r: 110 }),
  artDef('celestialarchmage', 'astralward', 'Astral Ward', 'timer', 12, 'shield', 'arcane', 0.15),
  artDef('stormemperor', 'thunderstorm', 'Thunderstorm', 'timer', 4, 'bolt', 'lightning', 2, { r: 80, n: 2 }),
  artDef('stormemperor', 'tempestcrown', 'Tempest Crown', 'ult', 10, 'chain', 'lightning', 2.5, { n: 10 }),
  artDef('deathsovereign', 'soulharvest', 'Soul Harvest', 'kill', 0.25, 'drain', 'shadow', 1.5, { n: 1, leech: 0.4, icd: 0.4 }),
  artDef('deathsovereign', 'embrace', "Death's Embrace", 'ult', 10, 'vortex', 'shadow', 1.5, { r: 180, dur: 4 }),
  artDef('gravelord', 'gravetide', 'Grave Tide', 'hurt', 4, 'summon', 'shadow', 1, { ally: 'allyskel', life: 12, n: 1 }),
  artDef('gravelord', 'plague', 'Plague', 'hit', 0.15, 'burn', 'poison', 0.6, { r: 70, icd: 0.4 }),
  artDef('cosmicoverlord', 'blackhole', 'Black Hole', 'skill', 6, 'vortex', 'void', 1.2, { r: 170, dur: 3 }),
  artDef('cosmicoverlord', 'bigbang', 'Big Bang', 'ult', 10, 'meteor', 'void', 8, { r: 220 }),
  artDef('undyingking', 'undying', 'Undying', 'lowhp', 30, 'heal', 'shadow', 0.3),
  artDef('undyingking', 'bonestorm', 'Bone Storm', 'timer', 7, 'blades', 'shadow', 1.5, { n: 10 }),
  // ---------------- assassin line ----------------
  artDef('assassin', 'envenom', 'Envenom', 'crit', 0.5, 'burn', 'poison', 0.5, { r: 80, icd: 0.4 }),
  artDef('assassin', 'smokestep', 'Smoke Step', 'dash', 3, 'buff', 'shadow', 0, { mods: { dodge: 0.2 }, dur: 2 }),
  artDef('shadowblade', 'shadowstrike', 'Shadow Strike', 'crit', 0.3, 'blades', 'shadow', 1.2, { n: 4, icd: 0.4 }),
  artDef('shadowblade', 'darkpact', 'Dark Pact', 'kill', 1, 'buff', 'shadow', 0, { mods: { atkPct: 0.15 }, dur: 3, icd: 0.5 }),
  artDef('ninja', 'shurikenfan', 'Shuriken Fan', 'dash', 3, 'blades', 'physical', 1.2, { n: 8 }),
  artDef('ninja', 'clones', 'Shadow Clones', 'skill', 8, 'summon', 'shadow', 1, { ally: 'shadowclone', life: 8, n: 2 }),
  artDef('phantom', 'phaseshift', 'Phase Shift', 'hurt', 6, 'buff', 'void', 0, { mods: { dodge: 0.3 }, dur: 2 }),
  artDef('phantom', 'spectral', 'Spectral Blades', 'nth', 5, 'blades', 'void', 1.2, { n: 5, homing: 3 }),
  artDef('nightstalker', 'instinct', "Hunter's Instinct", 'kill', 1, 'buff', 'physical', 0, { mods: { crit: 0.3 }, dur: 3, icd: 0.5 }),
  artDef('nightstalker', 'nightterror', 'Night Terror', 'hit', 0.1, 'mark', 'shadow', 0.3, { r: 0, icd: 0.5 }),
  artDef('bladedancer', 'bladevortex', 'Blade Vortex', 'dash', 4, 'vortex', 'physical', 1, { r: 110, dur: 2 }),
  artDef('bladedancer', 'steeldance', 'Dance of Steel', 'nth', 3, 'nova', 'physical', 1.3, { r: 90 }),
  artDef('shadowmaster', 'umbralclones', 'Umbral Clones', 'timer', 12, 'summon', 'shadow', 1, { ally: 'shadowclone', life: 10, n: 1 }),
  artDef('shadowmaster', 'darkness', 'Darkness', 'skill', 6, 'nova', 'shadow', 1.5, { r: 160, stun: 0.6 }),
  artDef('voidassassin', 'voidrend', 'Void Rend', 'crit', 0.25, 'vortex', 'void', 0.8, { r: 80, dur: 1.5, icd: 1 }),
  artDef('voidassassin', 'riftwalk', 'Rift Walk', 'dash', 3, 'nova', 'void', 2.2, { r: 110 }),
  artDef('nightreaper', 'reap', 'Reap', 'kill', 1, 'blades', 'shadow', 1, { n: 4, icd: 0.4 }),
  artDef('nightreaper', 'deathmark', 'Death Mark', 'skill', 6, 'mark', 'shadow', 0.35, { r: 200 }),
  artDef('bladesaint', 'thousandcuts', 'Thousand Cuts', 'crit', 0.4, 'chain', 'physical', 1, { n: 3, icd: 0.3 }),
  artDef('bladesaint', 'zen', 'Zen', 'timer', 8, 'buff', 'physical', 0, { mods: { atkSpd: 0.3, critDmg: 0.3 }, dur: 4 }),
  artDef('shadowshogun', 'shogunguard', "Shogun's Guard", 'ult', 10, 'summon', 'shadow', 1, { ally: 'shadowclone', life: 12, n: 4 }),
  artDef('shadowshogun', 'bloodoath', 'Blood Oath', 'nth', 6, 'drain', 'blood', 1.8, { n: 2, leech: 0.3 }),
  artDef('eternalshadow', 'eclipse', 'Eclipse', 'timer', 10, 'nova', 'shadow', 3, { r: 250 }),
  artDef('eternalshadow', 'shadowform', 'Shadow Form', 'lowhp', 18, 'buff', 'shadow', 0, { mods: { dodge: 0.4, atkPct: 0.3 }, dur: 6 }),
  artDef('myriadblade', 'bladestorm', 'Blade Storm', 'timer', 5, 'blades', 'physical', 1.3, { n: 12 }),
  artDef('myriadblade', 'steelrain', 'Steel Rain', 'kill', 0.15, 'rain', 'physical', 1.5, { n: 3, icd: 0.6 }),
];
const ARTS_BY_CLASS = {};
for (const c of CLASS_ARTS) { (ARTS_BY_CLASS[c.cls] = ARTS_BY_CLASS[c.cls] || []).push(c); c.arch = CLASSES[c.cls].arch; c.path = 'art'; CARD_BY_ID[c.id] = c; }
// the card's text, written from its data so it is always true
const ART_EL_NAME = { physical: 'steel', fire: 'fire', ice: 'frost', lightning: 'lightning', poison: 'poison', holy: 'holy', shadow: 'shadow', void: 'void', arcane: 'arcane', blood: 'blood', spirit: 'spirit', earth: 'earth' };
const ART_STAT_NAME = { atkPct: 'damage', atkSpd: 'attack speed', crit: 'crit chance', critDmg: 'crit damage', dodge: 'dodge', summonDmg: 'companion damage', speedPct: 'move speed' };
function artText(c, rank = 1) {
  const m = rank >= 2 ? ART_RANK2 : 1, P = (v) => Math.round(v * m * 100) + '%', el = ART_EL_NAME[c.el] || c.el, pc = (v) => Math.round(v * 100) + '%';
  const on = { kill: c.arg < 1 ? `${pc(c.arg)} of kills` : 'Kills', crit: c.arg < 1 ? `${pc(c.arg)} of critical hits` : 'Critical hits', hit: `${pc(c.arg)} of your hits`, nth: `Every ${c.arg}th attack`, dash: 'Dashing', skill: 'Casting your skill', ult: 'Casting your ultimate', hurt: 'Taking a hit', lowhp: 'Falling below 35% HP', timer: `Every ${c.arg}s,` }[c.on];
  const fx = {
    nova: `unleash a ${el} burst (${P(c.pow)} Attack${c.freeze ? ', freezes' : c.stun ? ', stuns' : ''})`,
    bolt: `call down ${c.n > 1 ? c.n + ' ' : 'a '}${el} strike${c.n > 1 ? 's' : ''} (${P(c.pow)} Attack)`,
    chain: `send ${el} jumping between ${c.n} foes (${P(c.pow)} Attack each)`,
    meteor: `drop a ${el} meteor (${P(c.pow)} Attack, wide blast)`,
    blades: `fire ${c.n} ${el} blades around you (${P(c.pow)} Attack each)`,
    heal: `heal ${P(c.pow)} of max HP`,
    shield: `gain a shield of ${P(c.pow)} max HP`,
    summon: `summon ${c.n > 1 ? c.n + ' allies' : 'an ally'} for ${c.life}s (stronger at rank II)`,
    buff: `gain ${Object.entries(c.mods || {}).map(([k, v]) => `+${P(v)} ${ART_STAT_NAME[k] || k}`).join(', ')} for ${c.dur}s`,
    mark: `mark ${c.r ? 'nearby foes' : 'the foe'}: they take +${P(c.pow)} damage for 4s`,
    vortex: `open a ${el} vortex that pulls foes in (${P(c.pow)} Attack/s, ${c.dur}s)`,
    burn: `set ${c.r ? 'nearby foes' : 'the foe'} ablaze with ${el} (${P(c.pow)} Attack/s)`,
    drain: `drain ${c.n > 1 ? c.n + ' foes' : 'the nearest foe'} (${P(c.pow)} Attack, heal ${pc(c.leech)} of it)`,
    rain: `rain ${c.n} ${el} blasts on foes (${P(c.pow)} Attack each)`,
  }[c.fx];
  const cdTrig = ['dash', 'hurt', 'lowhp'].includes(c.on); // skill/ult have their own cooldowns
  const cd = cdTrig && c.arg > 1 ? ` (at most every ${c.arg}s)` : c.icd && c.icd >= 1 ? ` (at most every ${c.icd}s)` : '';
  return `${on}${c.on === 'timer' ? ' ' : ': '}${fx}${cd}.`;
}
const CLASS_ART_COLOR = (c) => EL_COLOR_ART[c.el] || '#ffb0ff';
const EL_COLOR_ART = { physical: '#e0e0f0', fire: '#ff8030', ice: '#80e8ff', lightning: '#ffe040', poison: '#80ff40', holy: '#fff0a0', shadow: '#b070ff', void: '#e060ff', arcane: '#a0c0ff', blood: '#ff3050', spirit: '#a0fff0', earth: '#c8a060' };
