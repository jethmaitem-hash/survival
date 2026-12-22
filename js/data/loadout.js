'use strict';
// =====================================================================
// SKILL LOADOUT (build 24): alternative skills (E) and ultimates (Q) for each class line,
// unlocked by hero level. Every class starts with its own skill and ultimate; once unlocked,
// a line's alternatives can be equipped by any class of that line (Talents > Skill Loadout).
// Their damage scales with the class's attack like the class's own abilities.
// =====================================================================
const A2 = (name, cd, color, desc, parts, sfx) => ({ name, cd, color, desc, parts, sfx: sfx || 'ability' });
Object.assign(ABILITIES, {
  // ---- warrior line ----
  lo_stomp: A2('War Stomp', 7, '#e0c080', 'Stomp the ground: stun everything nearby for 1.2s and knock it back.', [{ k: 'nova', r: 200, dmg: 4.5, stun: 1.2, knock: 140 }]),
  lo_iron_charge: A2('Iron Charge', 7, '#c0d0e8', 'Charge through the line, untouchable, and end in a shockwave.', [{ k: 'charge', dist: 300, dmg: 5, w: 56, knock: 160, invuln: true }, { k: 'nova', at: 'end', r: 140, dmg: 3 }]),
  lo_meteor_fall: A2('Meteor Fall', 0, '#ff8040', 'Call 18 burning meteors down on your target.', [{ k: 'rain', at: 'aim', r: 220, n: 18, dmg: 7, dur: 2, proj: 'meteor', splash: 70, el: 'fire' }], 'ultimate'),
  lo_unyielding: A2('Unyielding', 0, '#d0e0ff', 'For 8s: a shield worth 100% max HP that reflects 200% damage, +40% damage and 15% less damage taken.', [{ k: 'shield', amt: 1, dur: 8, reflect: 2 }, { k: 'buff', dur: 8, mods: { atkPct: 0.4, dr: 0.15 } }], 'ultimate'),
  lo_god_of_war: A2('God of War', 0, '#ff6040', 'A 5s whirlwind of steel with +30% move speed and +4% life steal.', [{ k: 'spin', dur: 5, r: 170, dmg: 1.6 }, { k: 'buff', dur: 5, mods: { speedPct: 0.3, lifesteal: 0.04 } }], 'ultimate'),
  // ---- archer line ----
  lo_hail: A2('Arrow Hail', 7, '#e8dcc0', 'A dense hail of 40 arrows on the target area.', [{ k: 'rain', at: 'aim', r: 160, n: 40, dmg: 1.2, dur: 1.2, proj: 'arrow' }]),
  lo_evasive: A2('Evasive Volley', 6, '#a0fff0', 'Leap away and loose a fan of 9 piercing arrows.', [{ k: 'blink', dist: 220 }, { k: 'barrage', n: 9, dmg: 2.5, spread: 0.8, pierce: 3, sprite: 'arrow', color: '#a0fff0', speed: 1100 }]),
  lo_hunters_mark: A2("Hunter's Mark", 0, '#ff6060', 'Mark every foe in sight for 8s (+60% damage taken); +50% crit chance and +40% attack speed.', [{ k: 'mark', r: 9999, dur: 8, amp: 0.6 }, { k: 'buff', dur: 8, mods: { crit: 0.5, atkSpd: 0.4 } }], 'ultimate'),
  lo_arrow_storm: A2('Arrow Storm', 0, '#f0e8c8', 'A 4s storm of 160 arrows in every direction.', [{ k: 'barrage', n: 160, dur: 4, radial: true, dmg: 1.4, pierce: 3, sprite: 'arrow', color: '#f0e8c8', speed: 1000 }], 'ultimate'),
  lo_wild_hunt: A2('Wild Hunt', 0, '#a0d060', 'Call 6 spirit wolves and 4 wolves to hunt for 15s.', [{ k: 'summon', type: 'spiritwolf', n: 6, dur: 15, dmgMul: 1.6 }, { k: 'summon', type: 'wolf', n: 4, dur: 15, dmgMul: 1.6 }], 'ultimate'),
  // ---- mage line ----
  lo_glacial: A2('Glacial Ring', 7, '#a0e0ff', 'A ring of frost, then 3s of freezing ground that slows foes.', [{ k: 'nova', r: 210, dmg: 4, el: 'ice' }, { k: 'zone', at: 'self', r: 200, dur: 3, dmg: 0.5, slow: 0.6, color: '#a0e0ff' }]),
  lo_orbs: A2('Arcane Orbs', 6, '#c0a0ff', 'Fire 12 piercing arcane orbs in every direction.', [{ k: 'barrage', n: 12, dur: 0.5, radial: true, dmg: 2.8, pierce: 2, sprite: 'orb', color: '#c0a0ff', speed: 700 }]),
  lo_starfall: A2('Starfall', 0, '#d0c0ff', '24 falling stars crash down on your target.', [{ k: 'rain', at: 'aim', r: 250, n: 24, dmg: 5.5, dur: 2.5, proj: 'meteor', splash: 70, el: 'arcane' }], 'ultimate'),
  lo_time_stop: A2('Time Stop', 0, '#e0e8ff', 'Stop time: every foe nearby is stunned for 3s; +50% attack speed for 5s.', [{ k: 'nova', r: 420, dmg: 4, stun: 3, el: 'arcane' }, { k: 'buff', dur: 5, mods: { atkSpd: 0.5 } }], 'ultimate'),
  lo_rift: A2('Void Rift', 0, '#c080ff', 'A 5s rift drags foes in and grinds them down.', [{ k: 'zone', at: 'aim', r: 260, dur: 5, dmg: 2, pull: 300, color: '#8040c0', el: 'arcane' }], 'ultimate'),
  // ---- assassin line ----
  lo_caltrops: A2('Caltrops', 7, '#9090a0', 'Scatter caltrops: foes nearby are slowed and bleed for 4s; +30% dodge.', [{ k: 'zone', at: 'self', r: 170, dur: 4, dmg: 0.8, slow: 0.5, color: '#707080' }, { k: 'buff', dur: 4, mods: { dodge: 0.3 } }]),
  lo_knives: A2('Fan of Knives', 5, '#e0e0ff', 'Throw 18 knives in every direction.', [{ k: 'barrage', n: 18, dur: 0.3, radial: true, dmg: 2, pierce: 2, sprite: 'dagger', color: '#e0e0ff', speed: 900 }]),
  lo_execution: A2('Execution', 0, '#ff3070', 'Mark every foe in sight for 6s (+80% damage taken), then strike 6 of them from the shadows.', [{ k: 'mark', r: 9999, dur: 6, amp: 0.8 }, { k: 'snipe', n: 6, dmg: 10, interval: 0.08, blinkFx: true }], 'ultimate'),
  lo_shadow_army: A2('Shadow Army', 0, '#a060ff', 'Summon 7 shadow clones for 12 seconds.', [{ k: 'summon', type: 'shadowclone', n: 7, dur: 12, dmgMul: 1.6 }], 'ultimate'),
  lo_tempest: A2('Blade Tempest', 0, '#fff0ff', 'Become an untouchable storm of blades for 4s.', [{ k: 'spin', dur: 4, r: 160, dmg: 1.4 }, { k: 'buff', dur: 4, invuln: true }], 'ultimate'),
});
// unlock order per line: hero level → ability
const LOADOUT = {
  warrior: [{ id: 'lo_stomp', kind: 'active', lvl: 30 }, { id: 'lo_meteor_fall', kind: 'ult', lvl: 40 }, { id: 'lo_iron_charge', kind: 'active', lvl: 55 }, { id: 'lo_unyielding', kind: 'ult', lvl: 65 }, { id: 'lo_god_of_war', kind: 'ult', lvl: 85 }],
  archer: [{ id: 'lo_hail', kind: 'active', lvl: 30 }, { id: 'lo_hunters_mark', kind: 'ult', lvl: 40 }, { id: 'lo_evasive', kind: 'active', lvl: 55 }, { id: 'lo_arrow_storm', kind: 'ult', lvl: 65 }, { id: 'lo_wild_hunt', kind: 'ult', lvl: 85 }],
  mage: [{ id: 'lo_glacial', kind: 'active', lvl: 30 }, { id: 'lo_starfall', kind: 'ult', lvl: 40 }, { id: 'lo_orbs', kind: 'active', lvl: 55 }, { id: 'lo_time_stop', kind: 'ult', lvl: 65 }, { id: 'lo_rift', kind: 'ult', lvl: 85 }],
  assassin: [{ id: 'lo_caltrops', kind: 'active', lvl: 30 }, { id: 'lo_execution', kind: 'ult', lvl: 40 }, { id: 'lo_knives', kind: 'active', lvl: 55 }, { id: 'lo_shadow_army', kind: 'ult', lvl: 65 }, { id: 'lo_tempest', kind: 'ult', lvl: 85 }],
};
const Loadout = {
  // what the hero has chosen (null = the class's own); kept per hero in Save.data.loadout
  get(kind) { const L = Save.data.loadout || {}; return L[kind] || null; },
  options(classId, kind) {
    const C = CLASSES[classId], lvl = Save.data.level || 1;
    const own = { id: kind === 'ult' ? C.ult : C.active, own: true, unlocked: true };
    return [own].concat(LOADOUT[C.arch].filter((o) => o.kind === kind).map((o) => ({ ...o, unlocked: lvl >= o.lvl })));
  },
  // the ability a class uses: the chosen alternative if it belongs to the class's line and is unlocked
  ability(classId, kind) {
    const C = CLASSES[classId], pick = this.get(kind);
    const o = pick && LOADOUT[C.arch].find((x) => x.id === pick && x.kind === kind);
    if (o && (Save.data.level || 1) >= o.lvl) return o.id;
    return kind === 'ult' ? C.ult : C.active;
  },
  set(kind, id) { const d = Save.data; d.loadout = Object.assign({}, d.loadout, { [kind]: id }); Save.save(); },
  // the next alternative this hero unlocks (for "something to look forward to")
  next(arch) { const lvl = Save.data.level || 1; return LOADOUT[arch].find((o) => o.lvl > lvl) || null; },
};
