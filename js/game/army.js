'use strict';
// =====================================================================
// FLOOR ARMIES (build 25). A tower floor no longer spawns foes without end: each battle floor
// sends one army of a fixed size, in squads. Because the army is finite, every soldier is
// stronger (ARMY_HP / ARMY_DMG), and squads fight with a plan:
//  · they march in formation: a front line, ranged troops behind it, flankers on the wings
//  · a Standard Bearer leads each squad (from floor 3): it stays back and rallies the squad
//    (+25% speed and damage); when it falls, the squad wavers (slower, weaker) for a while
//  · ranged troops shelter behind their front line; flankers curve round to hit your sides
//  · a badly hurt soldier falls back once to recover, then returns to the fight
// Slay the whole army and the Floor Captain to open the stairway.
// =====================================================================
const ARMY_HP = 1.4, ARMY_DMG = 1.6;
const ARMY_RANGED_AI = new Set(['caster', 'reaper', 'necro', 'icebeast']);
const ARMY_FLANK_AI = new Set(['bat', 'stalker', 'chaser']);
Object.assign(Game.prototype, {
  // the army of the current floor (null on guardian floors and outside the tower)
  armyActive() { return this.journey && this.wave % REGION_WAVES !== 0; },
  // build 29: needOverride = one squad's worth (the endless reinforcements)
  buildArmy(w, needOverride) {
    const need = needOverride || floorNeed(w), pool = this.wavePool(w), ids = Object.keys(pool).filter((k) => !ENEMIES[k].objective);
    const K = this.floorKind || FLOOR_KINDS.battle, squads = [], docs = this.landDoctrines(w);
    let pts = 0;
    while (pts < need && ids.length) {
      const size = clamp(5 + Math.floor(w / 10), 5, 12), units = [];
      // the squad's doctrine brings its special soldiers first (js/game/army.js, DOCTRINES)
      const doc = docs.length ? docs[(squads.length + (needOverride ? (this.army ? this.army.reinf || 0 : 0) : 0)) % docs.length] : null;
      units.doc = doc;
      if (doc) for (const [type, role] of DOCTRINES[doc].units(w)) { if (units.length >= size - 1 || pts >= need) break; const mods = this.rollMods(w); units.push({ type, mods, role, evo: chance(this.evoChance(w)) }); pts += mods.includes('elite') ? 3 : 1; }
      for (let i = units.length; i < size && pts < need; i++) {
        const type = weightedPick(ids, (k) => pool[k]), D = ENEMIES[type];
        const mods = this.rollMods(w);
        if (K.elite && w >= 3 && !mods.includes('elite') && chance(K.elite)) mods.push('elite');
        const role = ARMY_RANGED_AI.has(D.ai) ? 'ranged' : ARMY_FLANK_AI.has(D.ai) && i % 2 ? 'flank' : 'front';
        units.push({ type, mods, role, evo: chance(this.evoChance(w)) });
        pts += mods.includes('elite') ? 3 : 1;
      }
      // the squad's Standard Bearer: its sturdiest melee soldier, made elite
      if (w >= 3 && units.length >= 4) {
        const b = units.find((u) => u.role === 'front' && !ENEMIES[u.type].army) || units.find((u) => u.role === 'front') || units[0];
        b.role = 'bearer'; if (!b.mods.includes('elite')) { b.mods.push('elite'); pts += 2; }
      }
      squads.push(units);
    }
    return { w, need, queue: squads, squads: [], sent: 0, total: squads.length, t: 0, nextT: 0, reinforced: false };
  },
  // deploy squads one after another; keep a few on the field at once
  updateArmy(dt) {
    if (!this.armyActive()) { this.army = null; return; }
    if (!this.army || this.army.w !== this.wave) this.army = this.buildArmy(this.wave);
    const A = this.army; A.t += dt;
    const fighting = A.squads.filter((s) => s.members.some((e) => !e.dead));
    const alive = fighting.reduce((n, s) => n + s.members.filter((e) => !e.dead).length, 0);
    const room = Math.min(4 + Math.floor(this.wave / 25), 6);
    // next squad: when few are left fighting, or on a march timer so stragglers never stall the floor
    if (A.queue.length && A.t >= A.nextT && (fighting.length < room || alive < 14 || A.t - (A.lastT || 0) > 12) && alive < 30 && !this.floorCleared) {
      if (this.deploySquad(A.queue[0])) { A.queue.shift(); A.sent++; A.lastT = A.t; A.nextT = A.t + (fighting.length ? 3 : 1); }
    }
    // build 29: the army never runs out. Once its main host is on the field, reinforcement squads keep
    // marching in (faster the longer the floor takes) until the Captain falls and the floor is cleared
    if (!A.queue.length && !this.floorCleared) {
      if (A.mainDone == null) { A.mainDone = A.t; A.nextT = Math.max(A.nextT, A.t + 4); this.after(1, () => this.notify('Reinforcements! The army keeps coming until its Captain falls. Hunt the Captain!', '#ff9040', 'skull')); }
      // while the Captain lives, reinforcements slow so it can be fought
      const surge = A.t - A.mainDone, gap = this.captain && !this.captain.dead ? 6 : Math.max(2.2, 8 - surge / 12);
      if (A.t >= A.nextT && alive < 30 + Math.min(10, Math.floor(surge / 30) * 2)) {
        const w = this.wave, sq = this.buildArmy(w, clamp(5 + Math.floor(w / 10), 5, 12)).queue[0];
        if (sq && this.deploySquad(sq)) { A.reinf = (A.reinf || 0) + 1; A.sent++; A.lastT = A.t; }
        A.nextT = A.t + gap;
      }
    }
    for (const s of fighting) this.updateSquad(s, dt);
  },
  deploySquad(units, at) {
    const D = units.doc && DOCTRINES[units.doc];
    // Pincer: the squad splits and comes from two opposite sides
    if (D && D.pincer && !at && units.length >= 4) {
      const p = this.player, a = rand(0, TAU), R = 620, half = Math.ceil(units.length / 2), A2 = units.slice(0, half), B2 = units.slice(half);
      A2.doc = B2.doc = units.doc;
      const spot = (ang) => { for (let k = 0; k < 8; k++) { const x = p.x + Math.cos(ang + k * 0.3) * R, y = p.y + Math.sin(ang + k * 0.3) * R; if (x > 80 && y > 80 && x < this.W - 80 && y < this.H - 80 && !this.pointBlocked(x, y, 22)) return { x, y }; } return null; };
      const s1 = spot(a), s2 = spot(a + Math.PI); if (!s1 || !s2) return this.deploySquad(Object.assign(units.slice(), { doc: null }), null);
      const ok1 = this.deploySquad(A2, s1), ok2 = this.deploySquad(B2, s2);
      if (ok1 || ok2) this.fx.text(this.player.x, this.player.y - 70, 'PINCER!', D.color, 13);
      return ok1 || ok2;
    }
    const p = this.player, amb = D && D.ambush && !at;
    let pos = at || (amb ? (() => { for (let k = 0; k < 10; k++) { const a = rand(0, TAU), x = p.x + Math.cos(a) * 270, y = p.y + Math.sin(a) * 270; if (x > 80 && y > 80 && x < this.W - 80 && y < this.H - 80 && !this.pointBlocked(x, y, 22)) return { x, y }; } return null; })() : null) || this.spawnPos(520);
    if (!pos) return false;
    const ang = Math.atan2(p.y - pos.y, p.x - pos.x), fx = Math.cos(ang), fy = Math.sin(ang), sx = -fy, sy = fx;
    const s = { id: uid(), members: [], bearer: null, state: amb ? 'engage' : 'march', t: 0, ax: pos.x, ay: pos.y, ang, brokenT: 0, rallyCd: 2, doc: units.doc || null, volleyCd: 3, fallen: 0 };
    const rows = { front: [], ranged: [], flank: [], bearer: [], catch: [], hook: [] };
    for (const u of units) rows[u.role].push(u);
    const place = (list, back, spread) => list.forEach((u, i) => {
      const side = (i - (list.length - 1) / 2) * spread;
      const ox = -fx * back + sx * side, oy = -fy * back + sy * side;
      const e = this.spawnEnemy(u.type, clamp(pos.x + ox, 60, this.W - 60), clamp(pos.y + oy, 60, this.H - 60), { evo: u.evo, mods: u.mods });
      if (!e) return;
      e.maxHp = e.hp = e.hp * ARMY_HP; if (e.barrier) e.barrier = e.barrierMax = e.barrierMax * ARMY_HP;
      e.dmg *= ARMY_DMG; e.baseDmg = e.dmg; e.sq = s; e.role = u.role; e.fo = { back, side };
      if (u.role === 'flank') e.flankSide = side >= 0 ? 1 : -1;
      if (u.role === 'bearer') { s.bearer = e; e.name = 'Standard Bearer'; e.bearer = true; }
      if (amb) { e.alpha = 0.2; e.cloakT = 1.4; }
      s.members.push(e);
    });
    place(rows.front, 0, 46); place(rows.ranged, 90, 52); place(rows.bearer, 55, 0); place(rows.catch, 45, 90); place(rows.hook, 25, 110);
    rows.flank.forEach((u, i) => place([u], 20, (i % 2 ? -1 : 1) * (120 + 30 * Math.floor(i / 2))));
    if (!s.members.length) return false;
    this.army.squads.push(s);
    if (this.army.sent === 0 || s.bearer) this.fx.ring(pos.x, pos.y, 90, '#ffb040', 0.6, 4);
    if (amb) { this.fx.text(p.x, p.y - 70, 'AMBUSH!', D.color, 13); AudioSys.play('warning'); }
    return true;
  },
  updateSquad(s, dt) {
    const p = this.player; s.t += dt; s.brokenT -= dt; s.rallyCd -= dt;
    const live = s.members.filter((e) => !e.dead);
    // marching: the formation advances together until it is close, is hit, or has marched long enough
    if (s.state === 'march') {
      const d = Math.hypot(p.x - s.ax, p.y - s.ay), slow = Math.min(...live.map((e) => e.speed));
      s.ang = Math.atan2(p.y - s.ay, p.x - s.ax);
      const step = Math.min(slow * 0.85 * dt, Math.max(0, d - 300));
      s.ax += Math.cos(s.ang) * step; s.ay += Math.sin(s.ang) * step;
      if (d < 360 || s.t > 9 || live.some((e) => e.hp < e.maxHp)) { s.state = 'engage'; if (s.bearer && !s.bearer.dead) this.squadRally(s); }
    }
    // the bearer falls: the squad wavers
    if (s.bearer && s.bearer.dead && !s.bearerDown) {
      s.bearerDown = true; s.brokenT = 4;
      this.fx.text(s.bearer.x, s.bearer.y - 40, 'THE SQUAD WAVERS', '#ffd84a', 12);
    } else if (s.state === 'engage' && s.bearer && !s.bearer.dead && s.rallyCd <= 0) this.squadRally(s);
    // Berserkers: every fallen squadmate feeds their rage (+12% damage and speed, up to 5 stacks)
    const fallen = s.members.length - live.length;
    if (fallen > s.fallen) { s.fallen = fallen; for (const e of live) if (e.def.unit === 'rage' && (e.rage || 0) < 5) { e.rage = (e.rage || 0) + 1; this.fx.text(e.x, e.y - 34, 'RAGE ' + e.rage, '#ff5040', 11); } }
    if (s.state === 'engage') { s.volleyCd -= dt; if (s.volleyCd <= 0) this.squadVolley(s); }
    for (const e of live) {
      const rally = e.rallyT > 0 && !(s.brokenT > 0);
      e.dmg = (e.baseDmg || e.dmg) * (rally ? 1.25 : 1) * (s.brokenT > 0 ? 0.7 : 1) * (1 + 0.12 * (e.rage || 0));
      e.rallyT = (e.rallyT || 0) - dt;
      if (e.cloakT > 0) { e.cloakT -= dt; e.alpha = e.cloakT > 0 ? 0.2 : 1; }
      if (e.def.unit) this.unitActs(s, e, dt);
      e.closeIn = s.state === 'engage' && s.t > 28; // no standoffs: a squad that has fought long closes in
    }
  },
  squadRally(s) {
    const b = s.bearer; s.rallyCd = 7;
    for (const e of s.members) if (!e.dead && dist2(e.x, e.y, b.x, b.y) < 300 * 300) e.rallyT = 4.5;
    this.fx.ring(b.x, b.y - 10, 300, '#ffb040', 0.5, 4); this.fx.text(b.x, b.y - 46, 'RALLY!', '#ffb040', 12);
  },
  // squad tactics on top of the soldier's own behaviour (from updateEnemies); returns the velocity
  squadMove(e, dt, d, ang, spd, v) {
    const s = e.sq, p = this.player;
    const f = (e.rallyT > 0 && !(s.brokenT > 0) ? 1.25 : 1) * (s.brokenT > 0 ? 0.6 : 1) * (1 + 0.12 * (e.rage || 0));
    spd *= f; v = [v[0] * f, v[1] * f];
    if (s.state === 'march') { // hold your place in the formation
      const fx = Math.cos(s.ang), fy = Math.sin(s.ang), sx = -fy, sy = fx, o = e.fo || { back: 0, side: 0 };
      const tx = s.ax - fx * o.back + sx * o.side, ty = s.ay - fy * o.back + sy * o.side, dx = tx - e.x, dy = ty - e.y, dd = Math.hypot(dx, dy) || 1;
      const k = Math.min(1.3, dd / 40);
      return [dx / dd * spd * k, dy / dd * spd * k];
    }
    // a hurt soldier falls back once, recovering, then returns
    if (!e.retreated && !e.bearer && !e.elite && e.hp < e.maxHp * 0.3) { e.retreated = true; e.retreatT = 1.8; this.fx.text(e.x, e.y - 30, 'falls back', '#c0c0c0', 9); }
    if (e.retreatT > 0) {
      e.retreatT -= dt; e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.06 * dt);
      return [-Math.cos(ang) * spd * 1.1, -Math.sin(ang) * spd * 1.1];
    }
    if (e.role === 'bearer' && (s.t > 21 || !s.members.some((o) => !o.dead && o.role === 'front'))) e.role = 'front'; // its line broke: it charges in
    if (e.role === 'bearer') { // leads from behind the front line
      const keep = 230;
      if (d < keep - 40) return [-Math.cos(ang) * spd, -Math.sin(ang) * spd];
      if (d > keep + 60) return [Math.cos(ang) * spd, Math.sin(ang) * spd];
      const t = (e.id % 2 ? 1 : -1) * spd * 0.5; return [-Math.sin(ang) * t, Math.cos(ang) * t];
    }
    if ((e.role === 'catch' || (e.role === 'hook' && (e.uCd || 0) < 2)) && !e.closeIn) { // net throwers and hookers keep to their range
      const keep = e.role === 'catch' ? 240 : 230;
      if (d < keep - 50) return [-Math.cos(ang) * spd, -Math.sin(ang) * spd];
      if (d > keep + 70) return [Math.cos(ang) * spd, Math.sin(ang) * spd];
      const t = (e.id % 2 ? 1 : -1) * spd * 0.55; return [-Math.sin(ang) * t, Math.cos(ang) * t];
    }
    if (e.def.unit === 'shield') { const k = 0.85; return [v[0] * k, v[1] * k]; }
    if (e.role === 'flank' && d > 170) { // curve round to strike from the side
      const a = ang + e.flankSide * 0.85; return [Math.cos(a) * spd * 1.1, Math.sin(a) * spd * 1.1];
    }
    if (e.role === 'ranged') { // shelter behind the nearest front-line soldier
      let f = null, best = 1e12;
      for (const o of s.members) if (!o.dead && o.role === 'front') { const q = dist2(o.x, o.y, e.x, e.y); if (q < best) { best = q; f = o; } }
      if (f && Math.hypot(f.x - p.x, f.y - p.y) > 120) {
        const fd = Math.hypot(f.x - p.x, f.y - p.y) || 1, bx = f.x + (f.x - p.x) / fd * 85, by = f.y + (f.y - p.y) / fd * 85;
        const dx = bx - e.x, dy = by - e.y, dd = Math.hypot(dx, dy) || 1;
        if (dd > 30) return [v[0] * 0.4 + dx / dd * spd * 0.7, v[1] * 0.4 + dy / dd * spd * 0.7];
      }
    }
    return v;
  },
  armyLeft() {
    const A = this.army; if (!A) return 0;
    let n = 0; for (const s of A.squads) for (const e of s.members) if (!e.dead) n++;
    for (const q of A.queue) n += q.length;
    return n;
  },
});

