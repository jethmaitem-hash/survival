'use strict';
// =====================================================================
// ABILITIES & ALLIES — executes composable ability parts; summons.
// =====================================================================
const ALLY_TYPES = {
  wolf: { look: 'wolf', hp: 1.2, dmg: 0.8, speed: 240, r: 12, melee: true },
  spiritwolf: { look: 'spiritwolf', hp: 1.6, dmg: 1.2, speed: 260, r: 12, melee: true, glow: '#60d0ff' },
  allyskel: { look: 'allyskel', hp: 1.0, dmg: 0.7, speed: 170, r: 12, melee: true },
  guardian: { look: 'guardian', hp: 999, dmg: 0.7, speed: 0, r: 8, orbit: true, ranged: { cd: 1.0, color: '#ffe080' }, glow: '#ffe080' },
  shadowclone: { look: 'stalker', hp: 1.0, dmg: 0.9, speed: 250, r: 12, melee: true, alpha: 0.65, tint: true },
  allywhelp: { look: 'whelp', hp: 2, dmg: 1.0, speed: 230, r: 14, ranged: { cd: 1.2, color: '#ff6020', fire: true }, flying: true },
};
Object.assign(Game.prototype, {
  // drag-to-aim guide while a touch skill button is held and dragged
  drawAimGuide(ctx) {
    const A = Input.st.aimDrag, p = this.player; if (!A || !A.active || !p) return;
    const Ab = ABILITIES[this.abilityId(A.code === 'KeyQ')], col = A.cancel ? '#ff5050' : Ab.color;
    const d = 90 + A.frac * 330, tx = p.x + Math.cos(A.ang) * d, ty = p.y + Math.sin(A.ang) * d, area = Ab.parts.find((q) => q.at === 'aim' && q.r);
    ctx.save(); ctx.globalAlpha = 0.85; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 12); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = 0.25; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(tx, ty, area ? area.r * (A.code === 'KeyQ' ? this.player.stats.ultArea : this.player.stats.abilityArea) : 22, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.9; ctx.stroke();
    if (A.cancel) { ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = col; ctx.fillText('CANCEL', p.x, p.y - 60); }
    ctx.restore();
  },
  abilityId(ult) { return Loadout.ability(this.classId, ult ? 'ult' : 'active'); },
  castAbility(ult, echo) {
    const p = this.player, s = p.stats;
    if (p.dead) return;
    const id = this.abilityId(ult), Ab = ABILITIES[id];
    if (echo) { /* an Awakening echo: free, no cooldown */ } else if (ult) { if (p.ult < 100) { if (!this._ultWarn || this.time - this._ultWarn > 1) { this.fx.text(p.x, p.y - 50, 'ULTIMATE NOT READY', '#aaa', 11); this._ultWarn = this.time; } return; } p.ult = 0; }
    else { if (p.abilityCd > 0) { Input.st.manualAim = null; return; } p.abilityCd = Ab.cd * (1 - s.abilityCdr); }
    const cm = echo ? 1 : this.comboOnCast(ult); // Combo Arts: Blitz / Finisher (combos.js)
    if (!echo) this.after(0.05, () => this.artOn(ult ? 'ult' : 'skill')); // Class Arts
    const ctx = {
      ult, power: s.atk * (ult ? s.ultDmg : s.abilityDmg) * (echo || 1) * cm, area: ult ? s.ultArea * Math.sqrt(s.area) : s.abilityArea * Math.sqrt(s.area),
      aimX: p.x + Math.cos(p.aim) * 260, aimY: p.y + Math.sin(p.aim) * 260, color: Ab.color, endX: p.x, endY: p.y,
    };
    // aim point: on desktop use cursor position (clamped), on touch use nearest enemy cluster
    const man = Input.st.manualAim; Input.st.manualAim = null;
    if (man) { // dragged from the touch button: aim exactly where the player pointed
      const d = 90 + man.frac * 330; p.aim = man.ang; ctx.aimX = p.x + Math.cos(man.ang) * d; ctx.aimY = p.y + Math.sin(man.ang) * d;
    } else if (this.settings.autoAim === false && Input.st.touch) { // aim-by-moving: cast where you face
    } else if (this.settings.autoAim === false) { const w = this.screenToWorld(Input.st.mx, Input.st.my); const d = Math.min(420, dist(p.x, p.y, w.x, w.y)); const a = Math.atan2(w.y - p.y, w.x - p.x); ctx.aimX = p.x + Math.cos(a) * d; ctx.aimY = p.y + Math.sin(a) * d; }
    else {
      // auto target: a locked guardian / elite, or your chosen priority, gets the skill; otherwise the densest pack
      const L = p.lock, mode = this.settings.targetPri || 'smart';
      const t = this.validLock(L, 450) && (mode !== 'smart' || L === this.boss || L.elite) ? L : this.pickTarget('densest', 450);
      if (t) { ctx.aimX = t.x; ctx.aimY = t.y; if (!ult) p.aim = Math.atan2(t.y - p.y, t.x - p.x); }
    }
    for (const part of Ab.parts) {
      if (part.delay) this.after(part.delay, () => this.runPart(part, ctx)); else this.runPart(part, ctx);
    }
    AudioSys.play(Ab.sfx);
    p.atkT = 0.3; p.animT = 0;
    if (!echo) { // Awakenings (js/data/feats.js)
      const F = p.flags || {};
      if (ult && F.ultEcho) this.after(1, () => { if (!p.dead) this.castAbility(true, F.ultEcho); });
      if (!ult && F.skillEcho) this.after(0.6, () => { if (!p.dead) this.castAbility(false, F.skillEcho); });
      if (!ult && F.skillUlt) p.ult = Math.min(100, p.ult + F.skillUlt);
    }
    if (ult && !echo) { this.banner(Ab.name.toUpperCase(), '', Ab.color, 1.4); this.screenFlash(Ab.color, 0.35); this.addShake(8); }
    this.fx.ring(p.x, p.y - 12, 60, Ab.color, 0.4, 5);
  },
  runPart(part, c) {
    const p = this.player, s = p.stats, k = part.k;
    const dmg = (part.dmg || 0) * c.power;
    const opt = { isAbility: true, ult: c.ult, el: part.el, raw: false };
    switch (k) {
      case 'charge': {
        const rep = part.repeat || 1;
        for (let r = 0; r < rep; r++) this.after(r * 0.32, () => {
          let a = p.aim; const dist0 = part.dist * (1 + (c.area - 1) * 0.5);
          const sx = p.x, sy = p.y;
          const ex = clamp(sx + Math.cos(a) * dist0, 50, this.W - 50), ey = clamp(sy + Math.sin(a) * dist0, 50, this.H - 50);
          const hits = part.hits || 1;
          // damage along path
          const len = dist(sx, sy, ex, ey), dx = (ex - sx) / (len || 1), dy = (ey - sy) / (len || 1);
          for (const e of this.enemies) {
            if (e.dead) continue;
            const px = e.x - sx, py = e.y - sy, along = px * dx + py * dy;
            if (along < -20 || along > len + 20) continue;
            if (Math.abs(-px * dy + py * dx) < (part.w || 40) + e.r) for (let h = 0; h < hits; h++) this.after(h * 0.08, () => this.dealDamage(e, dmg, Object.assign({}, opt, { knock: part.knock || 30, kAng: a + (Math.random() < 0.5 ? 1.3 : -1.3) })));
          }
          p.dashVx = dx * len / 0.2; p.dashVy = dy * len / 0.2; p.dashT = 0.2; p.iframes = Math.max(p.iframes, part.invuln ? 0.45 : 0.2);
          c.endX = ex; c.endY = ey;
          this.slashes.push({ x: (sx + ex) / 2, y: (sy + ey) / 2 - 14, ang: a, arc: 0.4, r: len * 0.55, color: c.color, t: 0, dur: 0.3, flatten: 0.35 });
          if (part.trail === 'fire') for (let i = 0; i <= 4; i++) this.addZone({ x: lerp(sx, ex, i / 4), y: lerp(sy, ey, i / 4), r: 55, dur: 3, dmg: dmg * 0.2, el: 'fire', owner: 'p', kind: 'fire', color: '#ff6020' });
          this.fx.burst(sx, sy - 10, c.color, 14, 160, 3, 0.5);
          AudioSys.play('dash');
        });
        break;
      }
      case 'nova': {
        const cx = part.at === 'aim' ? c.aimX : part.at === 'end' ? c.endX : p.x, cy = part.at === 'aim' ? c.aimY : part.at === 'end' ? c.endY : p.y;
        const r = part.r >= 9999 ? 9999 : part.r * c.area;
        if (r >= 9999) { for (const e of this.enemies) if (!e.dead && this.inView(e.x, e.y, 60)) { this.dealDamage(e, dmg, Object.assign({}, opt, { knock: part.knock })); if (part.freeze && !e.boss) e.frozenT = part.freeze; } this.screenFlash(c.color, 0.6); }
        else {
          const n = this.damageArea(cx, cy - 8, r, dmg, Object.assign({}, opt, { knock: part.knock, freeze: part.freeze, stun: part.stun }));
          if (part.drainPer) this.healPlayer(s.maxHp * part.drainPer * n);
          this.fx.ring(cx, cy, r, EL_COLOR[part.el] || c.color, 0.45, 8); this.fx.ring(cx, cy, r * 0.7, '#ffffff', 0.3, 3);
          this.fx.burst(cx, cy - 10, EL_COLOR[part.el] || c.color, Math.min(50, 10 + r / 8), r * 2.2, 3.5, 0.6);
          this.fx.light(cx, cy, r * 1.6, 0.4);
        }
        this.addShake(Math.min(10, (part.r || 100) / 30)); AudioSys.play(part.el === 'ice' ? 'freeze' : 'explode');
        break;
      }
      case 'rain': {
        const n = Math.round(part.n * (c.ult ? 1 : 1)), dur = part.dur || 1, r = part.r * c.area;
        for (let i = 0; i < n; i++) this.after((i / n) * dur, () => {
          const cx = part.at === 'self' ? p.x : c.aimX, cy = part.at === 'self' ? p.y : c.aimY;
          let tx = cx, ty = cy;
          // bias strikes onto enemies
          const near = part.at === 'self' ? this.pickTarget('random', r) : null;
          if (near && Math.random() < 0.6) { tx = near.x; ty = near.y; } else { const a = rand(0, TAU), d = Math.sqrt(Math.random()) * r; tx += Math.cos(a) * d; ty += Math.sin(a) * d; }
          this.rainStrike(part, tx, ty, dmg, opt, c);
        });
        break;
      }
      case 'barrage': {
        const n = part.n, dur = part.dur || 0;
        const img = projImg(part.sprite, part.color, part), glow = GLOW_SPRITES.has(part.sprite) ? FxArt.glow(part.color, 20) : null;
        for (let i = 0; i < n; i++) {
          const fire = () => {
            let a;
            if (part.radial) a = (i / n) * TAU * (dur ? 6 : 1) + this.time * 2;
            else a = p.aim + (n > 1 ? (dur ? rand(-1, 1) * (part.spread || 0) / 2 : (i - (n - 1) / 2) / Math.max(1, n - 1) * (part.spread || 0)) : 0);
            const sp = part.speed || 900;
            this.spawnProj({ x: p.x + Math.cos(a) * 14, y: p.y - 16 + Math.sin(a) * 14, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 7 * (part.size || 1), dmg, pierce: part.pierce || 0, life: 0.9, img, glowImg: glow, size: part.size || 1, el: part.el, homing: part.homing || 0, critBonus: part.critBonus, knock: part.knock, chain: part.chain, spinV: part.sprite === 'shuriken' ? 16 : 0, color: part.color, light: glow ? 60 : 0, ox: p.x, oy: p.y });
            if (!dur || i % 4 === 0) AudioSys.play('bow');
          };
          if (dur) this.after((i / n) * dur, fire); else fire();
        }
        break;
      }
      case 'snipe': {
        const pool = this.enemies.filter((e) => !e.dead && this.inView(e.x, e.y, e.boss ? 80 : 0)).sort((a, b) => (b.boss ? 1 : 0) - (a.boss ? 1 : 0) || b.hp - a.hp);
        const targets = pool.slice(0, part.n);
        // an ultimate never wastes shots: with fewer foes than shots, the rest strike the toughest again
        // (bosses first) at 60%, so Deadeye works against a lone guardian
        const repeat = c.ult && targets.length ? part.n - targets.length : 0;
        const again = targets.filter((e) => e.boss).length ? targets.filter((e) => e.boss) : targets.slice(0, 3);
        for (let i = 0; i < repeat; i++) targets.push(again[i % again.length]);
        targets.forEach((e, i) => this.after(i * part.interval, () => {
          if (e.dead) { const alt = this.boss && !this.boss.dead ? this.boss : null; if (!alt || !c.ult) return; e = alt; }
          if (part.blinkFx) { this.fx.burst(e.x, e.y - 15, c.color, 12, 160, 3, 0.4); this.slashes.push({ x: e.x, y: e.y - 15, ang: rand(0, TAU), arc: 1, r: 40, color: c.color, t: 0, dur: 0.2 }); }
          else this.beams.push({ x1: p.x, y1: p.y - 16, x2: e.x, y2: e.y - e.r, color: c.color, w: 4, t: 0.2, dur: 0.2 });
          this.dealDamage(e, dmg * (i >= part.n - repeat && repeat ? 0.6 : 1), Object.assign({}, opt, { critBonus: 0.5 }));
          AudioSys.play('sniper');
        }));
        break;
      }
      case 'buff': {
        const extra = {};
        if (part.invuln) extra.invuln = true;
        if (part.aura) extra.aura = part.aura;
        if (part.darkness) extra.darkness = true;
        this.addBuff('ab_' + (part.invuln ? 'inv' : '') + Object.keys(part.mods || {}).join('') + (part.aura ? 'aura' : ''), part.dur * (c.ult ? 1 : 1), part.mods, extra);
        this.fx.burst(p.x, p.y - 15, c.color, 16, 140, 3, 0.6);
        break;
      }
      case 'heal': this.healPlayer(s.maxHp * part.amt); this.fx.burst(p.x, p.y - 15, '#60ff80', 20, 160, 3, 0.7); break;
      case 'shield': {
        this.addShield(s.maxHp * part.amt); p.shieldReflect = part.reflect || 0;
        this.after(part.dur, () => { p.shieldReflect = 0; p.shield = Math.min(p.shield, p.stats.maxShield); });
        this.fx.ring(p.x, p.y - 15, 50, '#80c0ff', 0.5, 6);
        break;
      }
      case 'spin': p.spin = { t: part.dur, tick: 0, r: part.r * c.area, dmg, el: part.el, ult: c.ult }; break;
      case 'mark': {
        const cx = part.at === 'end' ? c.endX : p.x, cy = part.at === 'end' ? c.endY : p.y;
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (part.r < 9999 && dist2(cx, cy, e.x, e.y) > part.r * part.r * c.area) continue;
          if (part.r >= 9999 && !this.inView(e.x, e.y, 80)) continue;
          e.markT = part.dur; e.markAmp = part.amp; e.markExplode = part.explode ? part.explode * c.power : 0;
        }
        this.fx.ring(cx, cy, Math.min(part.r, 600), '#ff3060', 0.5, 4);
        break;
      }
      case 'summon': {
        for (let i = 0; i < part.n; i++) {
          const a = this.spawnAlly(part.type, part.dur, part.dmgMul || 1, i, part.hpMul, part.scale);
          a.x = p.x + Math.cos(i / part.n * TAU) * 50; a.y = p.y + Math.sin(i / part.n * TAU) * 50;
          this.fx.burst(a.x, a.y - 10, c.color, 8, 120, 3, 0.5);
        }
        break;
      }
      case 'zone': {
        const cx = part.at === 'aim' ? c.aimX : p.x, cy = part.at === 'aim' ? c.aimY : p.y;
        this.addZone({ x: cx, y: cy, r: part.r * c.area, dur: part.dur, dmg: dmg * 0.5 * s.dmgMult, el: part.el, owner: 'p', follow: part.follow, pull: part.pull, slow: part.slow, heal: part.heal, drain: part.drain, strikes: part.strikes ? 1 : 0, color: part.color || EL_COLOR[part.el] || c.color, kind: part.el === 'fire' ? 'fire' : 'magic' });
        break;
      }
      case 'cone': {
        const fire = () => {
          const a = p.aim, r = part.r * c.area;
          this.damageArea(p.x, p.y - 12, r, 0, {}); // no-op to refresh grid usage
          for (const e of this.enemiesNear(p.x, p.y, r, [])) {
            if (Math.abs(angDiff(a, Math.atan2(e.y - p.y, e.x - p.x))) > part.arc / 2 + 0.1) continue;
            this.dealDamage(e, dmg, Object.assign({}, opt, { knock: part.knock, drain: part.drain, kAng: a }));
          }
          const col = EL_COLOR[part.el] || c.color;
          for (let i = 0; i < (part.dur ? 6 : 26); i++) { const aa = a + rand(-part.arc / 2, part.arc / 2), sp = r * rand(1.2, 2.4); this.fx.p(p.x + Math.cos(aa) * 20, p.y - 14 + Math.sin(aa) * 20, Math.cos(aa) * sp, Math.sin(aa) * sp, 0.45, rand(6, 12), Math.random() < 0.5 ? col : '#ffffff', { kind: 'flame', drag: 1.5, shrink: false }); }
        };
        if (part.dur) { const ticks = Math.round(part.dur / 0.15); for (let i = 0; i < ticks; i++) this.after(i * 0.15, fire); }
        else { fire(); this.addShake(6); }
        break;
      }
      case 'chain': {
        const first = this.nearestEnemy(p.x, p.y, 420);
        if (first) { this.addArc(p.x, p.y - 20, first.x, first.y - 14, '#ffe860', 3); this.dealDamage(first, dmg, Object.assign({}, opt, { el: 'lightning', chained: true })); this.chainLightningAbility(first, dmg, part.n - 1, part.range); }
        break;
      }
      case 'blink': {
        const a = Math.atan2(c.aimY - p.y, c.aimX - p.x), d = Math.min(part.dist, dist(p.x, p.y, c.aimX, c.aimY));
        this.fx.burst(p.x, p.y - 15, c.color, 16, 140, 3, 0.5);
        p.x = clamp(p.x + Math.cos(a) * d, 50, this.W - 50); p.y = clamp(p.y + Math.sin(a) * d, 50, this.H - 50);
        this.collideWorld(p); p.iframes = Math.max(p.iframes, 0.4);
        c.endX = p.x; c.endY = p.y;
        this.fx.burst(p.x, p.y - 15, c.color, 16, 140, 3, 0.5);
        break;
      }
    }
  },
  chainLightningAbility(from, dmg, n, range) {
    const ids = [from.id]; let cur = from;
    for (let i = 0; i < n; i++) {
      const nx = this.nearestEnemy(cur.x, cur.y, range, (e) => !ids.includes(e.id)); if (!nx) break;
      ids.push(nx.id); const c0 = cur;
      this.after(i * 0.05, () => { this.addArc(c0.x, c0.y - 14, nx.x, nx.y - 14, '#ffe860', 3); this.dealDamage(nx, dmg, { el: 'lightning', chained: true, isAbility: true }); });
      cur = nx;
    }
  },
  rainStrike(part, tx, ty, dmg, opt, c) {
    const splash = (part.splash || 34) * Math.sqrt(c.area);
    if (part.proj === 'lightning') { this.lightningStrike(tx, ty, dmg, splash); return; }
    if (part.proj === 'light') {
      this.beams.push({ x1: tx, y1: ty - 380, x2: tx, y2: ty, color: '#fff0a0', w: 10, t: 0.3, dur: 0.3 });
      this.damageArea(tx, ty, splash, dmg, opt); this.fx.ring(tx, ty, splash, '#fff0a0', 0.35, 5); this.fx.burst(tx, ty, '#fff8c0', 8, 160, 3, 0.4); this.fx.light(tx, ty, 140, 0.3);
      return;
    }
    const sprite = part.proj === 'meteor' ? 'meteor' : part.proj === 'star' ? 'star' : 'arrow';
    const col = part.proj === 'arrow' ? '#d0d6e0' : part.proj === 'star' ? '#c0e0ff' : '#ff6020';
    const dur = part.proj === 'arrow' ? 0.35 : 0.6;
    this.lob('p', tx, ty, tx, ty, dur, 0, projImg(sprite, col), () => {
      if (part.proj === 'arrow') { this.damageArea(tx, ty, splash, dmg, opt); this.fx.burst(tx, ty, '#e8dcc0', 4, 80, 2, 0.25, { add: false }); }
      else this.explode(tx, ty, splash, dmg, part.proj === 'star' ? '#a0c8ff' : '#ff6020', Object.assign({}, opt, { raw: false }));
    }, { fall: true, r: splash * 0.5, size: part.proj === 'arrow' ? 1 : 1.3, color: col });
  },
  // ---------------- allies ----------------
  spawnAlly(type, life, dmgMul = 1, idx = 0, hpMul = 1, scale = 1) {
    const T = ALLY_TYPES[type], p = this.player, s = p.stats;
    const a = {
      isAlly: true, type, T, x: p.x + rand(-40, 40), y: p.y + rand(-40, 40), r: T.r * scale, hp: 100 * T.hp * hpMul * (s.maxHp / 100) * 0.6, maxHp: 100 * T.hp * hpMul * (s.maxHp / 100) * 0.6,
      life, dmgMul, atkCd: rand(0, 1), anim: 'idle', animT: rand(0, 1), facing: 1, idx, scale, orbitA: idx * 2.1, sheet: enemySheet(T.look, false), atkT: 0,
    };
    if (this.allies.length > 40) { const old = this.allies.findIndex((x) => x.life !== Infinity); if (old >= 0) this.allies.splice(old, 1); }
    this.allies.push(a);
    return a;
  },
  updateAllies(dt) {
    const p = this.player, s = p.stats;
    for (const a of this.allies) {
      a.animT += dt; a.atkCd -= dt; a.atkT -= dt;
      if (a.life !== Infinity) { a.life -= dt; if (a.life <= 0) { a.dead = true; this.fx.burst(a.x, a.y - 10, '#a0a0c0', 8, 80, 2.5, 0.4, { add: false }); continue; } }
      const T = a.T, dmg = s.atk * T.dmg * a.dmgMul * s.summonDmg;
      if (T.orbit) {
        a.orbitA += dt * 1.8; const R = 46 + (a.idx % 3) * 8;
        a.x = p.x + Math.cos(a.orbitA) * R; a.y = p.y - 6 + Math.sin(a.orbitA) * R * 0.7; a.anim = 'idle';
      }
      const tgt = this.nearestEnemy(a.x, a.y, T.ranged ? 380 : 420);
      if (T.ranged) {
        if (tgt && a.atkCd <= 0) {
          a.atkCd = T.ranged.cd; a.atkT = 0.25;
          const ang = Math.atan2(tgt.y - tgt.r - (a.y - 20), tgt.x - a.x);
          this.spawnProj({ x: a.x, y: a.y - 20, vx: Math.cos(ang) * 560, vy: Math.sin(ang) * 560, r: 6, dmg, pierce: 0, life: 0.8, img: FxArt.orb(T.ranged.color, 5), glowImg: FxArt.glow(T.ranged.color, 14), homing: 3, el: T.ranged.fire ? 'fire' : 'holy', ox: a.x, oy: a.y, color: T.ranged.color, raw: true });
        }
        if (!T.orbit) { // flying ranged ally follows player loosely
          const fx = p.x + Math.cos(a.idx * 1.3 + this.time * 0.6) * 90, fy = p.y + Math.sin(a.idx * 1.3 + this.time * 0.6) * 70;
          a.x += (fx - a.x) * Math.min(1, dt * 2.5); a.y += (fy - a.y) * Math.min(1, dt * 2.5); a.anim = 'walk';
        }
        if (tgt) a.facing = tgt.x < a.x ? -1 : 1;
        continue;
      }
      // melee allies
      let tx, ty;
      if (tgt && dist2(tgt.x, tgt.y, p.x, p.y) < 520 * 520) { tx = tgt.x; ty = tgt.y; } else { tx = p.x + Math.cos(a.idx * 1.7) * 60; ty = p.y + Math.sin(a.idx * 1.7) * 60; }
      const d = dist(a.x, a.y, tx, ty);
      if (tgt && d < a.r + tgt.r + 8) {
        a.anim = 'attack';
        if (a.atkCd <= 0) { a.atkCd = 0.7; a.atkT = 0.3; a.animT = 0; this.dealDamage(tgt, dmg, { raw: true, knock: 15, noCrit: false }); if (a.type === 'spiritwolf') this.fx.burst(tgt.x, tgt.y - 10, '#80e0ff', 4, 80, 2, 0.3); }
      } else if (d > 6) {
        const sp = T.speed * (d > 300 ? 1.6 : 1);
        a.x += (tx - a.x) / d * sp * dt; a.y += (ty - a.y) / d * sp * dt; a.anim = 'walk';
        a.facing = tx < a.x ? -1 : 1;
      } else a.anim = 'idle';
      if (dist2(a.x, a.y, p.x, p.y) > 900 * 900) { a.x = p.x + rand(-40, 40); a.y = p.y + rand(-40, 40); }
      this.collideWorld(a);
    }
    if (this.allies.some((a) => a.dead)) this.allies = this.allies.filter((a) => !a.dead);
  },
  drawAlly(ctx, a) {
    const T = a.T;
    if (T.glow) { ctx.globalCompositeOperation = 'lighter'; Art.drawImg(ctx, FxArt.glow(T.glow, 20), a.x, a.y - 14, 0, 1, 0.5); ctx.globalCompositeOperation = 'source-over'; }
    const t = a.anim === 'attack' ? clamp(1 - a.atkT / 0.3, 0, 0.99) : a.animT * (a.anim === 'walk' ? 1.8 : 1.2);
    let alpha = T.alpha || 1;
    if (a.life !== Infinity && a.life < 1.5) alpha *= 0.4 + 0.6 * Math.abs(Math.sin(this.time * 12));
    if (T.tint) { ctx.save(); ctx.filter = 'hue-rotate(200deg)'; }
    a.sheet.draw(ctx, a.anim, t, a.x, a.y, a.scale, a.facing < 0, alpha);
    if (T.tint) ctx.restore();
  },
});
