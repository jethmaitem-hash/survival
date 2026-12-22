'use strict';
// =====================================================================
// BOSSES — multi-phase attack patterns with telegraphs, evolved
// variants (extra attacks), cinematic death and special rewards.
// =====================================================================
Object.assign(Game.prototype, {
  spawnBoss(id, evo, cycle = 0, slot, affixes = []) {
    const B = BOSSES[id], w = this.wave, p = this.player;
    const a = rand(0, TAU), x = clamp(p.x + Math.cos(a) * 420, 120, this.W - 120), y = clamp(p.y + Math.sin(a) * 420, 120, this.H - 120);
    // HP comes from the boss's slot in the run (order is shuffled) so the first boss is never the toughest
    const baseHp = slot === undefined ? B.hp : BOSS_SLOT_HP[Math.min(slot, BOSS_SLOT_HP.length - 1)];
    const th = this.threat || { hp: 1, dmg: 1, dps: 0 };
    // a guardian is a wall: it always takes a real fight, however strong you are
    // (measured DPS counts area damage on every enemy, so a guardian only "receives" a share of it)
    const minFight = (25 + (slot || 0) * 7 + Math.min(cycle, 10) * 4 + affixes.length * 6) * (B.final ? 2 : 1) * 0.8;
    const hp = Math.max(baseHp * this.hpScale(w) * 0.6 * (1 + cycle * 0.5) * (evo ? 1.6 : 1) * (1 + this.diff.hp) * (1 + affixes.length * 0.12) * th.hp * (w <= 10 ? 0.55 : w <= 20 ? 0.75 : 1), th.dps * minFight * (w <= 20 ? 0.7 : 1)); // the first guardians are fought by base / advanced classes
    const e = {
      id: uid(), type: id, def: { ...B, look: B.look, xp: B.xp }, boss: true, bdef: B, evo, name: evo ? B.evoName : B.name,
      x, y, r: B.r, hp, maxHp: hp, dmg: B.dmg * this.dmgScale(w) * (1 + this.diff.dmg) * (evo ? 1.25 : 1) * th.dmg * (w <= 10 ? 0.38 : w <= 20 ? 0.6 : w <= 40 ? 0.85 : 1), speed: B.speed * (evo ? 1.1 : 1), scale: 1, mods: [], elite: true,
      kx: 0, ky: 0, anim: 'walk', animT: 0, hurtT: 0, atkT: 0, facing: 1, slowT: 0, slowAmt: 0, frozenT: 0, stunT: 0, burn: { dps: 0, t: 0 }, poison: { dps: 0, t: 0 }, dotT: 0, markT: 0, markAmp: 0, contactCd: 0, modT: 99,
      ai: { t: 0, cd: 2.5, cd2: 0, state: 'move', st: 0 }, phase: 1, actT: 0, last: null, stance: 0, sheet: enemySheet(B.look, evo), alpha: 1, entering: 1.2,
      affixes, affT: 4, slot: slot || 0, duel: !!this.journey,
    };
    e.baseHp = baseHp * this.hpScale(w) * 0.6 * (1 + Math.min(cycle, 10) * 0.3) * (1 + affixes.length * 0.12);
    if (affixes.length && !B.gen) e.name = affixes.map((k) => BOSS_AFFIXES[k].name).join(' ') + ' ' + e.name;
    if (affixes.includes('frenzied')) e.speed *= 1.3;
    this.enemies.push(e);
    this.boss = e; this.bossCount++;
    if (e.duel) this.startDuel(e);
    if (affixes.length) this.after(3.2, () => { for (const k of affixes) this.notify(`${BOSS_AFFIXES[k].name}: ${BOSS_AFFIXES[k].desc}`, BOSS_AFFIXES[k].color); });
    this.fx.explosion(x, y, 160, B.color, true); this.addShake(14); AudioSys.play('roar');
    this.banner(e.name.toUpperCase(), evo ? 'EVOLVED BOSS' : 'BOSS FIGHT', evo ? '#c060ff' : '#ff4040', 3);
    AudioSys.setMusic('boss');
    // guardian title card
    const S = STORY.shards[id], king = id === 'hollowking';
    const title = king ? 'Lord of the Hollow Tower' : S ? `Guardian of the ${S.name}` : B.gen ? `Guardian of Floor ${w}` : 'Boss';
    const taunt = king ? STORY.king.taunt : S ? S.taunt : B.taunt || '';
    this.bossCard = { name: e.name, title, taunt, color: king ? '#ffd860' : B.color, t: 4.2, dur: 4.2 };
    e.entering = 2.2;
    return e;
  },
  updateBoss(e, dt) {
    const p = this.player, B = e.bdef, A = e.ai;
    if (e.entering > 0) { e.entering -= dt; e.anim = 'idle'; return; }
    // phases
    const frac = e.hp / e.maxHp;
    const vengeful = e.affixes.includes('vengeful');
    if (e.phase === 1 && frac < 0.6) this.bossPhase(e, 2);
    if (e.phase === 2 && frac < (vengeful ? 0.4 : 0.25)) this.bossPhase(e, 3);
    e.stance -= dt;
    this.updateBossAffixes(e, dt);
    e.fightT = (e.fightT || 0) + dt;
    // duel calibration: after 8s, size the guardian's HP to the damage you actually deal to it,
    // so the duel lasts about a minute (never below its base toughness)
    if (e.duel && !e.calibrated && e.fightT >= 8) {
      e.calibrated = true;
      const dealt = Math.max(1, e.dealtT || 0), dps = dealt / 8, frac = e.hp / e.maxHp;
      const target = (B.final ? 150 : 50 + Math.min(e.slot || 0, 5) * 6 + Math.min(this.loop || 0, 10) * 2);
      const want = Math.max(e.baseHp, dps * target);
      e.maxHp = want; e.hp = Math.max(1, want * frac);
    }
    // guardians enrage if the fight drags on: hit harder every 20s past the limit
    const lim = 90 + (e.slot || 0) * 10;
    if (e.fightT > lim && e.fightT - dt <= lim + Math.floor((e.fightT - lim) / 20) * 20 && Math.floor((e.fightT - lim) / 20) !== e.enrN) {
      e.enrN = Math.floor((e.fightT - lim) / 20); e.dmg *= e.enrN === 0 ? 1.5 : 1.25; e.speed *= 1.05;
      this.banner(e.enrN === 0 ? 'GUARDIAN ENRAGED' : 'RAGE GROWS', 'It hits harder the longer the fight lasts', '#ff2020', 2); AudioSys.play('roar'); this.addShake(8);
    }
    // shockwaves owned by this boss
    if (e.waves) for (const w of e.waves) {
      w.r += w.speed * dt;
      const d = dist(p.x, p.y, w.x, w.y);
      if (!w.hit && Math.abs(d - w.r) < 26 && !p.dead) { w.hit = true; this.hurtPlayer(w.dmg, B.el, null); if (w.push) { const a = Math.atan2(p.y - w.y, p.x - w.x); p.vx += Math.cos(a) * 900; p.vy += Math.sin(a) * 900; } }
    }
    if (e.waves) e.waves = e.waves.filter((w) => w.r < w.max);
    const frozen = e.frozenT > 0 && e.phase < 3;
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx);
    e.facing = dx < 0 ? -1 : 1;
    let mvx = 0, mvy = 0;
    const spd = e.speed * (e.phase === 3 ? 1.3 : 1) * (e.slowT > 0 ? 0.75 : 1);
    if (e.state === 'action') {
      e.actT -= dt;
      if (e.actMove) { mvx = Math.cos(e.actAng) * e.actMove; mvy = Math.sin(e.actAng) * e.actMove; }
      if (e.actTick) e.actTick(dt);
      if (e.actT <= 0) { e.state = 'move'; e.actMove = 0; e.actTick = null; e.untargetable = false; e.alpha = 1; }
    } else if (!frozen) {
      const keep = B.keep || id2keep(B.id);
      if (d > keep) { mvx = Math.cos(ang) * spd; mvy = Math.sin(ang) * spd; }
      else if (d < keep * 0.5) { mvx = -Math.cos(ang) * spd * 0.5; mvy = -Math.sin(ang) * spd * 0.5; }
      A.cd -= dt;
      if (A.cd <= 0) {
        let pool = B.attacks.concat(e.evo ? B.evoAttacks : []);
        if (e.duel) pool = pool.map((x) => DUEL_SWAP[x] || x);
        pool = pool.filter((x) => x !== e.last);
        const atk = pick(pool); e.last = atk;
        this.bossAttack(e, atk, ang, d);
        A.cd = ([0, 2.8, 2.1, 1.5][e.phase]) * (e.evo ? 0.85 : 1) * (e.affixes.includes('frenzied') ? 0.75 : 1) + (e.actT > 0 ? e.actT : 0);
      }
    }
    e.x += (mvx + e.kx) * dt; e.y += (mvy + e.ky) * dt; e.kx *= 0.9; e.ky *= 0.9;
    if (!e.untargetable) this.collideWorld(e);
    // contact damage
    const rr = e.r + p.r;
    if (!p.dead && e.contactCd <= 0 && !e.untargetable && dist2(e.x, e.y - 10, p.x, p.y) < rr * rr) { e.contactCd = 0.9; this.hurtPlayer(e.dmg * 0.8, 'physical', e); }
    if (e.hurtT > 0.05 && e.state !== 'action') e.anim = 'hurt';
    else if (e.atkT > 0) e.anim = 'attack';
    else e.anim = Math.abs(mvx) + Math.abs(mvy) > 5 ? 'walk' : 'idle';
    if (e.stance > 0 && Math.random() < 0.3) this.fx.p(e.x + rand(-40, 40), e.y - rand(10, 90), 0, -40, 0.6, 3, '#a0d8ff', { drag: 1 });
    if (e.phase === 3 && Math.random() < 0.25) this.fx.p(e.x + rand(-30, 30), e.y - rand(10, 80), 0, -60, 0.6, 4, B.color, { kind: 'flame' });
  },
  bossPhase(e, n) {
    e.phase = n;
    this.banner(n === 3 ? 'ENRAGED!' : 'PHASE ' + n, e.name, n === 3 ? '#ff2020' : '#ffb040', 2);
    AudioSys.play('roar'); this.addShake(12); this.fx.ring(e.x, e.y, 220, e.bdef.color, 0.6, 8);
    // push the player back a bit, clear some breathing room
    const p = this.player, a = Math.atan2(p.y - e.y, p.x - e.x);
    if (dist2(p.x, p.y, e.x, e.y) < 200 * 200) { p.vx += Math.cos(a) * 700; p.vy += Math.sin(a) * 700; }
    const sum = { demonlord: 'imp', golem: null, spiderqueen: 'spiderling', dragon: 'whelp', lich: 'skelminion' }[e.bdef.id];
    if (sum && !e.duel) for (let i = 0; i < 4 + n; i++) this.spawnEnemy(sum, e.x + rand(-80, 80), e.y + rand(-80, 80), { summoned: true, evo: e.evo, force: true });
    if (e.affixes.includes('warded')) this.raiseWard(e);
  },
  // Warded: the boss becomes immune until its crystals are destroyed
  raiseWard(e) {
    e.warded = true; e.wardCrystals = [];
    const n = 3;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + rand(-0.3, 0.3), r = rand(260, 380);
      let x = clamp(e.x + Math.cos(a) * r, 90, this.W - 90), y = clamp(e.y + Math.sin(a) * r, 90, this.H - 90);
      // in a duel the crystals must stand inside the ring, where the player can reach them
      const R = this.duelRing;
      if (R) { const rr = R.r * rand(0.45, 0.75); x = R.x + Math.cos(a) * rr; y = R.y + Math.sin(a) * rr; }
      const c = this.spawnEnemy('wardcrystal', x, y, { summoned: true, force: true, evo: e.evo });
      // each crystal is a short job (4% of the boss), not a second boss
      if (c) { c.maxHp = c.hp = Math.min(c.hp * (1 + this.wave * 0.02), e.maxHp * 0.04); c.wardOf = e; e.wardCrystals.push(c); this.fx.burst(x, y - 20, '#80c0ff', 14, 160, 3, 0.5); }
    }
    this.banner('WARDED!', 'Destroy the Ward Crystals to break its shield', '#80c0ff', 2.6);
  },
  updateBossAffixes(e, dt) {
    const p = this.player, af = e.affixes;
    if (e.warded) {
      e.wardCrystals = e.wardCrystals.filter((c) => !c.dead);
      if (!e.wardCrystals.length) { e.warded = false; this.notify('Ward broken!', '#80c0ff'); this.fx.ring(e.x, e.y, 200, '#80c0ff', 0.5, 6); AudioSys.play('block'); this.addShake(6); }
      else if (Math.random() < 0.4) { const c = pick(e.wardCrystals); this.fx.p(lerp(e.x, c.x, Math.random()), lerp(e.y - 40, c.y - 30, Math.random()), 0, 0, 0.3, 3, '#80c0ff'); }
    }
    if (!af.length || e.entering > 0) return;
    e.affT -= dt;
    if (af.includes('volcanic') && Math.random() < dt * 2.5) this.addZone({ x: e.x + rand(-20, 20), y: e.y + rand(-10, 10), r: 46, dur: 4, dmg: e.dmg * 0.18, el: 'fire', owner: 'e', kind: 'fire', color: '#ff6020' });
    if (e.affT > 0) return;
    e.affT = 6.5 - e.phase;
    if (af.includes('summoner')) {
      const pool = this.wavePool(Math.max(11, this.wave - 5)), ids = Object.keys(pool).filter((k) => ENEMIES[k].hp < 300);
      for (let i = 0; i < 3 + e.phase; i++) { const t = pick(ids), a = rand(0, TAU); this.spawnEnemy(t, e.x + Math.cos(a) * 90, e.y + Math.sin(a) * 90, { summoned: true, force: true }); }
      this.fx.ring(e.x, e.y, 120, '#80ff90', 0.4, 4);
    }
    if (af.includes('vengeful') && e.phase >= 2) { this.bossShockwave(e, 480, e.dmg * 0.5); AudioSys.play('slam'); }
    if (af.includes('frostbound')) {
      const tx = p.x, ty = p.y;
      this.addTelegraph({ kind: 'circle', x: tx, y: ty, r: 120, delay: 1.1, color: '#a0e8ff', fire: (tg) => { this.fx.explosion(tx, ty, 120, '#a0e8ff'); if (this.playerInTelegraph(tg)) { this.hurtPlayer(e.dmg * 0.6, 'ice', null); if (!p.flags.slowImmune) { p.slowT = 2.5; p.slowAmt = 0.45; } } AudioSys.play('freeze'); } });
    }
  },
  bossAct(e, dur, opts = {}) { e.state = 'action'; e.actT = dur; e.atkT = Math.min(dur, 0.8); e.animT = 0; Object.assign(e, opts); },
  bossAttack(e, atk, ang, d) {
    const p = this.player, B = e.bdef, ph = e.phase, dmg = e.dmg, col = e.evo && !B.gen ? '#c060ff' : B.color;
    const fireCol = B.gen ? B.color : e.evo && B.id === 'dragon' ? '#40c0ff' : e.evo ? '#c060ff' : '#ff6020';
    switch (atk) {
      case 'fireballs': {
        const n = 5 + ph * 2, volleys = ph >= 3 ? 3 : ph === 2 ? 2 : 1;
        this.bossAct(e, 0.6 + volleys * 0.35);
        for (let v = 0; v < volleys; v++) this.after(0.4 + v * 0.35, () => { if (e.dead) return; const a = Math.atan2(p.y - e.y, p.x - e.x); for (let i = 0; i < n; i++) { const aa = a + (i - (n - 1) / 2) * 0.16; this.spawnEProj({ x: e.x, y: e.y - 50, vx: Math.cos(aa) * 300, vy: Math.sin(aa) * 300, r: 11, dmg: dmg * 0.55, color: fireCol, el: 'fire', life: 4, src: e, onEnd: B.id === 'demonlord' ? (q) => this.addZone({ x: q.x, y: q.y + 10, r: 40, dur: 2.5, dmg: dmg * 0.2, el: 'fire', owner: 'e', kind: 'fire', color: fireCol }) : null }); } AudioSys.play('enemyMagic'); });
        break;
      }
      case 'slam': {
        const r = (B.id === 'golem' ? 200 : 170) * (ph === 3 ? 1.2 : 1);
        this.bossAct(e, 1.2);
        this.addTelegraph({ kind: 'circle', x: e.x, y: e.y, r, delay: 0.9, color: '#ff3020', fire: (tg) => {
          if (this.playerInTelegraph(tg)) this.hurtPlayer(dmg * 1.4, B.el, e);
          this.fx.explosion(e.x, e.y, r, B.id === 'golem' ? '#c0b090' : fireCol, true); this.addShake(14); AudioSys.play('slam');
          if (B.id === 'demonlord') this.addZone({ x: e.x, y: e.y, r: r * 0.6, dur: 3, dmg: dmg * 0.25, el: 'fire', owner: 'e', kind: 'fire', color: fireCol });
          if (ph >= 2) this.bossShockwave(e, 420, dmg * 0.6);
        } });
        break;
      }
      case 'summon_imps': case 'summon_spiders': case 'summon_whelps': case 'summon_skeletons': {
        const type = atk === 'summon_imps' ? 'imp' : atk === 'summon_spiders' ? 'spiderling' : atk === 'summon_skeletons' ? 'skelminion' : 'whelp';
        const n = (type === 'spiderling' ? 6 : type === 'whelp' ? 3 : 4) + ph * (type === 'spiderling' ? 2 : 1);
        this.bossAct(e, 0.9);
        for (let i = 0; i < n; i++) this.after(0.3 + i * 0.08, () => { if (e.dead) return; const a = rand(0, TAU); const m = this.spawnEnemy(type, e.x + Math.cos(a) * 60, e.y + Math.sin(a) * 60, { summoned: true, evo: e.evo, force: true }); if (m) { m.kx = Math.cos(a) * 200; m.ky = Math.sin(a) * 200; } this.fx.burst(e.x + Math.cos(a) * 60, e.y + Math.sin(a) * 60, col, 8, 120, 3, 0.4); });
        AudioSys.play('roar');
        break;
      }
      case 'fire_explosion': case 'meteor_rain': case 'rock_storm': case 'poison_pools': {
        const isRock = atk === 'rock_storm', isPoison = atk === 'poison_pools', isMeteor = atk === 'meteor_rain';
        const n = (isMeteor || isRock ? 9 : 5) + ph * 2;
        this.bossAct(e, 0.8);
        for (let i = 0; i < n; i++) this.after(i * (isMeteor ? 0.12 : 0.15), () => {
          if (e.dead) return;
          const lead = i === 0 ? 0 : rand(20, isMeteor || isRock ? 300 : 180), a = rand(0, TAU);
          const tx = p.x + p.vx * 0.4 + Math.cos(a) * lead, ty = p.y + p.vy * 0.4 + Math.sin(a) * lead, r = isPoison ? 70 : 85;
          const color = isPoison ? '#70e040' : isRock ? '#c0a080' : fireCol;
          if (isPoison || isRock) {
            const img = isRock ? FxArt.shape('rock', e.evo ? '#5a4a50' : '#8c877c') : FxArt.orb('#70e040', 8);
            this.addTelegraph({ kind: 'circle', x: tx, y: ty, r, delay: 0.9, color });
            this.lob('e', e.x, e.y - 50, tx, ty, 0.9, 160, img, () => {
              if (dist2(tx, ty, p.x, p.y) < (r + p.r) * (r + p.r)) this.hurtPlayer(dmg * (isRock ? 0.9 : 0.5), isRock ? 'physical' : 'poison', null);
              if (isPoison) this.addZone({ x: tx, y: ty, r, dur: 6, dmg: dmg * 0.3, el: 'poison', owner: 'e', kind: 'poison', color: e.evo ? '#40ffc0' : '#70e040' });
              else { this.fx.explosion(tx, ty, r * 0.8, '#c0a080'); this.fx.burst(tx, ty, '#8c877c', 12, 200, 4, 0.6, { add: false, grav: 300 }); }
              AudioSys.play('smallboom');
            }, { size: isRock ? 1.4 : 1.2 });
          } else {
            this.addTelegraph({ kind: 'circle', x: tx, y: ty, r, delay: isMeteor ? 1.1 : 1.0, color: fireCol, fire: (tg) => { if (this.playerInTelegraph(tg)) this.hurtPlayer(dmg * 0.9, 'fire', null); this.fx.explosion(tx, ty, r, fireCol); AudioSys.play('smallboom'); } });
            if (isMeteor) this.lob('e', tx, ty, tx, ty, 1.1, 0, FxArt.shape('meteor', fireCol), null, { fall: true, r: r * 0.6, size: 1.6, color: fireCol });
          }
        });
        break;
      }
      case 'soul_bolts': {
        const n = 4 + ph * 2;
        this.bossAct(e, 1.0);
        for (let i = 0; i < n; i++) this.after(0.25 + i * 0.12, () => { if (e.dead) return; const a = Math.atan2(p.y - e.y, p.x - e.x) + rand(-1.2, 1.2); this.spawnEProj({ x: e.x, y: e.y - 70, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, r: 10, dmg: dmg * 0.5, color: col, homing: 1.6, el: 'spirit', life: 4.5, src: e }); AudioSys.play('enemyMagic'); });
        break;
      }
      case 'frost_nova': {
        const r = 230 + ph * 20;
        this.bossAct(e, 1.3);
        this.addTelegraph({ kind: 'circle', x: e.x, y: e.y, r, delay: 1.1, color: '#a0e8ff', follow: e, fire: (tg) => {
          this.fx.explosion(e.x, e.y, r, e.evo ? '#e0a0ff' : '#a0e8ff', true); this.addShake(10); AudioSys.play('freeze');
          if (this.playerInTelegraph(tg)) { this.hurtPlayer(dmg * 1.1, 'ice', e); if (!p.flags.slowImmune) { p.slowT = 3; p.slowAmt = 0.5; } }
          for (let i = 0; i < 10 + ph * 2; i++) { const a = i / (10 + ph * 2) * TAU; this.spawnEProj({ x: e.x, y: e.y - 40, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, r: 8, dmg: dmg * 0.35, color: '#c0f0ff', el: 'ice', slow: true, life: 3, src: e }); }
        } });
        break;
      }
      case 'blink_nova': {
        this.bossAct(e, 1.4, { untargetable: true, alpha: 0.2 });
        this.fx.burst(e.x, e.y - 40, col, 20, 200, 4, 0.6);
        this.after(0.5, () => { if (e.dead) return; const a = rand(0, TAU); e.x = clamp(p.x + Math.cos(a) * 170, 100, this.W - 100); e.y = clamp(p.y + Math.sin(a) * 170, 100, this.H - 100); this.fx.burst(e.x, e.y - 40, col, 20, 200, 4, 0.6);
          this.addTelegraph({ kind: 'circle', x: e.x, y: e.y, r: 190, delay: 0.8, color: col, follow: e, fire: (tg) => { e.alpha = 1; e.untargetable = false; this.fx.explosion(e.x, e.y, 190, col, true); if (this.playerInTelegraph(tg)) this.hurtPlayer(dmg * 1.3, 'spirit', e); AudioSys.play('explode'); } }); });
        break;
      }
      case 'grave_field': {
        const n = 5 + ph;
        this.bossAct(e, 0.9);
        for (let i = 0; i < n; i++) this.after(i * 0.18, () => {
          if (e.dead) return;
          const a = rand(0, TAU), rr = i === 0 ? 0 : rand(60, 240), tx = p.x + Math.cos(a) * rr, ty = p.y + Math.sin(a) * rr;
          this.addTelegraph({ kind: 'circle', x: tx, y: ty, r: 70, delay: 1.0, color: col, fire: (tg) => { this.fx.explosion(tx, ty, 70, col); if (this.playerInTelegraph(tg)) this.hurtPlayer(dmg * 0.8, 'shadow', null); if (!e.duel) { const m = this.spawnEnemy('skelminion', tx, ty, { summoned: true, force: true, evo: e.evo }); if (m) m.hp = m.maxHp = m.hp * 0.6; } else this.addZone({ x: tx, y: ty, r: 60, dur: 2.5, dmg: dmg * 0.2, el: 'shadow', owner: 'e', kind: 'poison', color: col }); AudioSys.play('smallboom'); } });
        });
        break;
      }
      case 'fire_ring': case 'radial_spit': case 'bone_ring': {
        const n = (atk === 'fire_ring' ? 18 : atk === 'bone_ring' ? 14 : 12) + ph * 2, waves = atk === 'fire_ring' ? 2 : 3;
        const color = atk === 'fire_ring' ? fireCol : atk === 'bone_ring' ? (e.evo ? '#ffc0ff' : '#e8e0cc') : (e.evo ? '#40ffc0' : '#90ff40');
        this.bossAct(e, 0.5 + waves * 0.4);
        for (let w = 0; w < waves; w++) this.after(0.3 + w * 0.4, () => { if (e.dead) return; for (let i = 0; i < n; i++) { const a = i / n * TAU + w * 0.2; this.spawnEProj({ x: e.x, y: e.y - 40, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, r: 10, dmg: dmg * 0.45, color, el: atk === 'fire_ring' ? 'fire' : atk === 'bone_ring' ? 'physical' : 'poison', life: 5, src: e }); } AudioSys.play('enemyMagic'); });
        break;
      }
      case 'shockwave': case 'quake': case 'wing_shock': {
        const reps = atk === 'quake' ? 3 : 1;
        this.bossAct(e, 0.8 + reps * 0.4);
        for (let i = 0; i < reps; i++) this.after(0.6 + i * 0.45, () => { if (e.dead) return; this.bossShockwave(e, atk === 'wing_shock' ? 520 : 650, dmg * 0.8, atk === 'wing_shock'); this.addShake(10); AudioSys.play('slam'); });
        this.addTelegraph({ kind: 'circle', x: e.x, y: e.y, r: 60, delay: 0.6, color: '#ffb040', follow: e });
        break;
      }
      case 'rock_throw': {
        const n = 3 + ph;
        this.bossAct(e, 1.0);
        for (let i = 0; i < n; i++) this.after(0.3 + i * 0.22, () => {
          if (e.dead) return;
          const tx = p.x + p.vx * 0.6 + rand(-40, 40), ty = p.y + p.vy * 0.6 + rand(-40, 40), r = 70;
          this.addTelegraph({ kind: 'circle', x: tx, y: ty, r, delay: 0.85, color: '#c0a080' });
          this.lob('e', e.x + 30, e.y - 90, tx, ty, 0.85, 200, FxArt.shape('rock', e.evo ? '#5a4a50' : '#8c877c'), () => { if (dist2(tx, ty, p.x, p.y) < (r + p.r) ** 2) this.hurtPlayer(dmg, 'physical', null); this.fx.explosion(tx, ty, r * 0.8, '#c0a080'); for (let k = 0; k < 5; k++) { const a = rand(0, TAU); this.spawnEProj({ x: tx, y: ty, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, r: 6, dmg: dmg * 0.3, color: '#c0a080', life: 0.8, src: e }); } AudioSys.play('smallboom'); }, { size: 2 });
        });
        break;
      }
      case 'stance': {
        this.bossAct(e, 1.2); e.stance = 4 + ph; this.notify(`${e.name} enters a defensive stance!`, '#a0d8ff');
        this.fx.ring(e.x, e.y, 120, '#a0d8ff', 0.6, 6);
        for (let i = 0; i < 6 + ph * 2; i++) { const a = i / (6 + ph * 2) * TAU; this.spawnEProj({ x: e.x, y: e.y - 40, vx: Math.cos(a) * 180, vy: Math.sin(a) * 180, r: 10, dmg: dmg * 0.4, color: '#c0a080', img: FxArt.orb('#c0a080', 8), life: 4, src: e }); }
        break;
      }
      case 'web_trap': case 'web_ring': {
        const n = atk === 'web_ring' ? 8 : 3 + ph;
        this.bossAct(e, 0.8);
        for (let i = 0; i < n; i++) {
          const a = atk === 'web_ring' ? i / n * TAU : rand(0, TAU), rr = atk === 'web_ring' ? 150 : rand(0, 160);
          const tx = p.x + Math.cos(a) * rr, ty = p.y + Math.sin(a) * rr;
          this.addTelegraph({ kind: 'circle', x: tx, y: ty, r: 75, delay: 0.8, color: '#e0e0e0' });
          this.lob('e', e.x, e.y - 40, tx, ty, 0.8, 140, FxArt.shape('web'), () => this.addZone({ x: tx, y: ty, r: 75, dur: 7, slow: 0.65, dmg: dmg * 0.05, owner: 'e', kind: 'web', color: '#ffffff' }), { size: 1.4 });
        }
        break;
      }
      case 'leap': case 'dive': {
        const tx = p.x, ty = p.y, r = atk === 'dive' ? 210 : 150;
        this.bossAct(e, 1.6, { untargetable: true, alpha: 0.25 });
        const tg = this.addTelegraph({ kind: 'circle', x: tx, y: ty, r, delay: 1.4, color: '#ff3030', follow: atk === 'dive' ? p : null, fire: (t) => {
          e.x = t.x; e.y = t.y; e.alpha = 1; e.untargetable = false;
          if (this.playerInTelegraph(t)) this.hurtPlayer(dmg * 1.5, B.el, e);
          this.fx.explosion(t.x, t.y, r, B.id === 'dragon' ? fireCol : '#90ff40', true); this.addShake(16); AudioSys.play('slam');
          if (atk === 'dive') this.bossShockwave(e, 500, dmg * 0.6);
        } });
        if (atk === 'dive') this.after(1.0, () => { tg.follow = null; });
        break;
      }
      case 'fire_breath': {
        const dur = 2.2 + ph * 0.3, arc = 0.9;
        let a0 = ang;
        this.bossAct(e, 0.8 + dur);
        this.addTelegraph({ kind: 'cone', x: e.x, y: e.y - 30, r: 380, ang: a0, arc, delay: 0.8, color: fireCol, fire: () => {
          let tick = 0;
          e.actTick = (dt) => {
            const want = Math.atan2(p.y - e.y, p.x - e.x); a0 += clamp(angDiff(a0, want), -0.6 * dt, 0.6 * dt);
            e.facing = Math.cos(a0) < 0 ? -1 : 1;
            for (let i = 0; i < 4; i++) { const aa = a0 + rand(-arc / 2, arc / 2), sp = rand(380, 620); this.fx.p(e.x + Math.cos(a0) * 60 * e.facing, e.y - 60, Math.cos(aa) * sp, Math.sin(aa) * sp, 0.65, rand(8, 16), Math.random() < 0.5 ? fireCol : '#ffe070', { kind: 'flame', drag: 1.2, shrink: false }); }
            tick -= dt;
            if (tick <= 0) { tick = 0.2; const dd = dist(p.x, p.y, e.x, e.y); if (dd < 400 && Math.abs(angDiff(a0, Math.atan2(p.y - e.y, p.x - e.x))) < arc / 2) this.hurtPlayer(dmg * 0.35, 'fire', null, false); }
            if (Math.random() < 0.1) AudioSys.play('flame');
          };
        } });
        break;
      }
    }
  },
  bossShockwave(e, max, dmg, push) {
    (e.waves = e.waves || []).push({ x: e.x, y: e.y, r: 20, speed: 380, max, dmg, hit: false, push });
    this.fx.ring(e.x, e.y, max, e.bdef.id === 'golem' ? '#d0c0a0' : '#ffb070', max / 380, 8);
  },
  onBossDeath(e) {
    const B = e.bdef, p = this.player;
    this.boss = null; this.bossKills++; this.duelRing = null;
    if (e.wardCrystals) for (const c of e.wardCrystals) if (!c.dead) this.dealDamage(c, c.hp + 1, { raw: true, noCrit: true, silent: true });
    if (B.id === 'dragon' && e.evo) Save.data.stats.flags.dragonEvo = true;
    this.slowmo = 1.6; this.screenFlash('#ffffff', 0.9); this.addShake(18); AudioSys.play('roar');
    this.banner(`${e.name} DEFEATED!`, 'Victory is yours', '#ffd84a', 3.5);
    // cinematic explosions during death animation
    for (let i = 0; i < 10; i++) this.after(i * 0.22, () => this.fx.explosion(e.x + rand(-60, 60), e.y - rand(0, 90), rand(40, 90), i % 2 ? B.deathColor : '#ffffff', true));
    this.after(2.4, () => { this.fx.explosion(e.x, e.y - 40, 260, B.deathColor, true); this.addShake(20); AudioSys.play('explode'); this.screenFlash(B.deathColor, 0.6); });
    // enemies-on-screen cleanup (summons die with boss)
    for (const m of this.enemies) if (m.summoned && !m.dead) this.dealDamage(m, m.hp + 1, { raw: true, noCrit: true, silent: true });
    // rewards
    this.after(2.5, () => {
      this.spawnPickup('bosschest', e.x, e.y);
      this.spawnPickup('core', e.x + 30, e.y, 1 + (e.evo ? 1 : 0));
      if (B.id === 'dragon' || e.evo) this.mats.scale += B.id === 'dragon' ? 2 : 1;
      if (e.evo && this.wave >= 40) this.mats.essence += 1;
      if (e.evo) this.notify('+ Rare boss materials!', '#40e0ff', 'essence');
      for (let i = 0; i < 18; i++) this.spawnPickup('coin', e.x + rand(-60, 60), e.y + rand(-60, 60), Math.ceil((5 + this.wave) * p.stats.goldMult));
      for (let i = 0; i < 6; i++) this.spawnXp(e.x + rand(-50, 50), e.y + rand(-50, 50), B.xp * (1 + this.wave * 0.05) / 6);
      this.spawnPickup('potion', e.x - 30, e.y + 20);
      this.spawnPickup('ultorb', e.x + 30, e.y + 20);
      for (let i = 0; i < e.affixes.length * 6; i++) this.spawnPickup('coin', e.x + rand(-60, 60), e.y + rand(30, 70), Math.ceil((5 + this.wave) * p.stats.goldMult)); // affixes pay out coins (one chest per floor)
    });
    this.onBossDefeated(e);
  },
});
function id2keep(id) { return id === 'dragon' ? 260 : id === 'lich' ? 230 : id === 'spiderqueen' ? 150 : 120; }
const BOSS_SLOT_HP = [3800, 5200, 6000, 7000, 9000, 12000];