// =====================================================================
// ARMY DOCTRINES (build 28). Every land's armies fight their own way, with special soldiers
// that only serve in armies. Each land has its own doctrine set (no two lands share one):
//  · Hunting Party: Net Throwers mark the ground; caught, you are BOUND (dash to break free)
//    and the squad's blows deal +50% while you are bound; its stalkers blink in for the kill
//  · Shield Wall: Shieldbearers block most shots from the front, archers fire behind them
//  · Volley Line: archers fire together on marked circles around you
//  · Berserker Rush: Berserkers grow stronger each time a squadmate falls
//  · Coven: Shamans heal their squad from the back line
//  · Chain Gang: Hookers throw a chain (dodge the line) and drag you into their brutes
//  · Pincer: the squad splits and strikes from two sides at once
//  · Ambush: the squad appears cloaked right beside you
// =====================================================================
const ARMY_UNITS = {
  netter: { name: 'Net Thrower', look: 'goblin', hp: 60, speed: 105, dmg: 10, xp: 4, r: 13, ai: 'chaser', unit: 'net', desc: 'Throws nets that bind you.' },
  shieldman: { name: 'Shieldbearer', look: 'darkknight', hp: 170, speed: 62, dmg: 16, xp: 7, r: 18, ai: 'chaser', block: 0.85, armor: 0.2, unit: 'shield', desc: 'Blocks shots from the front.' },
  archer: { name: 'War Archer', look: 'skeleton', hp: 40, speed: 78, dmg: 11, xp: 3, r: 13, ai: 'caster', keep: 330, shot: { cd: 2.6, speed: 420, sprite: 'arrow', color: '#e0d0a0', r: 6, dmg: 1 }, unit: 'archer', desc: 'Fires volleys with its line.' },
  berserker: { name: 'Berserker', look: 'orc', hp: 110, speed: 92, dmg: 18, xp: 6, r: 18, ai: 'chaser', lunge: true, unit: 'rage', desc: 'Grows stronger as allies fall.' },
  shaman: { name: 'War Shaman', look: 'darkmage', hp: 55, speed: 76, dmg: 9, xp: 5, r: 14, ai: 'caster', keep: 340, shot: { cd: 3.4, speed: 260, sprite: 'orb', color: '#60ff90', r: 7, dmg: 0.8 }, unit: 'heal', el: 'spirit', desc: 'Heals its squad.' },
  hooker: { name: 'Chain Hooker', look: 'zombie', hp: 95, speed: 84, dmg: 14, xp: 5, r: 15, ai: 'chaser', unit: 'hook', desc: 'Drags you in with a chain.' },
};
for (const id in ARMY_UNITS) ENEMIES[id] = Object.assign({ id, wave: 99, w: 0, army: true }, ARMY_UNITS[id]);
const DOCTRINES = {
  hunt: { name: 'Hunting Party', color: '#e0b060', desc: 'Net Throwers mark the ground: caught, you are bound and take +50% from the squad. Dash to break free.', units: (w) => [['netter', 'catch'], ['netter', 'catch'], [w >= 11 ? 'stalker' : 'goblin', 'flank']] },
  wall: { name: 'Shield Wall', color: '#a0b8d0', desc: 'Shieldbearers block shots from the front while archers fire behind them. Hit their flanks or use area attacks.', units: () => [['shieldman', 'front'], ['shieldman', 'front'], ['shieldman', 'front'], ['archer', 'ranged'], ['archer', 'ranged']] },
  volley: { name: 'Volley Line', color: '#f0e0a0', desc: 'Archers fire together on marked circles around you. Step out before the arrows land.', units: () => [['archer', 'ranged'], ['archer', 'ranged'], ['archer', 'ranged'], ['archer', 'ranged']] },
  rush: { name: 'Berserker Rush', color: '#ff5040', desc: 'Berserkers grow stronger each time a squadmate falls. Kill them first.', units: () => [['berserker', 'front'], ['berserker', 'front'], ['berserker', 'front']] },
  coven: { name: 'Coven', color: '#60ff90', desc: 'War Shamans heal their squad from the back line. Hunt them down first.', units: () => [['shaman', 'ranged'], ['shaman', 'ranged']] },
  chain: { name: 'Chain Gang', color: '#c0a0a0', desc: 'Chain Hookers throw a chain along a marked line and drag you into their brutes. Sidestep or dash.', units: () => [['hooker', 'hook'], ['hooker', 'hook']] },
  pincer: { name: 'Pincer', color: '#ff9040', desc: 'Squads split in two and strike from opposite sides at once.', units: () => [], pincer: true },
  ambush: { name: 'Ambush', color: '#b080ff', desc: 'Squads appear cloaked right beside you.', units: () => [], ambush: true },
};
// each land's doctrines: a different set for every land (checked by tests/army.js)
const LAND_DOCTRINES = {
  fields: ['hunt'], forest: ['ambush'], ashen: ['rush'], frost: ['wall'], citadel: ['volley'], throne: ['ambush', 'volley'],
  mire: ['chain', 'coven'], dunes: ['pincer', 'rush'], autumn: ['hunt', 'volley'], crystal: ['wall', 'coven'], crimson: ['rush', 'chain'],
  jungle: ['ambush', 'hunt'], tundra: ['wall', 'pincer'], basalt: ['volley', 'rush'], orchard: ['coven', 'ambush'], marble: ['wall', 'volley'],
  bone: ['wall', 'chain'], coral: ['chain', 'ambush'], storm: ['volley', 'pincer'], gold: ['wall', 'hunt'], fungal: ['coven', 'rush'],
  rift: ['ambush', 'pincer'], deepforest: ['hunt', 'pincer'], ashfall: ['rush', 'wall'], glacier: ['volley', 'chain'], starfall: ['coven', 'volley'],
  necropolis: ['hunt', 'coven', 'chain'], celestial: ['wall', 'ambush'], abyss: ['hunt', 'chain', 'ambush'],
};
const DOCTRINE_FLOOR = 4; // floors 1-3 teach the basics
Object.assign(Game.prototype, {
  landDoctrines(w) { return w < DOCTRINE_FLOOR ? [] : LAND_DOCTRINES[regionOf(w).R.id] || []; },
  // tell the player how this land's armies fight (full text the first time in a run)
  announceDoctrines() {
    const ds = this.landDoctrines(this.wave); if (!ds.length) return;
    this.seenDoctrines = this.seenDoctrines || {};
    ds.forEach((k, i) => { const D = DOCTRINES[k], first = !this.seenDoctrines[k]; this.seenDoctrines[k] = true; this.after(6.5 + i * 2.6, () => this.notify(first ? `${D.name}: ${D.desc}` : `Armies here: ${D.name}`, D.color, 'skull')); });
  },
  // ---- the hero bound by a net ----
  bindPlayer(t) {
    const p = this.player; if (p.dead || this.hasBuff('invuln') || (p.bindImmune || 0) > 0 || p.dashT > 0) return false;
    p.rootT = t; p.bindImmune = t + 2.2;
    this.fx.text(p.x, p.y - 56, 'BOUND! Dash to break free', '#ffd84a', 13); AudioSys.play('warning');
    // the hunt closes in: stalkers blink beside you
    let nb = 0; // at most two blink in, and they keep their hit-and-run
    for (const e of this.enemies) if (nb < 2 && e.sq && !e.dead && e.def.ai === 'stalker' && e.ai.state !== 'flee' && dist2(e.x, e.y, p.x, p.y) < 700 * 700) { this.teleportEnemy(e, p.x, p.y, 110); nb++; }
    return true;
  },
  breakFree() { const p = this.player; if (p.rootT > 0) { p.rootT = 0; this.fx.text(p.x, p.y - 50, 'BROKE FREE', '#80ffb0', 12); this.fx.burst(p.x, p.y - 10, '#e0c080', 14, 160, 3, 0.4); } },
  // special soldiers' moves (from updateSquad)
  unitActs(s, e, dt) {
    const p = this.player, U = e.def.unit, d = Math.hypot(p.x - e.x, p.y - e.y); e.uCd = (e.uCd ?? rand(1.5, 3.5)) - dt;
    if (s.state !== 'engage' || e.frozenT > 0 || e.stunT > 0) return;
    if (U === 'net' && e.uCd <= 0 && d < 360) {
      e.uCd = rand(6, 8); e.atkT = 0.5; const tx = p.x + p.vx * 0.4, ty = p.y + p.vy * 0.4;
      this.addTelegraph({ kind: 'circle', x: tx, y: ty, r: 50, delay: 0.85, color: '#e0c080', fire: (tg) => { if (this.playerInTelegraph(tg)) this.bindPlayer(1.5); this.fx.ring(tg.x, tg.y, 50, '#e0c080', 0.4, 3); } });
    } else if (U === 'hook' && e.uCd <= 0 && d > 130 && d < 400) {
      e.uCd = rand(7, 9); e.atkT = 0.6; const a = Math.atan2(p.y - e.y, p.x - e.x);
      this.addTelegraph({ kind: 'line', x: e.x, y: e.y, ang: a, len: d + 60, w: 30, delay: 0.7, color: '#c0a0a0', fire: (tg) => {
        if (e.dead) return; this.addArc && this.addArc(e.x, e.y - 20, p.x, p.y - 10, '#c0a0a0', 3);
        if (this.playerInTelegraph(tg) && p.dashT <= 0 && !this.hasBuff('invuln')) {
          const dx = e.x - p.x, dy = e.y - p.y, dd = Math.hypot(dx, dy) || 1, pull = Math.max(0, dd - 70);
          p.pullT = 0.28; p.pullVx = dx / dd * pull / 0.28; p.pullVy = dy / dd * pull / 0.28;
          this.fx.text(p.x, p.y - 50, 'HOOKED!', '#ff9090', 12); this.hurtPlayer(e.dmg * 0.6, 'physical', e);
        }
      } });
    } else if (U === 'heal' && e.uCd <= 0) {
      const hurt = s.members.filter((o) => !o.dead && o.hp < o.maxHp * 0.9 && dist2(o.x, o.y, e.x, e.y) < 260 * 260);
      if (hurt.length) { e.uCd = 5; for (const o of hurt) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.18); this.fx.text(o.x, o.y - 30, '+', '#60ff90', 12); } this.fx.ring(e.x, e.y - 10, 260, '#60ff90', 0.5, 3); e.atkT = 0.5; }
    }
  },
  // the archers of a squad loose together on marked circles
  squadVolley(s) {
    const p = this.player, arch = s.members.filter((e) => !e.dead && e.def.unit === 'archer' && e.frozenT <= 0 && e.stunT <= 0);
    if (arch.length < 2) return;
    s.volleyCd = 6.5; const n = Math.min(10, arch.length * 2), dmg = arch[0].dmg * 1.1;
    for (const a of arch) { a.atkT = 0.5; a.animT = 0; }
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), r = i === 0 ? 0 : rand(40, 150);
      this.addTelegraph({ kind: 'circle', x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, r: 52, delay: 1.1 + i * 0.04, color: '#f0e0a0', fire: (tg) => { if (this.playerInTelegraph(tg)) this.hurtPlayer(dmg, 'physical', arch[0]); this.fx.burst(tg.x, tg.y, '#f0e0a0', 6, 90, 2, 0.3); } });
    }
    AudioSys.play('enemyShot');
  },
});
