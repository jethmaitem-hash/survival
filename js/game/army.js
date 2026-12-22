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
  buildArmy(w) {
    const need = floorNeed(w), pool = this.wavePool(w), ids = Object.keys(pool).filter((k) => !ENEMIES[k].objective);
    const K = this.floorKind || FLOOR_KINDS.battle, squads = [];
    let pts = 0;
    while (pts < need && ids.length) {
      const size = clamp(4 + Math.floor(w / 12), 4, 10), units = [];
      for (let i = 0; i < size && pts < need; i++) {
        const type = weightedPick(ids, (k) => pool[k]), D = ENEMIES[type];
        const mods = this.rollMods(w);
        if (K.elite && w >= 3 && !mods.includes('elite') && chance(K.elite)) mods.push('elite');
        const role = ARMY_RANGED_AI.has(D.ai) ? 'ranged' : ARMY_FLANK_AI.has(D.ai) && i % 2 ? 'flank' : 'front';
        units.push({ type, mods, role, evo: chance(this.evoChance(w)) });
        pts += mods.includes('elite') ? 3 : 1;
      }
      // the squad's Standard Bearer: its sturdiest melee soldier, made elite
      if (w >= 3 && units.length >= 4) {
        const b = units.find((u) => u.role === 'front') || units[0];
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
    // safety: the army is spent but the quota is not met (foes lost to the arena): one last squad
    if (!A.queue.length && !alive && !A.reinforced && !this.floorCleared && this.floorKills < A.need && A.t > 3) {
      A.reinforced = true; const left = A.need - this.floorKills, w = this.wave, pool = this.wavePool(w), ids = Object.keys(pool).filter((k) => !ENEMIES[k].objective);
      if (ids.length) A.queue.push(Array.from({ length: Math.min(12, left) }, () => ({ type: weightedPick(ids, (k) => pool[k]), mods: [], role: 'front', evo: false })));
    }
    for (const s of fighting) this.updateSquad(s, dt);
  },
  deploySquad(units) {
    const p = this.player, pos = this.spawnPos(520); if (!pos) return false;
    const ang = Math.atan2(p.y - pos.y, p.x - pos.x), fx = Math.cos(ang), fy = Math.sin(ang), sx = -fy, sy = fx;
    const s = { id: uid(), members: [], bearer: null, state: 'march', t: 0, ax: pos.x, ay: pos.y, ang, brokenT: 0, rallyCd: 2 };
    const rows = { front: [], ranged: [], flank: [], bearer: [] };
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
      s.members.push(e);
    });
    place(rows.front, 0, 46); place(rows.ranged, 90, 52); place(rows.bearer, 55, 0);
    rows.flank.forEach((u, i) => place([u], 20, (i % 2 ? -1 : 1) * (120 + 30 * Math.floor(i / 2))));
    if (!s.members.length) return false;
    this.army.squads.push(s);
    if (this.army.sent === 0 || s.bearer) this.fx.ring(pos.x, pos.y, 90, '#ffb040', 0.6, 4);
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
    for (const e of live) {
      const rally = e.rallyT > 0 && !(s.brokenT > 0);
      e.dmg = (e.baseDmg || e.dmg) * (rally ? 1.25 : 1) * (s.brokenT > 0 ? 0.7 : 1);
      e.rallyT = (e.rallyT || 0) - dt;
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
    const f = (e.rallyT > 0 && !(s.brokenT > 0) ? 1.25 : 1) * (s.brokenT > 0 ? 0.6 : 1);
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
