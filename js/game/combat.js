'use strict';
// =====================================================================
// COMBAT — damage, status effects, kills, loot, projectiles, zones,
// telegraphed attacks, pickups and transient visuals.
// =====================================================================
const EL_COLOR = { physical: '#ffffff', fire: '#ff8030', ice: '#80e8ff', lightning: '#ffe040', poison: '#80ff40', holy: '#fff0a0', shadow: '#b070ff', void: '#e060ff', arcane: '#a0c0ff', blood: '#ff3050', spirit: '#a0fff0', earth: '#d0b080' };
const CYCLE_ELS = ['fire', 'ice', 'lightning'];
Object.assign(Game.prototype, {
  dealDamage(e, base, o = {}) {
    if (!e || e.dead || e.untargetable) return 0;
    const p = this.player, s = p.stats;
    let d = base;
    if (!o.raw) d *= s.dmgMult;
    // SITUATIONAL bucket: rage, execute, elite hunter, marks and shatter ADD together, then multiply once
    let sit = 0;
    if (s.rage) sit += s.rage * (1 - p.hp / s.maxHp);
    if (s.execute && e.hp < e.maxHp * 0.3) sit += s.execute;
    if ((e.boss || e.elite) && p.flags.eliteBonus) sit += p.flags.eliteBonus;
    if (e.markT > 0) sit += e.markAmp;
    if (p.flags.shatter) { if (e.frozenT > 0) sit += p.flags.shatter; else if (e.slowT > 0) sit += p.flags.shatter * 0.5; }
    if (sit) d *= 1 + sit;
    if (o.far) d *= o.far;
    d *= this.comboHitMult(e, o); // Combo Arts: Lunge, Breaker
    let crit = false;
    if (!o.noCrit) {
      if (o.fromAttack && p.dashCritN > 0) { crit = true; p.dashCritN--; }
      else if (o.fromAttack && this.comboState().lungeT > 0) crit = true;
      else crit = chance(s.crit + (o.critBonus || 0));
      if (crit) d *= s.critDmg;
    }
    // enemy defenses
    if (o.direct && e.def.dodge && !e.boss && chance(e.def.dodge * (e.evo ? 1.3 : 1))) { this.fx.text(e.x, e.y - 30, 'MISS', '#d0d0d0', 11); e.dodgeT = 0.25; e.kx += rand(-160, 160); e.ky += rand(-160, 160); return 0; }
    if (o.proj && e.def.block && !e.boss) {
      const face = Math.atan2(p.y - e.y, p.x - e.x);
      if (Math.abs(angDiff(face, Math.atan2(o.fromY - e.y, o.fromX - e.x))) < 1 && chance(e.def.block)) { d *= 0.25; this.fx.text(e.x, e.y - 30, 'BLOCK', '#a0b0c0', 11); this.fx.spark(e.x, e.y - 15, face, '#ffffff', 3); AudioSys.play('block'); }
    }
    if (e.def.armor) d *= 1 - e.def.armor * (crit ? 0.5 : 1);
    if (e.stance > 0) d *= 0.2;
    if (e.modArmor) d *= e.modArmor;
    if (e.warded) { if (!o.silent && this.inView(e.x, e.y, 20) && Math.random() < 0.2) this.fx.text(e.x, e.y - e.r - 30, 'WARDED', '#80c0ff', 12); return 0; }
    d = Math.max(1, d);
    if (e.barrier > 0) {
      const ab = Math.min(e.barrier, d); e.barrier -= ab; d -= ab;
      if (e.barrier <= 0) { this.fx.ring(e.x, e.y - e.r, e.r * 2.5, '#80b0ff', 0.4, 4); AudioSys.play('block'); }
      if (d <= 0) { if (!o.silent && !o.dot && this.inView(e.x, e.y, 20)) this.fx.text(e.x, e.y - e.r * 1.6 - 10, fmt(ab), '#80b0ff', 11); return ab; }
    }
    this.totalDamage = (this.totalDamage || 0) + Math.min(d, Math.max(0, e.hp)); // effective damage (no overkill)
    if (e.boss && e.fightT !== undefined && e.fightT < 8) e.dealtT = (e.dealtT || 0) + d;
    e.hp -= d; e.hurtT = 0.12;
    // feedback
    if (!o.silent && this.inView(e.x, e.y, 20)) {
      const el = o.el || 'physical';
      const col = crit ? '#ffcf30' : o.color || (el !== 'physical' ? EL_COLOR[el] : '#ffffff');
      this.fx.text(e.x, e.y - e.r * 1.6 - 10, fmt(d) + (crit ? '!' : ''), col, crit ? 18 : o.dot ? 10 : 13, crit);
      if (!o.dot) AudioSys.play(crit ? 'crit' : 'hit');
    }
    if (o.knock && !e.boss && !e.noKnock) { const a = o.kAng !== undefined ? o.kAng : Math.atan2(e.y - p.y, e.x - p.x), k = o.knock * (e.mods && e.mods.includes('enlarged') ? 0.4 : 1); e.kx += Math.cos(a) * k * 3; e.ky += Math.sin(a) * k * 3; }
    // elements & on-hit procs
    let el = o.el;
    if (el === 'cycle') el = CYCLE_ELS[(this._cycle = ((this._cycle || 0) + 1) % 3)];
    if (!o.dot) {
      if (el === 'fire' || chance(s.burnCh)) this.applyBurn(e, s.atk * 0.4 * (o.burnMul || 1) * (1 + (p.flags.burnMul || 0)));
      if (el === 'ice' || chance(s.freezeCh)) { e.slowT = 2; e.slowAmt = 0.5; if (chance(s.freezeCh) || (o.freeze)) e.frozenT = Math.max(e.frozenT || 0, o.freeze || 1); }
      if (el === 'poison' || chance(s.poisonCh)) { e.poison.dps = Math.max(e.poison.dps, s.atk * 0.5); e.poison.t = 4; }
      const cb = p.flags.chainBonus || 0;
      if (el === 'lightning' && !o.chained && chance(0.35 + cb * 0.1)) this.chainLightning(e, d * 0.5, 2 + cb, 160, [e.id]);
      if (p.flags.chainOnHit && !o.chained && chance(p.flags.chainOnHit)) this.chainLightning(e, s.atk * 1.5, 3 + cb, 180, [e.id]);
      if (el === 'holy' && chance(0.08)) this.healPlayer(s.maxHp * 0.01, true);
      if (el === 'blood') this.healPlayer(Math.min(d * 0.02, s.maxHp * 0.02), true);
      if (el === 'shadow') { e.markT = Math.max(e.markT || 0, 2.5); e.markAmp = Math.max(e.markAmp || 0, 0.1); }
      if (o.chain && !o.chained) this.chainLightning(e, d * 0.6, o.chain, 180, [e.id]);
      if (crit && p.flags.critBleed) { e.poison.dps = Math.max(e.poison.dps, d * 0.25); e.poison.t = 3; e.bleed = true; }
      if (p.flags.holyHeal && chance(p.flags.holyHeal)) this.healPlayer(s.maxHp * 0.02);
      if (p.flags.strikeChance && o.fromAttack && chance(p.flags.strikeChance)) this.lightningStrike(e.x, e.y, s.atk * 2.5, 60);
      if (o.fromAttack && p.flags.flow) { p.flow = Math.min(0.3, p.flow + 0.02); p.flowT = 3; p.statsDirty = true; }
      // life steal: at most 4% max HP per hit and 6% per second (build 23), so sweeping a dense crowd can't out-heal everything
      if (s.lifesteal > 0) {
        if (this.time - (p.lsWin || -9) >= 1) { p.lsWin = this.time; p.lsUsed = 0; }
        const h = Math.min(d * s.lifesteal, s.maxHp * 0.04, s.maxHp * LIFESTEAL_CAP_PS - p.lsUsed);
        if (h > 0) { p.lsUsed += h; this.healPlayer(h, true); }
      }
      if (o.drain) this.healPlayer(d * o.drain, true);
      p.ult = Math.min(100, p.ult + 0.05 * s.ultCharge);
      if (crit && o.critExplode) this.explode(e.x, e.y, o.critExplode, d * 0.5, '#a0f0ff', { raw: true, noCrit: true });
      // Class Arts (classArts.js): hits and crits of your own attacks and weapons (never of Arts themselves)
      if (!o.art && !o.dot && !o.chained && (o.fromAttack || o.direct || o.proj)) { if (crit) this.artOn('crit', e); this.artOn('hit', e); }
    }
    if (e.hp <= 0) { this.killEnemy(e, o.src); if (!e.ally && !e.isAlly) this.artOn('kill', e); }
    return d;
  },
  applyBurn(e, dps) { e.burn.dps = Math.max(e.burn.dps, dps); e.burn.t = 3; },
  damageArea(x, y, r, dmg, o = {}) {
    const list = this.enemiesNear(x, y, r, []);
    let n = 0;
    for (const e of list) {
      if (o.exclude && o.exclude.includes(e.id)) continue;
      const kAng = Math.atan2(e.y - y, e.x - x);
      this.dealDamage(e, dmg, Object.assign({}, o, { kAng })); n++;
      if (o.freeze && !e.boss) e.frozenT = Math.max(e.frozenT || 0, o.freeze);
      if (o.stun && !e.boss) e.stunT = Math.max(e.stunT || 0, o.stun);
    }
    return n;
  },
  explode(x, y, r, dmg, color = '#ff8020', o = {}) {
    this.damageArea(x, y, r, dmg, Object.assign({ knock: 40 }, o));
    this.fx.explosion(x, y, r, color, r > 100);
    this.addShake(Math.min(8, r / 20));
    AudioSys.play(r > 90 ? 'explode' : 'smallboom');
  },
  chainLightning(from, dmg, n, range, hitIds) {
    let cur = from;
    for (let i = 0; i < n; i++) {
      const next = this.nearestEnemy(cur.x, cur.y, range, (e) => !hitIds.includes(e.id));
      if (!next) break;
      hitIds.push(next.id);
      this.addArc(cur.x, cur.y - 14, next.x, next.y - 14, '#ffe860');
      this.dealDamage(next, dmg, { el: 'lightning', chained: true, noCrit: true, raw: true });
      cur = next;
    }
    AudioSys.play('thunder');
  },
  lightningStrike(x, y, dmg, r) {
    this.addArc(x + rand(-30, 30), y - 420, x, y, '#fff8a0', 4);
    this.damageArea(x, y, r, dmg, { el: 'lightning', raw: true });
    this.fx.burst(x, y, '#ffe860', 10, 200, 3, 0.35); this.fx.ring(x, y, r, '#fff080', 0.3, 4); this.fx.light(x, y, 200, 0.25);
  },
  addArc(x1, y1, x2, y2, color, w = 2.5) {
    const pts = []; const n = Math.max(3, Math.floor(dist(x1, y1, x2, y2) / 22));
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push(lerp(x1, x2, t) + (i && i < n ? rand(-10, 10) : 0), lerp(y1, y2, t) + (i && i < n ? rand(-10, 10) : 0)); }
    this.arcs.push({ pts, color, t: 0.22, dur: 0.22, w });
  },
  killEnemy(e, src) {
    if (e.dead) return;
    e.dead = true; e.deathT = 0;
    if (!e.noCorpse) { this.corpses.push(e); if (this.corpses.length > 70) this.corpses.shift(); }
    const p = this.player;
    if (!e.summoned || e.def.xp >= 1) { this.kills++; if (!e.objective && (!this.army || e.sq || e.captain)) this.floorKills = (this.floorKills || 0) + (e.champion ? 5 : e.elite ? 3 : 1); /* build 31: on army floors only the army counts; the endless stream is pressure */ this.killsBy[e.type] = (this.killsBy[e.type] || 0) + 1; }
    if (src) this.weaponKills[src] = (this.weaponKills[src] || 0) + 1;
    p.combo++; p.comboT = 2.5; this.maxCombo = Math.max(this.maxCombo, p.combo);
    p.ult = Math.min(100, p.ult + (e.boss ? 40 : e.elite ? 4 : 0.6) * p.stats.ultCharge);
    if (p.stats.onKillHeal) this.healPlayer(p.stats.maxHp * p.stats.onKillHeal, true);
    if (p.flags.warmonger && p.warmonger < p.flags.warmonger) { p.warmonger = Math.min(p.flags.warmonger, p.warmonger + 0.01); p.statsDirty = true; }
    if (p.flags.summonOnKill && !e.boss && chance(p.flags.summonOnKill) && this.allies.length < 30) { const a = this.spawnAlly('allyskel', 10, 1); a.x = e.x; a.y = e.y; this.fx.burst(e.x, e.y, '#80ff90', 8, 100, 3, 0.5); }
    const look = ENEMY_LOOKS[e.def.look || e.type] || {};
    const bloodCol = e.type.startsWith('slime') ? '#60d040' : e.type === 'skeleton' || e.type === 'skelminion' ? '#e8e0cc' : e.type === 'voidm' || e.type === 'stalker' ? '#b060ff' : e.type === 'spirit' || e.type === 'reaper' ? '#80ffe0' : e.type === 'icebeast' ? '#a0e8ff' : '#b01828';
    if (this.inView(e.x, e.y, 40)) { this.fx.blood(e.x, e.y - e.r, bloodCol, e.boss ? 0 : 7); this.fx.burst(e.x, e.y - e.r, bloodCol, 6, 120, 2.5, 0.4, { add: false }); }
    AudioSys.play(e.type.startsWith('slime') ? 'splat' : 'kill');
    // special death behaviours
    if (e.def.split && !e.summoned) { const n = e.evo ? 3 : 2; for (let i = 0; i < n; i++) { const c = this.spawnEnemy(e.def.split, e.x + rand(-12, 12), e.y + rand(-12, 12), { summoned: true, evo: e.evo }); if (c) { c.kx = rand(-200, 200); c.ky = rand(-200, 200); } } }
    if (p.flags.burnSpread && e.burn && e.burn.t > 0 && e.burn.dps > 0 && !e.spreadDone) {
      e.spreadDone = true; let n = p.flags.burnSpread;
      for (const o2 of this.enemies) { if (n <= 0) break; if (o2.dead || o2 === e || dist2(o2.x, o2.y, e.x, e.y) > 150 * 150) continue; this.applyBurn(o2, e.burn.dps); this.addArc(e.x, e.y - 10, o2.x, o2.y - 10, '#ff8030'); n--; }
    }
    if (e.markT > 0 && e.markExplode) this.explode(e.x, e.y, 80, e.markExplode, '#ff3060', { raw: true, noCrit: true });
    if (e.mods && e.mods.includes('toxic')) this.addZone({ x: e.x, y: e.y, r: 70, dur: 4, dmg: e.dmg * 0.4, el: 'poison', owner: 'e', color: '#70e040', kind: 'poison' });
    if (this.diffFlags.volatile && !e.boss && chance(0.3)) this.addTelegraph({ kind: 'circle', x: e.x, y: e.y, r: 55, delay: 0.7, color: '#ff8040', fire: () => { this.fx.explosion(e.x, e.y, 55, '#ff8040'); if (dist2(e.x, e.y, p.x, p.y) < 55 * 55 + 200) this.hurtPlayer(e.dmg * 0.6, 'fire'); } });
    if (e.boss) this.onBossDeath(e);
    else this.dropLoot(e);
  },
  dropLoot(e) {
    const p = this.player, w = this.wave;
    const xpv = e.def.xp * (1 + (w - 1) * 0.07) * (e.elite ? 4 : 1) * (e.mods && e.mods.length ? 1 + e.mods.length * 0.6 : 1);
    if (xpv > 0) this.spawnXp(e.x, e.y, xpv * (this.journey && this.boss && !e.boss ? 0.4 : 1));
    if (chance(0.22 + (e.elite ? 1 : 0))) this.spawnPickup('coin', e.x + rand(-8, 8), e.y + rand(-8, 8), Math.ceil((1 + w * 0.15) * (e.elite ? 6 : 1) * p.stats.goldMult));
    const rd = 1 + Math.min(1, p.stats.rareDrop); // luck helps, but at most doubles drop chances
    if (e.objective) return; // trial targets have their own rewards
    if (chance(0.008 * rd)) this.spawnPickup('potion', e.x, e.y);
    if (chance(0.004 * rd)) this.spawnPickup(pick(['shieldorb', 'dmgboost', 'speedboost', 'magnet']), e.x, e.y);
    if (chance(0.0012 * rd)) this.spawnPickup(pick(['bomb', 'invuln']), e.x, e.y);
    if (chance((e.elite ? 0.3 : e.mods && e.mods.length ? 0.08 : 0.003) * rd)) this.spawnPickup('ultorb', e.x + rand(-10, 10), e.y);
    if (e.elite || (e.mods && e.mods.length)) {
      if (e.elite) this.spawnPickup('shard', e.x + 10, e.y, 1 + (e.mods.length > 1 ? 1 : 0));
      // ONE chest per floor: the Floor Captain drops the Stage Chest (the guardian drops the Boss Chest). No random chests.
      if (chance((e.elite ? 0.07 : 0.012) * rd)) this.spawnPickup('item', e.x - 10, e.y, genItem(w, p.stats.rareDrop, null, null, this.lootArch()));
      if (e.captain) { this.spawnPickup(this.wave % 5 === 0 ? 'legendchest' : 'goldchest', e.x, e.y); this.spawnPickup('shard', e.x, e.y + 12, 1); }
      else if (e.champion) { for (let i = 0; i < 10; i++) this.spawnPickup('coin', e.x + rand(-40, 40), e.y + rand(-40, 40), Math.ceil((4 + this.wave) * p.stats.goldMult)); this.spawnPickup('shard', e.x, e.y + 12, 3); this.spawnPickup('ultorb', e.x - 14, e.y); }
      if (e.bounty) this.spawnPickup('item', e.x - 10, e.y + 10, genItem(w + 2, p.stats.rareDrop + 0.5, chance(0.3) ? 'epic' : 'rare', null, this.lootArch()));
    }
    if (chance(0.0008 * rd)) this.spawnPickup('item', e.x, e.y, genItem(w, p.stats.rareDrop, null, null, this.lootArch()));
  },
  spawnXp(x, y, v) {
    let xpCount = 0, merge = null;
    if (this.pickups.length > 280) {
      for (const k of this.pickups) if (k.type === 'xp' && !k.magnet) { xpCount++; if (!merge && dist2(k.x, k.y, x, y) < 220 * 220) merge = k; }
      if (merge) { merge.val += v; merge.img = this.xpImg(merge.val); return; }
    }
    this.spawnPickup('xp', x, y, v);
  },
  xpImg(v) { const I = PickupArt.imgs; return v >= 60 ? I.xp4 : v >= 15 ? I.xp3 : v >= 4 ? I.xp2 : I.xp1; },
  spawnPickup(type, x, y, val) {
    if (this.pickups.length > 520 && (type === 'xp' || type === 'coin')) {
      // never throw rewards away: fold them into the nearest orb of the same kind, or bank directly
      let best = null, bd = Infinity;
      for (const k of this.pickups) if (k.type === type && !k.dead) { const d = dist2(k.x, k.y, x, y); if (d < bd) { bd = d; best = k; } }
      if (best) { best.val += val; if (type === 'xp') best.img = this.xpImg(best.val); return best; }
      if (type === 'xp') this.addXp(val); else this.coins += val;
      return null;
    }
    const I = PickupArt.imgs;
    const img = type === 'xp' ? this.xpImg(val) : type === 'item' ? I.item[val.rarity] : type === 'coin' ? null : I[type];
    const k = { type, x, y, val, img, vx: rand(-60, 60), vy: rand(-60, 60), magnet: false, t: 0, bob: Math.random() * TAU };
    if (type !== 'xp' && type !== 'coin') { k.vx *= 0.5; k.vy *= 0.5; }
    this.pickups.push(k);
    return k;
  },
  updatePickups(dt) {
    const p = this.player, pr = p.stats.pickup;
    for (const k of this.pickups) {
      k.t += dt;
      const d2 = dist2(k.x, k.y, p.x, p.y - 10);
      const auto = k.type === 'xp' || k.type === 'coin' || k.type === 'shard' || k.type === 'core';
      if (!k.magnet && (auto ? d2 < pr * pr : d2 < 30 * 30)) k.magnet = true;
      // stray XP and coins drift to you after a while so nothing piles up out of reach
      if (!k.magnet && (k.type === 'xp' || k.type === 'coin') && k.t > 14) { k.magnet = true; k.vac = d2 > 600 * 600; }
      if (k.magnet && !p.dead) {
        const d = Math.sqrt(d2) || 1, sp = 300 + k.t * 120 + (k.vac ? 600 : 0);
        k.vx = (p.x - k.x) / d * sp; k.vy = (p.y - 10 - k.y) / d * sp;
        if (d < 18) { this.collect(k); k.dead = true; }
      } else { const dr = Math.exp(-4 * dt); k.vx *= dr; k.vy *= dr; }
      k.x += k.vx * dt; k.y += k.vy * dt;
    }
    if (this.pickups.some((k) => k.dead)) this.pickups = this.pickups.filter((k) => !k.dead);
  },
  collect(k) {
    const p = this.player, s = p.stats;
    switch (k.type) {
      case 'xp': this.addXp(k.val); AudioSys.play('xp', 1 + Math.min(1, p.combo / 80)); break;
      case 'coin': this.coins += k.val; AudioSys.play('coin'); break;
      case 'potion': this.healPlayer(s.maxHp * 0.3); this.notify('Health Potion: +30% HP', '#ff6080', 'pickup:potion'); AudioSys.play('pickup'); break;
      case 'shieldorb': this.addShield(s.maxHp * 0.4); this.notify('Shield Orb: +40% shield', '#60c0ff', 'pickup:shieldorb'); AudioSys.play('pickup'); break;
      case 'dmgboost': this.addBuff('dmgboost', 10, { atkPct: 0.5 }); this.notify('Damage Boost: +50% for 10s', '#ff8040', 'pickup:dmgboost'); AudioSys.play('pickup'); break;
      case 'speedboost': this.addBuff('speedboost', 10, { speedPct: 0.4 }); this.notify('Speed Boost: +40% for 10s', '#40e0a0', 'pickup:speedboost'); AudioSys.play('pickup'); break;
      case 'magnet': for (const o of this.pickups) if (o.type === 'xp' || o.type === 'coin') { o.magnet = true; o.vac = true; } this.notify('Magnet!', '#c060ff', 'pickup:magnet'); AudioSys.play('pickup'); break;
      case 'bomb': {
        this.screenFlash('#ffffff', 0.7); this.addShake(14); AudioSys.play('explode');
        for (const e of this.enemies) if (!e.dead && this.inView(e.x, e.y, 0)) this.dealDamage(e, e.boss ? s.atk * 20 : e.maxHp * 0.9 + s.atk * 10, { raw: true, noCrit: true, el: 'fire' });
        this.notify('BOMB!', '#ffd040', 'pickup:bomb'); break;
      }
      case 'invuln': this.addBuff('invuln', 6, null, { invuln: true }); this.notify('Invincible for 6s!', '#ffe060', 'pickup:invuln'); AudioSys.play('pickup'); break;
      case 'goldchest': this.coins += Math.round((20 + this.wave * 8) * s.goldMult); this.chestQueue.push('chest'); AudioSys.play('chest'); this.notify('Stage Chest opened!', '#ffd040', 'pickup:goldchest'); break;
      case 'legendchest': case 'bosschest': {
        this.coins += Math.round((80 + this.wave * 25) * s.goldMult * (k.type === 'bosschest' ? 3 : 1));
        const it = genItem(this.wave + 5, s.rareDrop + 1, k.type === 'bosschest' ? (chance(0.4) ? 'legendary' : 'epic') : rollRarity(2, 'rare'), null, this.lootArch());
        this.addItem(it); this.chestQueue.push('legend');
        if (k.type === 'bosschest') this.addItem(genItem(this.wave + 5, s.rareDrop + 1, rollRarity(2, 'rare'), null, this.lootArch())); AudioSys.play('chest');
        this.notify(k.type === 'bosschest' ? 'Boss Chest opened!' : 'Legendary Stage Chest opened!', '#ff9a20', 'pickup:' + k.type); break;
      }
      case 'item': this.addItem(k.val); AudioSys.play('pickup'); break;
      case 'ultorb': p.ult = Math.min(100, p.ult + 25); p.abilityCd = 0; this.notify('Ability Crystal: ability ready, +25% ultimate', '#c080ff', 'pickup:ultorb'); AudioSys.play('pickup'); this.fx.ring(p.x, p.y - 15, 70, '#c080ff', 0.4, 4); break;
      case 'shard': this.mats.shard += k.val || 1; this.notify(`+${k.val || 1} Soul Shard`, '#c080ff', 'shard'); AudioSys.play('pickup'); break;
      case 'core': this.mats.core += k.val || 1; this.notify(`+${k.val || 1} Guardian Core${(k.val || 1) > 1 ? 's' : ''}`, '#ff6040', 'core'); AudioSys.play('pickup'); break;
    }
  },
  itemPower(it) { return it ? ITEM_RARITY_ORDER.indexOf(it.rarity) * 12 + it.ilvl + it.up * 3 + (it.unique ? 10 : 0) : -1; },
  itemUsable(it) { return itemFits(it, this.player.cls.arch); },
  itemIsUpgrade(it) { const cur = Save.data.equipment.slots[it.slot]; return this.itemUsable(it) && (!cur || !itemFits(cur, this.player.cls.arch) || this.itemPower(it) > this.itemPower(cur)); },
  // equip gear found during the run without leaving it
  equipFound(itemId) {
    const d = Save.data, inv = d.equipment.inv;
    let it = null, i = this.itemsPending.findIndex((x) => x.id === itemId);
    if (i >= 0) it = this.itemsPending.splice(i, 1)[0];
    else { i = inv.findIndex((x) => x.id === itemId); if (i >= 0) it = inv.splice(i, 1)[0]; }
    if (!it || !this.itemUsable(it)) { if (it) inv.push(it); return false; }
    const old = d.equipment.slots[it.slot];
    d.equipment.slots[it.slot] = it;
    if (old) { if (inv.length < INVENTORY_MAX) inv.push(old); else { d.coins += itemSalvage(old); } }
    this.refreshPermanent();
    Save.save();
    this.notify(`Equipped ${it.name}`, RARITY[it.rarity].color, 'slot:' + it.slot);
    return true;
  },
  // weapon-slot drops are for your own archetype 85% of the time
  // gear always drops for your own class line
  lootArch() { return this.player.cls.arch; },
  addItem(it) {
    this.itemsFound.push(it); this.itemsPending.push(it);
    if (it.rarity === 'legendary' || it.rarity === 'mythic') Save.data.stats.flags.legendary = true;
    if (it.rarity === 'mythic') { this.banner('MYTHIC DROP!', it.name, RARITY.mythic.color, 2.6); AudioSys.play('evolve'); }
    this.notify(`Loot: ${it.name}`, RARITY[it.rarity].color, 'slot:' + it.slot);
    if (this.itemIsUpgrade(it)) this.after(0.6, () => this.notify('Better gear! Equip it now from the pause menu (Loot)', '#60ff90', 'slot:' + it.slot));
  },
  drawPickups(ctx) {
    const v = this._view;
    for (const k of this.pickups) {
      if (k.x < v.x0 - 30 || k.x > v.x1 + 30 || k.y < v.y0 - 30 || k.y > v.y1 + 30) continue;
      const bob = Math.sin(this.time * 4 + k.bob) * 2;
      if (k.type === 'coin') { Art.drawImg(ctx, PickupArt.imgs.coin[Math.floor(this.time * 8 + k.bob * 3) % 4], k.x, k.y + bob); continue; }
      if (k.type !== 'xp') { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(k.x, k.y + 8, 8, 3, 0, 0, TAU); ctx.fill(); }
      const big = k.type === 'goldchest' || k.type === 'legendchest' || k.type === 'bosschest';
      Art.drawImg(ctx, k.img, k.x, k.y + bob - (k.type === 'xp' ? 0 : 6), 0, big ? 1.3 : 1);
    }
  },
  // ---------------- projectiles ----------------
  spawnProj(o) {
    if (this.projectiles.length > (this.quality === 'low' ? 260 : 520)) return null;
    const pr = Object.assign({ r: 6, pierce: 0, life: 1.2, hit: [], rot: Math.atan2(o.vy || 0, o.vx || 1), spinV: 0, size: 1, homing: 0 }, o);
    this.projectiles.push(pr); return pr;
  },
  updateProjectiles(dt) {
    const near = this.tmp;
    for (const pr of this.projectiles) {
      if (pr.dead) continue;
      pr.life -= dt;
      if (pr.kind === 'lob') { // grenades / falling meteors / rocks
        pr.t += dt;
        if (pr.t >= pr.dur) { pr.dead = true; pr.onLand && pr.onLand(pr); }
        continue;
      }
      if (pr.homing) {
        const tgt = this.nearestEnemy(pr.x, pr.y, 320);
        if (tgt) { const want = Math.atan2(tgt.y - 12 - pr.y, tgt.x - pr.x), cur = Math.atan2(pr.vy, pr.vx), sp = Math.hypot(pr.vx, pr.vy); const na = cur + clamp(angDiff(cur, want), -pr.homing * dt, pr.homing * dt); pr.vx = Math.cos(na) * sp; pr.vy = Math.sin(na) * sp; }
      }
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      pr.rot = pr.spinV ? pr.rot + pr.spinV * dt : Math.atan2(pr.vy, pr.vx);
      if (pr.trail && Math.random() < 0.6) this.fx.p(pr.x, pr.y, rand(-20, 20), rand(-20, 20), 0.3, pr.r * 0.6, pr.trail, { drag: 3 });
      if (pr.life <= 0) { pr.dead = true; if (pr.onEnd) pr.onEnd(pr); continue; }
      this.grid.query(pr.x, pr.y - 12, pr.r + 50, near);
      for (const e of near) {
        if (e.dead || e.untargetable || pr.hit.includes(e.id)) continue;
        const rr = pr.r + e.r;
        if (dist2(pr.x, pr.y, e.x, e.y - e.r * 0.8) > rr * rr) continue;
        pr.hit.push(e.id);
        const far = pr.farBonus && dist2(pr.ox, pr.oy, e.x, e.y) > 300 * 300 ? 1 + pr.farBonus : 0;
        this.dealDamage(e, pr.dmg, { el: pr.el, critBonus: pr.critBonus, knock: pr.knock, kAng: Math.atan2(pr.vy, pr.vx), src: pr.src, proj: true, direct: true, fromX: pr.ox, fromY: pr.oy, fromAttack: pr.fromAttack, chain: pr.chain, critExplode: pr.critExplode, burnMul: pr.burnMul, far, raw: pr.raw, art: pr.art, isAbility: pr.isAbility });
        if (pr.splash) { this.damageArea(pr.x, pr.y, pr.splash, pr.dmg * 0.6 * (pr.splashMult || 1), { el: pr.el, exclude: [e.id], src: pr.src, noCrit: true }); this.fx.ring(pr.x, pr.y, pr.splash, pr.color || '#fff', 0.25, 3); this.fx.burst(pr.x, pr.y, pr.color || '#fff', 6, 140, 3, 0.35); }
        if (pr.explode) { this.explode(pr.x, pr.y, pr.explode, pr.dmg, pr.color || '#ff8020', { src: pr.src, el: pr.el }); if (pr.burnZone) this.addZone({ x: pr.x, y: pr.y, r: pr.explode * 0.6, dur: 3, dmg: pr.dmg * 0.25, el: 'fire', owner: 'p', kind: 'fire', color: '#ff6020' }); }
        if (pr.echo) { pr.echo = false; this.explode(pr.x, pr.y, 95 * this.player.stats.area, this.player.stats.atk * 2.6, '#80c0ff', { el: 'arcane', noCrit: true }); }
        if (!pr.splash && !pr.explode) this.fx.spark(pr.x, pr.y, Math.atan2(pr.vy, pr.vx) + Math.PI, pr.color || '#fff', 3);
        if (pr.pierce-- <= 0) { pr.dead = true; break; }
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  },
  spawnEProj(o) {
    if (this.eprojectiles.length > 380) return null;
    const pr = Object.assign({ r: 7, life: 4, el: 'physical' }, o);
    pr.img = pr.img || FxArt.orb(pr.color || '#ff4040', pr.r * 0.8);
    this.eprojectiles.push(pr); return pr;
  },
  updateEnemyProjectiles(dt) {
    const p = this.player;
    for (const pr of this.eprojectiles) {
      pr.life -= dt;
      if (pr.kind === 'lob') { pr.t += dt; if (pr.t >= pr.dur) { pr.dead = true; pr.onLand && pr.onLand(pr); } continue; }
      if (pr.homing && !p.dead) { const want = Math.atan2(p.y - 14 - pr.y, p.x - pr.x), cur = Math.atan2(pr.vy, pr.vx), sp = Math.hypot(pr.vx, pr.vy); const na = cur + clamp(angDiff(cur, want), -pr.homing * dt, pr.homing * dt); pr.vx = Math.cos(na) * sp; pr.vy = Math.sin(na) * sp; }
      if (pr.accel) { pr.vx *= 1 + pr.accel * dt; pr.vy *= 1 + pr.accel * dt; }
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      if (pr.life <= 0 || pr.x < -50 || pr.y < -50 || pr.x > this.W + 50 || pr.y > this.H + 50) { pr.dead = true; if (pr.onEnd) pr.onEnd(pr); continue; }
      const rr = pr.r + p.r;
      if (!p.dead && dist2(pr.x, pr.y, p.x, p.y - 14) < rr * rr) {
        pr.dead = true;
        this.hurtPlayer(pr.dmg, pr.el, pr.src);
        if (pr.slow) { p.slowT = 2; p.slowAmt = 0.4; this.fx.text(p.x, p.y - 50, 'SLOWED', '#80e8ff', 11); }
        if (pr.onEnd) pr.onEnd(pr);
        this.fx.burst(pr.x, pr.y, pr.color || '#ff4040', 6, 100, 2.5, 0.3);
      }
    }
    if (this.eprojectiles.some((x) => x.dead)) this.eprojectiles = this.eprojectiles.filter((x) => !x.dead);
  },
  // lobbed projectile (grenades, meteors, boulders); owner 'p' or 'e'
  lob(owner, x0, y0, x1, y1, dur, height, img, onLand, extra) {
    const pr = Object.assign({ kind: 'lob', x: x0, y: y0, x0, y0, x1, y1, t: 0, dur, height, img, onLand, life: dur + 1 }, extra || {});
    (owner === 'p' ? this.projectiles : this.eprojectiles).push(pr);
    return pr;
  },
  drawProjectiles(ctx) {
    this.drawOrbits(ctx);
    ctx.globalCompositeOperation = 'lighter';
    for (const pr of this.projectiles) if (pr.glowImg && pr.kind !== 'lob' && this.inView(pr.x, pr.y, 40)) Art.drawImg(ctx, pr.glowImg, pr.x, pr.y, 0, pr.size);
    ctx.globalCompositeOperation = 'source-over';
    const drawLob = (pr) => {
      const t = pr.t / pr.dur, x = lerp(pr.x0, pr.x1, t), y = lerp(pr.y0, pr.y1, t) - Math.sin(t * Math.PI) * pr.height;
      if (pr.fall) { // vertical drop (meteors)
        const fy = pr.y1 - (1 - t) * 500, fx = pr.x1 + (1 - t) * 160;
        ctx.globalAlpha = 0.4 * t; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(pr.x1, pr.y1, (pr.r || 30) * t, (pr.r || 30) * 0.4 * t, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
        Art.drawImg(ctx, pr.img, fx, fy, t * 4, pr.size || 1.2);
        if (Math.random() < 0.7) this.fx.p(fx, fy, rand(-20, 20), rand(-20, 20), 0.4, 6, pr.color || '#ff6020', { kind: 'flame' });
        return;
      }
      ctx.globalAlpha = 0.3; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(lerp(pr.x0, pr.x1, t), lerp(pr.y0, pr.y1, t), 7, 3, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      Art.drawImg(ctx, pr.img, x, y, t * 10, pr.size || 1);
    };
    for (const pr of this.projectiles) {
      if (!this.inView(pr.x, pr.y, 60) && pr.kind !== 'lob') continue;
      if (pr.kind === 'lob') { drawLob(pr); continue; }
      if (pr.img) Art.drawImg(ctx, pr.img, pr.x, pr.y, pr.rot, pr.size);
    }
    for (const pr of this.eprojectiles) {
      if (pr.kind === 'lob') { drawLob(pr); continue; }
      if (!this.inView(pr.x, pr.y, 40)) continue;
      ctx.globalCompositeOperation = 'lighter'; Art.drawImg(ctx, pr.img, pr.x, pr.y, pr.spin ? this.time * 8 : 0, pr.size || 1); ctx.globalCompositeOperation = 'source-over';
      if (pr.shape) Art.drawImg(ctx, pr.shape, pr.x, pr.y, Math.atan2(pr.vy, pr.vx), pr.size || 1);
    }
  },
  // ---------------- zones ----------------
  addZone(z) {
    if (this.zones.length > 90) this.zones.shift();
    const zn = Object.assign({ t: 0, tick: 0.5, tickT: 0, owner: 'p', color: EL_COLOR[z.el] || '#ffffff' }, z);
    this.zones.push(zn); return zn;
  },
  updateZones(dt) {
    const p = this.player;
    for (const z of this.zones) {
      z.t += dt; z.tickT -= dt;
      if (z.follow) { z.x = p.x; z.y = p.y; }
      if (z.pull) for (const e of this.enemiesNear(z.x, z.y, z.r, this.tmp)) { if (e.boss) continue; const a = Math.atan2(z.y - e.y, z.x - e.x); e.x += Math.cos(a) * z.pull * dt; e.y += Math.sin(a) * z.pull * dt; }
      if (z.tickT <= 0) {
        z.tickT = z.tick;
        if (z.owner === 'p') {
          if (z.dmg) {
            let el = z.el;
            if (el === 'cycle') el = CYCLE_ELS[Math.floor(z.t * 2) % 3];
            this.damageArea(z.x, z.y, z.r, z.dmg, { el, raw: true, noCrit: !z.crit, drain: z.drain, dot: true, silent: false, isAbility: true, art: z.art });
            if (z.slow) for (const e of this.enemiesNear(z.x, z.y, z.r, this.tmp)) { e.slowT = 1; e.slowAmt = z.slow; }
          }
          if (z.strikes) for (let i = 0; i < z.strikes; i++) { const a = rand(0, TAU), d = rand(0, z.r); this.lightningStrike(z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, z.dmg * 2, 55); }
          if (z.heal) this.healPlayer(p.stats.maxHp * z.heal * z.tick, true);
        } else if (!p.dead && dist2(z.x, z.y, p.x, p.y) < z.r * z.r) {
          if (z.kind === 'fire' && p.flags.burnImmune) continue;
          if (z.dmg) this.hurtPlayer(z.dmg * z.tick * 2, z.el, null, true);
          if (z.slow) { p.slowT = 0.6; p.slowAmt = z.slow; }
        }
      }
    }
    if (this.zones.some((z) => z.t >= z.dur)) this.zones = this.zones.filter((z) => z.t < z.dur);
  },
  // ---------------- telegraphs (warnings for enemy attacks) ----------------
  addTelegraph(tg) { const t = Object.assign({ t: 0, color: '#ff3030' }, tg); this.telegraphs.push(t); return t; },
  updateTelegraphs(dt) {
    for (const tg of this.telegraphs) {
      tg.t += dt;
      if (tg.follow) { tg.x = tg.follow.x; tg.y = tg.follow.y; }
      if (tg.t >= tg.delay) { tg.done = true; try { tg.fire && tg.fire(tg); } catch (e) { console.error(e); } }
    }
    if (this.telegraphs.some((t) => t.done)) this.telegraphs = this.telegraphs.filter((t) => !t.done);
  },
  playerInTelegraph(tg) {
    const p = this.player;
    if (tg.kind === 'circle') return dist2(p.x, p.y, tg.x, tg.y) < (tg.r + p.r) * (tg.r + p.r);
    if (tg.kind === 'ring') { const d = dist(p.x, p.y, tg.x, tg.y); return d > tg.r - tg.w && d < tg.r + 10; }
    if (tg.kind === 'cone') { const d = dist(p.x, p.y, tg.x, tg.y); return d < tg.r + p.r && Math.abs(angDiff(tg.ang, Math.atan2(p.y - tg.y, p.x - tg.x))) < tg.arc / 2; }
    if (tg.kind === 'line') {
      const dx = Math.cos(tg.ang), dy = Math.sin(tg.ang), px = p.x - tg.x, py = p.y - tg.y, along = px * dx + py * dy, perp = Math.abs(-px * dy + py * dx);
      return along > 0 && along < tg.len && perp < tg.w / 2 + p.r;
    }
    return false;
  },
  drawZonesAndTelegraphs(ctx) {
    for (const z of this.zones) {
      if (!this.inView(z.x, z.y, z.r)) continue;
      const k = Math.min(1, z.t / 0.2) * Math.min(1, (z.dur - z.t) / 0.4);
      ctx.globalCompositeOperation = z.kind === 'web' || z.kind === 'poison' ? 'source-over' : 'lighter';
      if (z.kind === 'web') {
        ctx.globalAlpha = 0.7 * k; Art.drawImg(ctx, FxArt.shape('web'), z.x, z.y, 0, z.r / 11);
      } else {
        const img = FxArt.glow(z.color, 64);
        ctx.globalAlpha = (z.owner === 'e' ? 0.75 : 0.45) * k;
        ctx.save(); ctx.translate(z.x, z.y); ctx.scale(1, 0.62); ctx.drawImage(img, -z.r * 1.15, -z.r * 1.15, z.r * 2.3, z.r * 2.3); ctx.restore();
        ctx.globalAlpha = 0.55 * k; ctx.strokeStyle = z.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.62, 0, 0, TAU); ctx.stroke();
        if ((z.kind === 'fire' || z.kind === 'poison') && Math.random() < 0.35) this.fx.p(z.x + rand(-z.r, z.r) * 0.7, z.y + rand(-z.r, z.r) * 0.45, 0, rand(-50, -20), 0.6, rand(3, 6), z.color, { kind: z.kind === 'fire' ? 'flame' : 'dot', drag: 1 });
        if (z.pull && Math.random() < 0.5) { const a = rand(0, TAU); this.fx.p(z.x + Math.cos(a) * z.r, z.y + Math.sin(a) * z.r * 0.62, -Math.cos(a) * z.r * 1.5, -Math.sin(a) * z.r, 0.6, 2.5, z.color, { drag: 0 }); }
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    for (const tg of this.telegraphs) {
      const k = clamp(tg.t / tg.delay, 0, 1), pulse = 0.25 + 0.15 * Math.sin(this.time * 20);
      ctx.fillStyle = rgba(tg.color, 0.12 + k * 0.2); ctx.strokeStyle = rgba(tg.color, 0.8);
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (tg.kind === 'circle') { ctx.ellipse(tg.x, tg.y, tg.r, tg.r * 0.62, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = rgba(tg.color, pulse); ctx.beginPath(); ctx.ellipse(tg.x, tg.y, tg.r * k, tg.r * 0.62 * k, 0, 0, TAU); ctx.fill(); }
      else if (tg.kind === 'ring') { ctx.arc(tg.x, tg.y, tg.r, 0, TAU); ctx.lineWidth = tg.w; ctx.strokeStyle = rgba(tg.color, 0.25 + k * 0.4); ctx.stroke(); }
      else if (tg.kind === 'cone') { ctx.moveTo(tg.x, tg.y); ctx.arc(tg.x, tg.y, tg.r, tg.ang - tg.arc / 2, tg.ang + tg.arc / 2); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = rgba(tg.color, pulse); ctx.beginPath(); ctx.moveTo(tg.x, tg.y); ctx.arc(tg.x, tg.y, tg.r * k, tg.ang - tg.arc / 2, tg.ang + tg.arc / 2); ctx.closePath(); ctx.fill(); }
      else if (tg.kind === 'line') { ctx.save(); ctx.translate(tg.x, tg.y); ctx.rotate(tg.ang); ctx.fillRect(0, -tg.w / 2, tg.len, tg.w); ctx.strokeRect(0, -tg.w / 2, tg.len, tg.w); ctx.fillStyle = rgba(tg.color, pulse); ctx.fillRect(0, -tg.w / 2, tg.len * k, tg.w); ctx.restore(); }
    }
  },
  // ---------------- transient visuals ----------------
  updateVisuals(dt) {
    for (const s of this.slashes) s.t += dt;
    this.slashes = this.slashes.filter((s) => s.t < s.dur);
    for (const b of this.beams) b.t -= dt;
    this.beams = this.beams.filter((b) => b.t > 0);
    for (const a of this.arcs) a.t -= dt;
    this.arcs = this.arcs.filter((a) => a.t > 0);
    for (const c of this.corpses) c.deathT += dt;
    this.corpses = this.corpses.filter((c) => c.deathT < (c.boss ? 3.5 : 0.9));
    if (this.player.statsDirty) { this.player.statsDirty = false; this.recomputeStats(); }
  },
  drawVisuals(ctx) {
    ctx.globalCompositeOperation = 'lighter';
    for (const s of this.slashes) {
      const k = s.t / s.dur, img = FxArt.shape('slash', s.color);
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.ang + (k - 0.5) * s.arc * 0.5); ctx.scale(1, s.flatten || 0.8);
      ctx.globalAlpha = (1 - k) * 0.95;
      const sc = s.r / 32;
      ctx.drawImage(img, -img.lw * sc / 2, -img.lh * sc / 2, img.lw * sc, img.lh * sc);
      ctx.restore();
    }
    for (const b of this.beams) {
      const k = b.t / b.dur;
      ctx.globalAlpha = k; ctx.lineCap = 'round';
      ctx.strokeStyle = b.color; ctx.lineWidth = b.w * 2.2 * k; ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = b.w * 0.7 * k; ctx.stroke();
    }
    for (const a of this.arcs) {
      ctx.globalAlpha = a.t / a.dur; ctx.strokeStyle = a.color; ctx.lineWidth = a.w * 2; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(a.pts[0], a.pts[1]); for (let i = 2; i < a.pts.length; i += 2) ctx.lineTo(a.pts[i], a.pts[i + 1]); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = a.w * 0.6; ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  },
  drawCorpses(ctx) {
    for (const e of this.corpses) {
      if (!this.inView(e.x, e.y, 120)) continue;
      const sheet = e.sheet; if (!sheet) continue;
      const dur = e.boss ? 3.2 : 0.8;
      sheet.draw(ctx, 'death', clamp(e.deathT / dur, 0, 0.999), e.x, e.y, e.scale, e.facing < 0, 1);
    }
  },
});
