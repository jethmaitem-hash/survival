'use strict';
// =====================================================================
// ENEMY AI — spawning, per-type behaviours, modifiers, status effects.
// =====================================================================
Object.assign(Game.prototype, {
  // base curves (polynomial so the 300-floor tower stays finite), multiplied by the adaptive threat
  // floors 1-14 ease in (a base class climbs them before its first ascension at floor 11)
  earlyEase(w) { return 0.86 + 0.14 * Math.min(1, (w - 1) / 10); },
  hpScale(w) { return (1 + 0.2 * (w - 1)) * Math.pow(1 + 0.03 * (w - 1), 1.5) * this.earlyEase(w); },
  dmgScale(w) { return (1 + 0.09 * (w - 1)) * Math.pow(1 + 0.012 * (w - 1), 1.4) * this.earlyEase(w); },
  // The horde adapts: enemies get extra HP when your damage outgrows the floor, and extra damage
  // when your toughness does. Exponents < 1 keep your growth meaningful.
  initThreat() { this.threat = { hp: 1, dmg: 1, dps: 0, t: 0, last: 0, n: 0, mercy: 0 }; },
  // TOWER'S MERCY (build 29): the floor's expected hero. A typical soldier's hit is ~6% of this EHP,
  // and this DPS kills a floor's foes at the pace the tower was tuned for.
  floorRefEhp(w) { return 300 * this.dmgScale(w); },
  floorRefDps(w) { return 260 * this.hpScale(w); },
  // Tower's Mercy only from floor 21 (the first two lands stay at full strength) and only for a hero
  // below half the floor's expected toughness or damage
  mercyOn(w) { return this.journey && w >= 21; },
  // damage threat from the hero's toughness, fresh at every spawn (the first squads of a floor too)
  threatDmg() {
    const s = this.player.stats, w = this.wave || 1, ehp = s.maxHp * (1 + s.armor / 100) / Math.max(0.2, 1 - s.dr) + (s.maxShield || 0), er = ehp / this.floorRefEhp(w);
    // tougher than the old reference: foes hit harder (as before build 29) ...
    const up = Math.pow(clamp(ehp / Math.max(120 * (1 + 0.1 * (w - 1)), this.floorRefEhp(w) * 0.5), 1, 1e5), 0.55);
    // ... frailer than the floor expects: Tower's Mercy softens their blows (the product stays rising with toughness)
    this.mercyCap = er < 0.5 && this.mercyOn(w); // also: no soldier's blow takes more than 20% of max HP (player.js)
    return up * (er < 0.5 && this.mercyOn(w) ? Math.max(0.01, Math.pow(er / 0.5, 0.95)) : 1);
  },
  updateThreat(dt) {
    const T = this.threat, p = this.player; T.t += dt;
    T.dmg = this.threatDmg();
    if (T.t < 1) return;
    const tot = this.totalDamage || 0, sample = (tot - T.last) / T.t; T.last = tot; T.t = 0;
    if (this.enemies.length > 3 && !this.traveling) { T.dps += (sample - T.dps) * (sample > T.dps ? 0.15 : 0.05); T.n++; }
    const w = this.wave, s = p.stats;
    // light safety net only (build 12): getting stronger must be felt, so the horde catches up slowly
    const dr = T.dps / this.floorRefDps(w);
    // Tower's Mercy: a hero whose damage is far behind the floor (under half) faces foes with less HP
    // (exponent < 1: catching up still pays off, but the floor stays beatable)
    if (dr < 0.5 && T.n >= 6 && this.mercyOn(w)) T.hp = Math.max(0.12, Math.pow(dr / 0.5, 0.75));
    else T.hp = Math.max(Math.pow(Math.max(1, dr), 0.6), T.hp >= 1 ? T.hp * 0.99 : 1);
    this.mercyNotice();
  },
  // say so (once per floor) when the tower is holding back for an under-powered hero
  mercyNotice() {
    const T = this.threat; if (!this.journey || this.wave % REGION_WAVES === 0) return;
    const cut = Math.max(1 - T.dmg, 1 - T.hp);
    if (cut < 0.35 || T.mercy === this.wave) return;
    T.mercy = this.wave;
    this.notify(`Tower's Mercy: your hero is under-powered for floor ${this.wave}. Foes deal ${Math.round((1 - Math.min(1, T.dmg)) * 100)}% less damage and have ${Math.round((1 - Math.min(1, T.hp)) * 100)}% less HP. Upgrade gear, talents and class to climb at full power.`, '#80e0ff', 'shield');
  },
  speedScale(w) { return 1 + Math.min(0.35, 0.008 * (w - 1)); },
  spawnEnemy(type, x, y, o = {}) {
    if (this.enemies.length >= this.maxEnemies + 40 && !o.force) return null;
    const D = ENEMIES[type], w = this.wave, dm = this.diff;
    const th = this.threat || { hp: 1, dmg: 1 }; if (this.threat) th.dmg = this.threatDmg();
    let hp = D.hp * this.hpScale(w) * (1 + dm.hp) * th.hp, dmg = D.dmg * this.dmgScale(w) * (1 + dm.dmg) * th.dmg, speed = D.speed * this.speedScale(w) * (1 + dm.speed), scale = 1;
    const mods = o.mods || [];
    if (o.evo) { hp *= 1.7; dmg *= 1.3; speed *= 1.08; }
    for (const m of mods) { const M = MODIFIERS[m]; hp *= M.hp; dmg *= M.dmg; speed *= M.speed || 1; scale *= M.scale || 1; }
    if (o.champion) { hp *= 3; scale *= 1.1; }
    if (o.summoned) hp *= 0.8;
    if (!o.champion && !o.force && this.floorHpMul && this.floorHpMul !== 1) hp *= this.floorHpMul; // Horde floors: weaker foes
    const e = {
      id: uid(), type, def: D, x, y, r: D.r * scale, hp, maxHp: hp, dmg, speed, scale, mods, elite: mods.includes('elite') || !!o.champion, evo: !!o.evo, summoned: !!o.summoned, champion: !!o.champion,
      kx: 0, ky: 0, vx: 0, vy: 0, anim: 'walk', animT: Math.random(), hurtT: 0, atkT: 0, facing: 1, slowT: 0, slowAmt: 0, frozenT: 0, stunT: 0,
      burn: { dps: 0, t: 0 }, poison: { dps: 0, t: 0 }, dotT: 0, markT: 0, markAmp: 0, contactCd: 0, modT: rand(0, 1),
      ai: { t: rand(0, 2), cd: rand(1, 3), cd2: rand(4, 8), state: 'move', st: 0 }, sheet: enemySheet(D.look, !!o.evo), flying: D.flying, alpha: 1, name: o.name,
    };
    if (D.noContact) e.noContact = true;
    if (mods.includes('shielded')) e.barrier = e.barrierMax = hp * 0.45;
    if (D.objective) { e.objective = true; e.noKnock = true; }
    this.enemies.push(e);
    return e;
  },
  enemyShoot(e, ang, spec, n = 1, spread = 0.25) {
    for (let i = 0; i < n; i++) {
      const a = ang + (n > 1 ? (i - (n - 1) / 2) * spread : 0);
      const pr = this.spawnEProj({ x: e.x + Math.cos(a) * e.r, y: e.y - e.r - 6 + Math.sin(a) * e.r, vx: Math.cos(a) * spec.speed, vy: Math.sin(a) * spec.speed, r: spec.r, dmg: e.dmg * (spec.dmg || 1), color: spec.color, homing: spec.homing, slow: spec.slow, el: e.def.el, life: 4.5, src: e });
      if (pr && spec.fireZone) pr.onEnd = (q) => this.addZone({ x: q.x, y: q.y + 10, r: 55, dur: 3.5, dmg: e.dmg * 0.35, el: 'fire', owner: 'e', kind: 'fire', color: '#ff6020' });
    }
    e.atkT = 0.35; e.animT = 0;
    AudioSys.play(spec.homing || spec.slow ? 'enemyMagic' : 'enemyShot');
  },
  updateEnemies(dt) {
    const p = this.player, near = this.tmp;
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.animT += dt; e.hurtT -= dt; e.atkT -= dt; e.contactCd -= dt; e.slowT -= dt; e.frozenT -= dt; e.stunT -= dt; e.markT -= dt; e.ai.t += dt; e.ai.cd -= dt; e.ai.cd2 -= dt; e.modT -= dt;
      // damage over time
      e.dotT -= dt;
      if (e.dotT <= 0) {
        e.dotT = 0.5;
        const dot = (e.burn.t > 0 ? e.burn.dps : 0) + (e.poison.t > 0 ? e.poison.dps : 0);
        if (dot > 0) { this.dealDamage(e, dot * 0.5, { raw: true, noCrit: true, dot: true, color: e.burn.t > 0 ? '#ff8030' : '#80ff40' }); if (e.dead) continue; }
        if (this.diffFlags.regen && !e.boss) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * this.diffFlags.regen * 0.5);
      }
      e.burn.t -= dt; e.poison.t -= dt;
      if (e.burn.t > 0 && Math.random() < 0.15) this.fx.p(e.x + rand(-8, 8), e.y - rand(5, 25), 0, -40, 0.4, 4, '#ff7020', { kind: 'flame' });
      // modifier effects
      if (e.mods.length && e.modT <= 0) {
        e.modT = 0.7;
        if (e.mods.includes('burning')) this.addZone({ x: e.x, y: e.y, r: 34 * e.scale, dur: 2.4, dmg: e.dmg * 0.25, el: 'fire', owner: 'e', kind: 'fire', color: '#ff6020' });
        if (e.mods.includes('toxic') && Math.random() < 0.3) this.addZone({ x: e.x, y: e.y, r: 50 * e.scale, dur: 4, dmg: e.dmg * 0.3, el: 'poison', owner: 'e', kind: 'poison', color: '#70e040' });
      }
      if (e.mods.includes('frozen') && dist2(e.x, e.y, p.x, p.y) < 110 * 110 && !p.flags.slowImmune) { p.slowT = 0.3; p.slowAmt = 0.3; }
      if (e.boss) { this.updateBoss(e, dt); continue; }
      // ---- behaviour ----
      const frozen = e.frozenT > 0 || e.stunT > 0;
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx);
      let spd = e.speed * (e.slowT > 0 ? 1 - e.slowAmt : 1) * (this.totemEmpower && !e.objective ? 1.3 : 1), mvx = 0, mvy = 0;
      if (!frozen) {
        let r = this.enemyAI(e, dt, d, ang, spd);
        if (e.sq) r = this.squadMove(e, dt, d, ang, spd, r); // floor army tactics (army.js)
        mvx = r[0]; mvy = r[1];
      }
      // separation
      if (!e.flying || Math.random() < 0.5) {
        this.grid.query(e.x, e.y, e.r * 2, near); let c = 0;
        for (const o of near) {
          if (o === e || o.dead || c > 5) continue;
          const ox = e.x - o.x, oy = e.y - o.y, rr = e.r + o.r, dd = ox * ox + oy * oy;
          if (dd < rr * rr && dd > 0.01) { const q = Math.sqrt(dd), push = (rr - q) / rr * 90; mvx += ox / q * push; mvy += oy / q * push; c++; }
        }
      }
      const kd = Math.exp(-7 * dt); e.kx *= kd; e.ky *= kd;
      e.vx = mvx + e.kx; e.vy = mvy + e.ky; // auto target leads moving foes
      e.x += e.vx * dt; e.y += e.vy * dt;
      this.collideWorld(e);
      if (Math.abs(mvx) > 5) e.facing = mvx < 0 ? -1 : 1;
      // contact damage
      const rr = e.r + p.r - 2;
      if (!p.dead && e.contactCd <= 0 && !frozen && dist2(e.x, e.y, p.x, p.y) < rr * rr && !e.noContact) {
        e.contactCd = 0.7; e.atkT = 0.3; e.animT = 0;
        this.hurtPlayer(e.dmg * (e.ai.state === 'charge' ? 1.5 : 1), e.def.el || 'physical', e);
      }
      if (e.hurtT > 0.05) e.anim = 'hurt';
      else if (e.atkT > 0) e.anim = 'attack';
      else if (frozen) e.anim = 'idle';
      else e.anim = e.ai.state === 'charge' || e.ai.state === 'ambush' ? 'run' : (Math.abs(mvx) + Math.abs(mvy) > 10 ? 'walk' : 'idle');
    }
    if (this.enemies.some((e) => e.dead)) this.enemies = this.enemies.filter((e) => !e.dead);
  },
  // returns desired velocity
  enemyAI(e, dt, d, ang, spd) {
    const p = this.player, A = e.ai, D = e.def;
    const toward = [Math.cos(ang) * spd, Math.sin(ang) * spd];
    switch (D.ai) {
      case 'slime': { const ph = (A.t % 1.1) / 1.1; return ph < 0.55 ? [toward[0] * 1.8, toward[1] * 1.8] : [0, 0]; }
      case 'chaser': {
        if (D.lunge) {
          if (A.state === 'lunge') { A.st -= dt; if (A.st <= 0) { A.state = 'move'; A.cd = rand(2, 3.5); } return [Math.cos(A.la) * spd * 2.6, Math.sin(A.la) * spd * 2.6]; }
          if (d < 95 && A.cd <= 0) { A.state = 'lunge'; A.st = 0.32; A.la = ang; e.atkT = 0.3; }
        }
        return toward;
      }
      case 'totem': return [0, 0];
      case 'flee': { // treasure goblin: runs from the player, zig-zagging
        if (d > 900) return [0, 0];
        const wob = Math.sin(A.t * 3 + e.id) * 0.9, a = ang + Math.PI + wob;
        if (Math.random() < 0.2) this.fx.p(e.x + rand(-6, 6), e.y - 10, rand(-20, 20), -30, 0.5, 3, '#ffd040', { drag: 2 });
        return [Math.cos(a) * spd * (d < 260 ? 1.25 : 0.8), Math.sin(a) * spd * (d < 260 ? 1.25 : 0.8)];
      }
      case 'bat': { const wob = Math.sin(A.t * 5 + e.id) * spd * 0.7; return [toward[0] - Math.sin(ang) * wob, toward[1] + Math.cos(ang) * wob]; }
      case 'charger': {
        if (A.state === 'windup') { A.st -= dt; if (A.st <= 0) { A.state = 'charge'; A.st = 0.65; } return [0, 0]; }
        if (A.state === 'charge') { A.st -= dt; if (Math.random() < 0.5) this.fx.p(e.x, e.y, rand(-30, 30), rand(-30, 30), 0.5, 6, '#a09080', { add: false, kind: 'smoke' }); if (A.st <= 0) { A.state = 'move'; A.cd = rand(3.5, 5.5); } return [Math.cos(A.ca) * spd * 4.2, Math.sin(A.ca) * spd * 4.2]; }
        if (d > 150 && d < 430 && A.cd <= 0) { A.state = 'windup'; A.st = 0.75; A.ca = ang; this.addTelegraph({ kind: 'line', x: e.x, y: e.y, ang, len: spd * 4.2 * 0.65 + 30, w: e.r * 2, delay: 0.75, color: '#ff6030' }); }
        return toward;
      }
      case 'caster': case 'reaper': {
        const keep = (D.keep || 280) * (e.closeIn ? 0.45 : 1); // army soldiers engaged too long close in (army.js)
        let v;
        if (d > keep + 40) v = toward; else if (d < keep - 70) v = [-toward[0], -toward[1]];
        else { const s = (e.id % 2 ? 1 : -1) * spd * 0.6; v = [-Math.sin(ang) * s, Math.cos(ang) * s]; }
        if (A.cd <= 0 && d < keep + 260) { A.cd = D.shot.cd * rand(0.85, 1.2); this.enemyShoot(e, ang, D.shot, e.evo ? 3 : 1, 0.25); }
        if (D.teleport && d < 150 && A.cd2 <= 0) { A.cd2 = rand(5, 8); this.teleportEnemy(e, p.x, p.y, 300); }
        if (D.ai === 'reaper' && A.cd2 <= 0) {
          A.cd2 = rand(7, 10);
          for (let i = 0; i < (e.evo ? 3 : 2); i++) this.spawnEnemy('spirit', e.x + rand(-20, 20), e.y + rand(-20, 20), { summoned: true, evo: e.evo });
          this.fx.burst(e.x, e.y - 20, '#60ffd0', 12, 120, 3, 0.5);
        }
        return v;
      }
      case 'exploder': {
        if (A.state === 'fuse') {
          A.st -= dt;
          if (A.st <= 0) {
            const r = D.blast * e.scale;
            this.fx.explosion(e.x, e.y, r, e.evo ? '#c060ff' : '#ff8020');
            if (dist2(e.x, e.y, p.x, p.y) < (r + p.r) * (r + p.r)) this.hurtPlayer(e.dmg, 'fire', null);
            AudioSys.play('explode'); this.addShake(5);
            e.noCorpse = true; this.killEnemy(e, null);
          }
          return [0, 0];
        }
        if (d < 58) { A.state = 'fuse'; A.st = 0.65; e.atkT = 0.65; this.addTelegraph({ kind: 'circle', x: e.x, y: e.y, r: D.blast * e.scale, delay: 0.65, color: '#ff8020', follow: e }); }
        return [toward[0] * 1.1, toward[1] * 1.1];
      }
      case 'knight': {
        if (A.state === 'windup') { A.st -= dt; if (A.st <= 0) { A.state = 'move'; A.cd = rand(2.2, 3.2); } return [0, 0]; }
        if (d < 120 && A.cd <= 0) {
          A.state = 'windup'; A.st = 0.7; e.atkT = 0.7; e.animT = 0;
          const a0 = ang;
          this.addTelegraph({ kind: 'cone', x: e.x, y: e.y, r: 140 * e.scale, ang: a0, arc: 1.7, delay: 0.62, color: '#ff3030', fire: (tg) => { if (this.playerInTelegraph(tg)) this.hurtPlayer(e.dmg * 1.6, 'physical', e); this.slashes.push({ x: e.x + Math.cos(a0) * 50, y: e.y - 20 + Math.sin(a0) * 50, ang: a0, arc: 1.7, r: 90, color: e.evo ? '#40ffb0' : '#ff4040', t: 0, dur: 0.25 }); AudioSys.play('heavy'); } });
        }
        return toward;
      }
      case 'stalker': {
        // build 33: hit-and-run. One strike from behind, then it flees and stays visible (no more hugging the hero)
        if (A.state === 'ambush') { A.st -= dt; e.alpha = 1; if (A.st <= 0 || e.contactCd > 0.3) { A.state = 'flee'; A.st = 2.6; A.cd = rand(6, 9); e.contactCd = 2.6; } return [toward[0] * 2.2, toward[1] * 2.2]; }
        if (A.state === 'flee') { A.st -= dt; e.alpha = 0.85; e.contactCd = Math.max(e.contactCd, 0.2); if (A.st <= 0) A.state = 'move'; return [-toward[0] * 1.3, -toward[1] * 1.3]; }
        e.alpha = 0.65 + 0.1 * Math.sin(A.t * 4);
        if (d < 150) return [-toward[0] * 0.9, -toward[1] * 0.9]; // waits at a distance for its next ambush
        if (A.cd <= 0 && d < 700) {
          const mvA = Math.atan2(p.vy, p.vx), behind = (Math.abs(p.vx) + Math.abs(p.vy) > 20) ? mvA + Math.PI : rand(0, TAU);
          this.fx.burst(e.x, e.y - 15, '#a040ff', 12, 120, 3, 0.4);
          e.x = clamp(p.x + Math.cos(behind) * 110, 50, this.W - 50); e.y = clamp(p.y + Math.sin(behind) * 110, 50, this.H - 50);
          this.fx.burst(e.x, e.y - 15, '#ff40a0', 12, 120, 3, 0.4);
          A.state = 'ambush'; A.st = 1.0; e.atkT = 0.3;
        }
        return [toward[0] * 0.8, toward[1] * 0.8];
      }
      case 'crawler': {
        if (A.cd <= 0) { A.cd = e.evo ? 1.1 : 1.6; this.addZone({ x: e.x, y: e.y, r: 46 * e.scale, dur: 5, dmg: e.dmg * 0.35, el: 'poison', owner: 'e', kind: 'poison', color: e.evo ? '#ff40c0' : '#70e040' }); }
        if (e.evo && A.cd2 <= 0 && d < 350) { A.cd2 = 3; this.enemyShoot(e, ang, { speed: 300, r: 7, color: '#ff40c0', dmg: 0.6 }, 3, 0.3); }
        return toward;
      }
      case 'icebeast': {
        if (A.cd <= 0 && d < 420) { A.cd = D.shot.cd; this.enemyShoot(e, ang, D.shot, e.evo ? 5 : D.shot.n, 0.22); }
        return [toward[0] * 0.9, toward[1] * 0.9];
      }
      case 'necro': {
        const keep = D.keep; let v;
        if (d > keep + 40) v = toward; else if (d < keep - 80) v = [-toward[0], -toward[1]]; else v = [0, 0];
        if (A.cd <= 0) {
          A.cd = rand(6, 8);
          for (let i = 0; i < (e.evo ? 3 : 2); i++) this.spawnEnemy('skelminion', e.x + rand(-30, 30), e.y + rand(-30, 30), { summoned: true, evo: e.evo });
          this.fx.burst(e.x, e.y - 10, '#60ff80', 16, 140, 3, 0.6); e.atkT = 0.5; AudioSys.play('enemyMagic');
        }
        if (A.cd2 <= 0) {
          A.cd2 = rand(9, 12);
          const c = this.corpses.find((k) => !k.boss && !k.revived && !k.summoned && dist2(k.x, k.y, e.x, e.y) < 320 * 320 && k.type !== 'exploder');
          if (c) { c.revived = true; const r = this.spawnEnemy(c.type, c.x, c.y, { evo: c.evo, summoned: true }); if (r) { r.hp = r.maxHp * 0.5; r.revived = true; } this.addArc(e.x, e.y - 30, c.x, c.y - 10, '#60ff80', 2); this.fx.burst(c.x, c.y - 10, '#60ff80', 14, 120, 3, 0.6); }
        }
        return v;
      }
      case 'void': {
        if (A.state === 'fade') { A.st -= dt; e.alpha = Math.max(0.1, A.st / 0.5); if (A.st <= 0) { this.teleportEnemy(e, p.x, p.y, 170); A.state = 'move'; e.alpha = 1; } return [0, 0]; }
        if (A.cd <= 0) { A.cd = rand(3.5, 5); A.state = 'fade'; A.st = 0.5; }
        if (A.cd2 <= 0 && d < 420) {
          A.cd2 = rand(3, 4.5);
          const n = e.evo ? 12 : 8;
          for (let i = 0; i < n; i++) { const a = i / n * TAU; this.spawnEProj({ x: e.x, y: e.y - 20, vx: Math.cos(a) * 80, vy: Math.sin(a) * 80, accel: 1.2, r: 9, dmg: e.dmg * 0.7, color: e.evo ? '#ff3060' : '#c040ff', el: 'void', life: 4, src: e }); }
          e.atkT = 0.4; AudioSys.play('enemyMagic');
        }
        return toward;
      }
    }
    return toward;
  },
  teleportEnemy(e, cx, cy, r) {
    this.fx.burst(e.x, e.y - 15, '#a040ff', 14, 140, 3, 0.45);
    for (let i = 0; i < 6; i++) {
      const a = rand(0, TAU), x = clamp(cx + Math.cos(a) * r, 60, this.W - 60), y = clamp(cy + Math.sin(a) * r, 60, this.H - 60);
      if (!this.pointBlocked(x, y, e.r)) { e.x = x; e.y = y; break; }
    }
    this.fx.burst(e.x, e.y - 15, '#c060ff', 14, 140, 3, 0.45);
  },
  drawEnemy(ctx, e) {
    // modifier auras
    if (e.mods.length) {
      ctx.globalCompositeOperation = 'lighter';
      e.mods.forEach((m, i) => { const col = MODIFIERS[m].color; Art.drawImg(ctx, FxArt.glow(col, 32), e.x, e.y - e.r * 0.8, 0, e.r / 16 + 0.3 + i * 0.3, 0.45 + 0.15 * Math.sin(this.time * 5 + i)); });
      ctx.globalCompositeOperation = 'source-over';
    }
    if (e.markT > 0) { ctx.strokeStyle = `rgba(255,40,90,${0.6 + 0.3 * Math.sin(this.time * 10)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(e.x, e.y, e.r + 6, (e.r + 6) * 0.5, 0, 0, TAU); ctx.stroke(); }
    const sp = { walk: 1.6, run: 2.6, idle: 1, attack: 3, hurt: 6 }[e.anim] || 1;
    const t = e.anim === 'attack' ? clamp(e.animT * 3, 0, 0.99) : e.animT * sp;
    e.sheet.draw(ctx, e.anim, t, e.x, e.y, e.scale, e.facing < 0, e.alpha);
    if (e.barrier > 0) { const k = e.barrier / e.barrierMax; ctx.strokeStyle = `rgba(110,170,255,${0.35 + 0.45 * k})`; ctx.lineWidth = 2 + k * 2; ctx.beginPath(); ctx.arc(e.x, e.y - e.r * 0.9, e.r * 1.35, 0, TAU); ctx.stroke(); }
    if (e.objective && !e.dead) { ctx.strokeStyle = `rgba(255,216,74,${0.5 + 0.4 * Math.sin(this.time * 6)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(e.x, e.y, e.r + 8, (e.r + 8) * 0.45, 0, 0, TAU); ctx.stroke(); }
    if (e.frozenT > 0) { ctx.globalCompositeOperation = 'lighter'; Art.drawImg(ctx, FxArt.glow('#80d8ff', 24), e.x, e.y - e.r, 0, e.r / 12, 0.6); ctx.globalCompositeOperation = 'source-over'; }
    // health bar
    if (e.hp < e.maxHp && !e.boss) {
      const w = Math.max(22, e.r * 2), y = e.y - e.r * 2.4 - 14 * e.scale;
      ctx.fillStyle = 'rgba(10,6,16,0.75)'; ctx.fillRect(e.x - w / 2 - 1, y - 1, w + 2, 5);
      ctx.fillStyle = e.elite ? '#c060ff' : e.mods.length ? '#ff9a30' : '#e83a3a'; ctx.fillRect(e.x - w / 2, y, w * clamp(e.hp / e.maxHp, 0, 1), 3);
    }
    if (e.rage > 0) { ctx.globalCompositeOperation = 'lighter'; Art.drawImg(ctx, FxArt.glow('#ff3020', 32), e.x, e.y - e.r * 0.8, 0, e.r / 16 + 0.2 * e.rage, 0.35 + 0.08 * e.rage); ctx.globalCompositeOperation = 'source-over'; }
    if (e.def.army && !e.dead) { ctx.font = '700 9px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; const y = e.y - e.r * 2.4 - 20 * e.scale; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(e.def.name, e.x, y); ctx.fillStyle = '#ffd8a0'; ctx.fillText(e.def.name, e.x, y); }
    if (e.bearer) { // Standard Bearer's banner
      const bx = e.x - e.facing * e.r * 0.6, top = e.y - e.r * 2.6 - 18 * e.scale, wv = Math.sin(this.time * 6 + e.id) * 3;
      ctx.strokeStyle = '#6a4a20'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(bx, e.y - e.r * 0.4); ctx.lineTo(bx, top); ctx.stroke();
      ctx.fillStyle = e.sq && e.sq.brokenT > 0 ? '#808080' : '#ffb040'; ctx.beginPath(); ctx.moveTo(bx, top); ctx.lineTo(bx + 18, top + 5 + wv); ctx.lineTo(bx, top + 12); ctx.fill();
    }
    if (e.rallyT > 0 && e.sq && !(e.sq.brokenT > 0) && !e.bearer) { ctx.fillStyle = 'rgba(255,176,64,0.8)'; ctx.beginPath(); ctx.arc(e.x, e.y - e.r * 2.2 - 8 * e.scale, 2.5, 0, TAU); ctx.fill(); }
    if (e.champion || e.bounty || e.objective || e.bearer || (e.elite && e.mods.length > 1)) {
      ctx.font = '700 10px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center';
      const label = e.name || e.def.name && e.objective && e.def.name || e.mods.map((m) => MODIFIERS[m].name).join(' ');
      const y = e.y - e.r * 2.4 - 20 * e.scale;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.strokeText(label, e.x, y); ctx.fillStyle = e.champion || e.objective || e.bounty ? '#ffd040' : '#e0b0ff'; ctx.fillText(label, e.x, y);
    }
  },
});
