'use strict';
// =====================================================================
// PLAYER — movement, dash, aiming, attacks, abilities, stats, damage.
// =====================================================================
Object.assign(Game.prototype, {
  initPlayer() {
    const C = CLASSES[this.classId];
    const perm = Prog.permanentMods(this.classId);
    const opts = [C.attack]; if (C.parents.length) { const rec0 = Save.data.classes[this.classId], par = (rec0 && rec0.from) || C.parents[0]; if (CLASSES[par]) opts.push(CLASSES[par].attack); }
    const p = this.player = {
      x: this.floorStart ? this.floorStart.x : this.W / 2, y: this.floorStart ? this.floorStart.y : this.H / 2, r: 13, vx: 0, vy: 0, cls: C, perm, flags: { ...perm.flags },
      attack: opts[clamp(this.attackOpt, 0, opts.length - 1)], runMods: {}, upgrades: {}, buffs: [], armory: [],
      level: 1, xp: 0, xpNext: this.xpForLevel(1), aim: 0, facing: 1, moving: false, anim: 'idle', animT: 0,
      atkT: 0, hurtT: 0, iframes: 1.5, dashT: 0, dashCd: 0, abilityCd: 0, ult: 35, atkCd: 0.3, attackCount: 0, castCount: 0,
      dashCritN: 0, dead: false, deathT: 0, shield: 0, shieldDelay: 0, warmonger: 0, flow: 0, flowT: 0, slowT: 0, slowAmt: 0,
      dots: { burn: { dps: 0, t: 0 }, poison: { dps: 0, t: 0 } }, trail: [], spinT: 0, spin: null, auraBuff: null, revives: perm.flags.revive || 0, reviveCap: perm.flags.revive || 0, combo: 0, comboT: 0,
    };
    p.specialty = specialtyOf(this.classId); p.attuned = null;
    this.recomputeStats(true);
    p.hp = p.stats.maxHp;
    if (p.flags.startShield) p.shield = p.stats.maxHp * p.flags.startShield;
    this.spawnCompanions(); // permanent companions
  },
  // re-read permanent bonuses (equipment changed mid-run)
  refreshPermanent() {
    const p = this.player;
    p.perm = Prog.permanentMods(this.classId); this.applyRunFlags();
    p.specialty = specialtyOf(this.classId); if (this.updateAttunement) this.updateAttunement();
    this.grantRevives();
    this.recomputeStats();
  },
  // extra revives from new sources are granted once per run, never re-farmed by swapping
  grantRevives() {
    const p = this.player, n = p.flags.revive || 0;
    if (n > p.reviveCap) { p.revives += n - p.reviveCap; p.reviveCap = n; }
  },
  // past level 35 each level costs 7% more than the curve, so levels soft-cap instead of running away
  // run level curve: about Lv 13 by floor 10 and Lv 32 by floor 30, then slower (each level is a real milestone)
  xpForLevel(l) { return Math.floor((10 + l * 8 + Math.pow(l, 2.4)) * (l > 22 ? Math.pow(1.08, l - 22) : 1)); },
  recomputeStats(first) {
    const p = this.player, mods = { ...p.perm.mods };
    for (const k in p.runMods) mods[k] = (mods[k] || 0) + p.runMods[k];
    for (const b of p.buffs) if (b.mods) for (const k in b.mods) mods[k] = (mods[k] || 0) + b.mods[k];
    if (p.warmonger) mods.atkPct = (mods.atkPct || 0) + p.warmonger;
    if (p.flow) mods.atkSpd = (mods.atkSpd || 0) + p.flow;
    const oldMax = p.stats ? p.stats.maxHp : 0;
    p.stats = Prog.finalStats(this.classId, mods);
    if (!first && oldMax && p.stats.maxHp > oldMax) p.hp += p.stats.maxHp - oldMax;
    p.hp = Math.min(p.hp || p.stats.maxHp, p.stats.maxHp);
    p.shield = Math.min(p.shield, Math.max(p.stats.maxShield, p.shield)); // shields from abilities may exceed
    // spirits upgrade -> guardian allies
    const want = p.stats.spirits, have = this.allies.filter((a) => a.fromUpgrade).length;
    for (let i = have; i < want; i++) { const a = this.spawnAlly('guardian', Infinity, 1, i + 3); a.fromUpgrade = true; }
  },
  addBuff(id, dur, mods, extra) {
    const p = this.player; const ex = p.buffs.find((b) => b.id === id);
    if (ex) { ex.t = Math.max(ex.t, dur); } else p.buffs.push(Object.assign({ id, t: dur, max: dur, mods }, extra || {}));
    this.recomputeStats();
  },
  hasBuff(prop) { return this.player.buffs.some((b) => b[prop]); },
  // ---------------------------------------------------------------
  updatePlayer(dt) {
    const p = this.player, s = p.stats;
    p.animT += dt;
    if (p.dead) { p.deathT += dt; p.anim = 'death'; return; }
    // timers
    p.atkCd -= dt; p.atkT -= dt; p.hurtT -= dt; p.iframes -= dt; p.dashCd -= dt; p.abilityCd -= dt; p.shieldDelay -= dt; p.slowT -= dt; p.comboT -= dt; p.rootT = (p.rootT || 0) - dt; p.bindImmune = (p.bindImmune || 0) - dt; p.pullT = (p.pullT || 0) - dt;
    if (p.comboT <= 0) p.combo = 0;
    if (p.flowT > 0) { p.flowT -= dt; if (p.flowT <= 0 && p.flow) { p.flow = 0; this.recomputeStats(); } }
    let buffChanged = false;
    for (let i = p.buffs.length - 1; i >= 0; i--) { const b = p.buffs[i]; b.t -= dt; if (b.t <= 0) { p.buffs.splice(i, 1); buffChanged = true; } }
    if (buffChanged) this.recomputeStats();
    this.darkness = this.hasBuff('darkness') ? 0.35 : Math.max(0, this.darkness - dt);
    // regeneration & shield recharge
    if (s.regen > 0) this.healPlayer(s.regen * dt, true);
    if (p.shieldDelay <= 0 && p.shield < s.maxShield) p.shield = Math.min(s.maxShield, p.shield + s.maxShield * 0.12 * dt);
    // damage over time on player
    for (const k of ['burn', 'poison']) { const d = p.dots[k]; if (d.t > 0) { d.t -= dt; this.hurtPlayer(d.dps * dt, k === 'burn' ? 'fire' : 'poison', null, true); } }
    // ultimate charge (passive gain)
    p.ult = Math.min(100, p.ult + dt * 0.9 * s.ultCharge);
    // ---- movement ----
    const mv = Input.moveVec();
    p.moving = mv.x !== 0 || mv.y !== 0;
    const slow = this.hasBuff('invuln') || p.flags.slowImmune ? 1 : (p.slowT > 0 ? 1 - p.slowAmt : 1);
    if (p.pullT > 0) { p.vx = p.pullVx; p.vy = p.pullVy; } // dragged by a Chain Hooker
    else if (p.rootT > 0 && p.dashT <= 0) { p.vx = 0; p.vy = 0; } // bound by a net
    else if (p.dashT > 0) {
      p.dashT -= dt;
      p.vx = p.dashVx; p.vy = p.dashVy;
      if (Math.random() < 0.8) p.trail.push({ x: p.x, y: p.y, t: 0.25, anim: 'run', at: p.animT, flip: p.facing < 0 });
    } else {
      const tvx = mv.x * s.speed * slow, tvy = mv.y * s.speed * slow, k = 1 - Math.exp(-dt * 16);
      p.vx += (tvx - p.vx) * k; p.vy += (tvy - p.vy) * k;
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    this.collideWorld(p);
    for (let i = p.trail.length - 1; i >= 0; i--) { p.trail[i].t -= dt; if (p.trail[i].t <= 0) p.trail.splice(i, 1); }
    // ---- aiming ----
    const autoAim = this.settings.autoAim !== false;
    p.autoAimOn = autoAim;
    if (autoAim) {
      const tgt = this.updateLock(520 * s.range);
      if (tgt) { const q = this.aimPoint(tgt); p.aim = Math.atan2(q.y - p.y, q.x - p.x); }
      else if (p.moving) p.aim = Math.atan2(mv.y, mv.x);
      p.hasTarget = !!tgt;
    } else if (Input.st.touch) { // auto target off on a phone: you aim by moving
      p.lock = null;
      if (p.moving) p.aim = Math.atan2(mv.y, mv.x);
      p.hasTarget = true;
    } else {
      p.lock = null;
      const w = this.screenToWorld(Input.st.mx, Input.st.my);
      p.aim = Math.atan2(w.y - (p.y - 16), w.x - p.x);
      p.hasTarget = true;
    }
    p.facing = Math.cos(p.aim) >= 0 ? 1 : -1;
    // ---- attack ----
    const wantAttack = Input.st.lmb || Input.st.touchAttack || (this.settings.autoFire && (p.hasTarget || !autoAim));
    if (wantAttack && p.atkCd <= 0 && p.dashT <= 0) this.playerAttack();
    // ---- dash / ability / ultimate ----
    if (Input.consume('Space') || Input.consume('ShiftLeft')) this.playerDash(mv);
    if (Input.consume('KeyE') || (Input.st.rmb && p.abilityCd <= 0)) this.castAbility(false);
    if (Input.consume('KeyQ')) this.castAbility(true);
    if (Input.consume('KeyT')) this.cycleTargetMode();
    // ---- spin abilities (whirlwind etc) ----
    if (p.spin) {
      p.spin.t -= dt; p.spin.tick -= dt;
      if (p.spin.tick <= 0) { p.spin.tick = 0.22; this.damageArea(p.x, p.y - 10, p.spin.r, p.spin.dmg, { el: p.spin.el, isAbility: true, ult: p.spin.ult, knock: 30 }); }
      if (p.spin.t <= 0) p.spin = null;
    }
    const aura = p.buffs.find((b) => b.aura);
    if (aura) { aura.tick = (aura.tick || 0) - dt; if (aura.tick <= 0) { aura.tick = 0.3; this.damageArea(p.x, p.y, aura.aura.r, aura.aura.dmg * p.stats.atk, { el: 'fire', isAbility: true, ult: true, raw: true }); } }
    // ---- animation state ----
    if (p.hurtT > 0.12) p.anim = 'hurt';
    else if (p.atkT > 0 || p.spin) p.anim = 'attack';
    else if (p.dashT > 0 || (p.moving && s.speed > 260)) p.anim = 'run';
    else if (p.moving) p.anim = 'walk';
    else p.anim = 'idle';
    // ambient aura particles for higher tiers
    const look = p.cls.look;
    if (look.aura && p.cls.tier >= 3 && Math.random() < dt * (p.cls.tier * 6)) this.fx.p(p.x + rand(-14, 14), p.y - rand(0, 30), rand(-10, 10), rand(-50, -20), 0.9, rand(1.5, 3), look.aura, { drag: 1 });
  },
  playerDash(mv) {
    const p = this.player, s = p.stats;
    if (p.dashCd > 0 || p.dead) return;
    this.breakFree && this.breakFree(); // dashing tears a net
    this.comboOnDash(p.x, p.y); // Combo Arts: Phantom Strike / Aftershock
    this.after(0.18, () => this.artOn('dash')); // Class Arts (where the dash ends)
    let dx = mv.x, dy = mv.y;
    if (!dx && !dy) { dx = Math.cos(p.aim); dy = Math.sin(p.aim); }
    const dur = 0.17, sp = s.dashDist / dur;
    p.dashVx = dx * sp; p.dashVy = dy * sp; p.dashT = dur; p.dashCd = s.dashCd; p.iframes = Math.max(p.iframes, 0.28);
    if (p.flags.dashCrit) p.dashCritN = p.flags.dashCrit;
    if (p.flags.dashRift) this.addZone({ x: p.x, y: p.y, r: 70, dur: 2.5, dmg: 0.6 * s.atk, el: 'void', owner: 'p', color: '#a040ff', kind: 'void' });
    this.fx.burst(p.x, p.y - 8, p.cls.look.aura || '#c0d0ff', 10, 120, 3, 0.4);
    AudioSys.play('dash');
  },
  healPlayer(v, silent) {
    const p = this.player; if (p.dead) return;
    const before = p.hp; p.hp = Math.min(p.stats.maxHp, p.hp + v);
    if (!silent && p.hp - before >= 1) this.fx.text(p.x, p.y - 40, '+' + Math.round(p.hp - before), '#60ff80', 13);
  },
  addShield(v) { const p = this.player; p.shield = Math.max(p.shield, 0) + v; },
  hurtPlayer(dmg, el, src, dot) {
    const p = this.player, s = p.stats;
    if (p.dead || this.over) return;
    if (!dot && (p.iframes > 0 || p.dashT > 0)) return;
    this.lastHitBy = (src && (src.name || (src.def && src.def.name))) || (this.boss && !this.boss.dead ? this.boss.name : this.lastHitBy);
    if (p.rootT > 0 && src && src.sq) { dmg *= 1.5; if (Math.random() < 0.3) this.fx.text(p.x + rand(-20, 20), p.y - 64, 'COMBO!', '#ff8040', 11); } // bound: the army's combo
    if (this.hasBuff('invuln')) return;
    if (!dot && chance(s.dodge)) {
      this.fx.text(p.x, p.y - 40, 'DODGE', '#c0f0ff', 13);
      if (p.flags.dodgeBurst) this.damageArea(p.x, p.y, 110, 2 * s.atk, { el: 'spirit', raw: true });
      p.iframes = 0.2; return;
    }
    if (!dot && p.flags.block && chance(p.flags.block)) { this.fx.text(p.x, p.y - 40, 'BLOCK', '#a0c0ff', 13); AudioSys.play('block'); p.iframes = 0.25; return; }
    let d = dmg * (100 / (100 + s.armor)) * (1 - s.dr);
    if (el && el !== 'physical') d *= 1 - s.resist;
    // Tower's Mercy: an under-powered hero can't be one-shot by soldiers (blows ≤ 20% max HP, burns ≤ 6%/s)
    if (this.mercyCap && !(src && src.boss) && !(this.boss && !this.boss.dead && !src)) d = Math.min(d, s.maxHp * (dot ? 0.06 * (this.frameDt || 1 / 60) : 0.2));
    if (s.lastStand && p.hp < s.maxHp * 0.35) d *= 1 - s.lastStand;
    // reflect
    if (src && !dot) {
      const refl = (s.thorns || 0) + (p.shieldReflect && p.shield > 0 ? p.shieldReflect : 0);
      if (refl > 0 && !src.boss) this.dealDamage(src, dmg * refl + s.atk * 0.5, { noCrit: true, raw: true, color: '#a0c0ff' });
      else if (refl > 0 && src.boss) this.dealDamage(src, dmg * refl * 0.5, { noCrit: true, raw: true, color: '#a0c0ff' });
    }
    if (p.shield > 0) { const a = Math.min(p.shield, d); p.shield -= a; d -= a; if (a > 0 && !dot) this.fx.burst(p.x, p.y - 15, '#60c0ff', 4, 80, 2, 0.3); }
    p.shieldDelay = 4;
    if (d <= 0) { if (!dot) p.iframes = 0.3; return; }
    p.hp -= d;
    if (!dot) this.artOn('hurt', src);
    if (src && !dot && src.mods && src.mods.includes('vampiric') && !src.dead) { const h = Math.min(src.maxHp - src.hp, src.maxHp * 0.12 + d * 2); if (h > 0) { src.hp += h; this.fx.text(src.x, src.y - src.r * 2 - 10, '+' + fmt(h), '#ff4060', 11); } }
    if (!dot) {
      p.hurtT = 0.25; p.iframes = 0.45; this.addShake(4); AudioSys.play('hurt');
      this.fx.text(p.x, p.y - 38, '-' + Math.round(d), '#ff5050', 14);
      this.fx.blood(p.x, p.y - 15, '#c01030', 5);
    }
    if (p.hp <= 0) {
      if (p.revives > 0) {
        p.revives--; p.hp = s.maxHp * 0.45; p.iframes = 2.5;
        this.banner('REVIVED!', 'Death is not the end', '#ffd84a', 2);
        this.damageArea(p.x, p.y, 220, 5 * s.atk, { el: 'holy', raw: true, knock: 200 });
        this.fx.explosion(p.x, p.y, 200, '#ffe080', true); this.screenFlash('#ffffff', 0.6); AudioSys.play('evolve');
        return;
      }
      p.hp = 0; p.dead = true; p.deathT = 0; p.animT = 0; this.slowmo = 1.2;
      this.fx.burst(p.x, p.y - 15, '#ff4040', 30, 200, 4, 0.8);
      this.endRun(false);
    }
  },
  addXp(v) {
    const p = this.player;
    p.xp += v * p.stats.xpMult;
    while (p.xp >= p.xpNext) {
      p.xp -= p.xpNext; p.level++; p.xpNext = this.xpForLevel(p.level);
      this.levelUpQueue++;
      this.healPlayer(p.stats.maxHp * 0.08, true);
      this.fx.ring(p.x, p.y - 15, 90, '#ffe060', 0.6, 6); this.fx.burst(p.x, p.y - 15, '#ffe060', 20, 200, 3, 0.7);
      AudioSys.play('levelup');
    }
  },
  drawPlayer(ctx) {
    const p = this.player, sheet = heroSheet(this.classId);
    const flip = p.facing < 0;
    for (const t of p.trail) sheet.draw(ctx, 'run', t.at * 1.5, t.x, t.y, 1, t.flip, t.t * 1.6 * 0.35);
    let alpha = 1;
    if (p.iframes > 0 && !p.dead && p.dashT <= 0 && Math.floor(this.time * 20) % 2 === 0) alpha = 0.55;
    if (p.buffs.some((b) => b.mods && b.mods.dodge >= 1)) alpha = 0.45;
    const animSpeed = { idle: 1.2, walk: 1.6, run: 2.4, attack: 4, hurt: 6, death: 0.8 }[p.anim] || 1;
    let t = p.anim === 'death' ? p.deathT * animSpeed : p.animT * animSpeed;
    if (p.anim === 'attack') t = clamp(1 - p.atkT / 0.25, 0, 0.99);
    if (p.spin) { ctx.save(); ctx.translate(p.x, p.y - 18); ctx.rotate(this.time * 18); ctx.globalCompositeOperation = 'lighter'; Art.drawImg(ctx, FxArt.shape('slash', p.cls.attack.color || '#fff'), 0, 0, 0, p.spin.r / 32, 0.9); Art.drawImg(ctx, FxArt.shape('slash', p.cls.attack.color || '#fff'), 0, 0, Math.PI, p.spin.r / 32, 0.9); ctx.restore(); }
    sheet.draw(ctx, p.anim, t, p.x, p.y, 1, flip, alpha);
    // shield bubble
    if (p.shield > 1) {
      const k = clamp(p.shield / Math.max(1, p.stats.maxHp * 0.5), 0.25, 1);
      ctx.globalCompositeOperation = 'lighter';
      Art.drawImg(ctx, FxArt.glow('#4aa8ff', 40), p.x, p.y - 20, 0, 1.1, 0.35 * k + 0.08 * Math.sin(this.time * 5));
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = `rgba(120,200,255,${0.4 * k})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x, p.y - 20, 30, 0, TAU); ctx.stroke();
    }
    if (p.rootT > 0) { // a net over the hero
      ctx.strokeStyle = 'rgba(224,192,128,0.9)'; ctx.lineWidth = 1.5; const R = 22, cy = p.y - 16;
      ctx.beginPath(); for (let k = -2; k <= 2; k++) { ctx.moveTo(p.x - R, cy + k * 8 - R * 0.3); ctx.lineTo(p.x + R, cy + k * 8 + R * 0.3); ctx.moveTo(p.x + k * 8 - R * 0.3, cy - R); ctx.lineTo(p.x + k * 8 + R * 0.3, cy + R); } ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x, cy, R, 0, TAU); ctx.stroke();
    }
    if (this.hasBuff('invuln')) { ctx.strokeStyle = `rgba(255,230,120,${0.6 + 0.3 * Math.sin(this.time * 10)})`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(p.x, p.y - 20, 32, 0, TAU); ctx.stroke(); }
    // aim indicator (desktop)
    if (!Input.st.touch && !p.dead) {
      ctx.globalAlpha = 0.35; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y - 16, 34, p.aim - 0.25, p.aim + 0.25); ctx.stroke(); ctx.globalAlpha = 1;
    }
  },
});
