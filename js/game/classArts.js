'use strict';
// =====================================================================
// CLASS ARTS runtime (build 32): fires the signature Arts the hero owns (data/classArts.js).
// Owned Arts keep working after an ascension; only the current class's Arts are OFFERED.
// Art damage carries o.art so it never triggers other Arts (no loops).
// =====================================================================
Object.assign(Game.prototype, {
  ownedArts() {
    const p = this.player, U = p.upgrades; if (!U) return [];
    if (p._artsV === p._upV && p._arts) return p._arts;
    p._arts = CLASS_ARTS.filter((c) => U[c.id] > 0); p._artsV = p._upV; return p._arts;
  },
  // a trigger happened; target = the enemy involved (kill / crit / hit)
  artOn(on, target) {
    const arts = this.ownedArts(); if (!arts.length || this.player.dead) return;
    const p = this.player, S = p.artS || (p.artS = {});
    for (const c of arts) {
      if (c.on !== on && !(on === 'attack' && c.on === 'nth')) continue;
      const st = S[c.id] || (S[c.id] = { cd: 0, n: 0 });
      if (c.on === 'nth') { st.n++; if (st.n < c.arg) continue; st.n = 0; }
      if (st.cd > this.time) continue;
      if ((c.on === 'kill' || c.on === 'hit' || c.on === 'crit') && c.arg < 1 && !chance(c.arg)) continue;
      const cdTrig = ['dash', 'skill', 'ult', 'hurt', 'lowhp'].includes(c.on);
      st.cd = this.time + (cdTrig ? c.arg : c.icd || 0);
      this.artFire(c, p.upgrades[c.id] || 1, target);
    }
  },
  updateArts(dt) {
    const arts = this.ownedArts(); if (!arts.length) return;
    const p = this.player, S = p.artS || (p.artS = {});
    if (p.hp < p.stats.maxHp * 0.35) this.artOn('lowhp');
    for (const c of arts) if (c.on === 'timer') {
      const st = S[c.id] || (S[c.id] = { cd: this.time + c.arg, n: 0 });
      if (this.time >= st.cd && this.enemies.length) { st.cd = this.time + c.arg; this.artFire(c, p.upgrades[c.id] || 1, null); }
    }
  },
  artFire(c, rank, target) {
    const p = this.player, s = p.stats, m = rank >= 2 ? ART_RANK2 : 1, col = EL_COLOR[c.el] || '#ffffff';
    const dmg = s.atk * c.pow * m, o = { el: c.el, art: true, isAbility: true };
    const near = (r) => this.enemiesNear(p.x, p.y, r, []).filter((e) => !e.dead);
    const tgt = target && !target.dead ? target : this.nearestEnemy(p.x, p.y, 520);
    const at = (target && (c.on === 'kill' || c.on === 'crit' || c.on === 'hit')) ? target : p;
    switch (c.fx) {
      case 'nova':
        this.damageArea(at.x, at.y, c.r, dmg, Object.assign({}, o, { freeze: c.freeze, stun: c.stun, knock: c.knock || 60 }));
        this.fx.ring(at.x, at.y, c.r, col, 0.4, 5); this.fx.burst(at.x, at.y - 10, col, 12, 180, 3, 0.4);
        if (c.r > 150) this.addShake(4);
        break;
      case 'bolt': {
        const list = target && !target.dead ? [target] : near(420);
        for (let i = 0; i < (c.n || 1); i++) {
          const e = i === 0 && list.includes(tgt) ? tgt : pick(list.length ? list : [tgt].filter(Boolean)); if (!e) break;
          this.addArc(e.x + rand(-30, 30), e.y - 420, e.x, e.y, col, 4);
          this.damageArea(e.x, e.y, c.r, dmg, o); this.fx.ring(e.x, e.y, c.r, col, 0.3, 4); this.fx.light(e.x, e.y, 160, 0.2);
        }
        AudioSys.play('thunder'); break;
      }
      case 'chain': {
        let cur = tgt; if (!cur) break; const hit = [];
        if (c.on !== 'kill') { hit.push(cur.id); this.dealDamage(cur, dmg, Object.assign({}, o, { noCrit: true })); }
        for (let i = 0; i < c.n; i++) {
          const nx = this.nearestEnemy(cur.x, cur.y, 260, (e) => !hit.includes(e.id) && e !== target); if (!nx) break;
          hit.push(nx.id); this.addArc(cur.x, cur.y - 14, nx.x, nx.y - 14, col);
          this.dealDamage(nx, dmg, Object.assign({}, o, { noCrit: true })); cur = nx;
        }
        break;
      }
      case 'meteor': {
        const e = tgt; if (!e) break; const x = e.x, y = e.y;
        this.fx.ring(x, y, c.r, col, 0.45, 3);
        this.after(0.45, () => { this.explode(x, y, c.r, dmg, col, o); });
        break;
      }
      case 'blades': {
        const img = FxArt.orb(col, 5), glow = FxArt.glow(col, 14), a0 = rand(0, TAU);
        for (let i = 0; i < c.n; i++) {
          const a = a0 + i * TAU / c.n, sp = 520;
          this.spawnProj({ x: p.x + Math.cos(a) * 14, y: p.y - 16 + Math.sin(a) * 14, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 7, dmg, pierce: 1, life: 0.8, img, glowImg: glow, el: c.el, homing: c.homing || 0, art: true, isAbility: true, color: col });
        }
        break;
      }
      case 'heal': this.healPlayer(s.maxHp * c.pow * m); this.fx.burst(p.x, p.y - 20, col, 10, 120, 3, 0.5); break;
      case 'shield': p.shield = Math.min(s.maxHp * 1.5, p.shield + s.maxHp * c.pow * m); this.fx.ring(p.x, p.y - 15, 50, col, 0.4, 4); break;
      case 'summon':
        for (let i = 0; i < c.n; i++) { const a = this.spawnAlly(c.ally, c.life, m, i); if (a) a.art = true; }
        this.fx.burst(p.x, p.y - 10, col, 14, 160, 3, 0.5); break;
      case 'buff': {
        const mods = {}; for (const k in c.mods) mods[k] = c.mods[k] * m;
        const b = p.buffs.find((x) => x.id === c.id); if (b) { b.t = Math.max(b.t, c.dur); b.mods = mods; this.recomputeStats(); } else this.addBuff(c.id, c.dur, mods, { art: true });
        this.fx.ring(p.x, p.y - 15, 60, col, 0.35, 3); break;
      }
      case 'mark': {
        const list = c.r ? this.enemiesNear(c.on === 'dash' ? p.x : (tgt || p).x, c.on === 'dash' ? p.y : (tgt || p).y, c.r, []) : tgt ? [tgt] : [];
        for (const e of list) { if (e.dead) continue; e.markT = Math.max(e.markT || 0, 4); e.markAmp = Math.max(e.markAmp || 0, c.pow * m); this.fx.text(e.x, e.y - 30, 'MARKED', col, 10); }
        break;
      }
      case 'vortex': {
        const e = c.on === 'crit' && target ? target : c.on === 'dash' ? p : (tgt || p);
        this.addZone({ x: e.x, y: e.y, r: c.r, dur: c.dur, dmg: dmg * 0.5 * s.dmgMult, el: c.el, owner: 'p', pull: 110, art: true, color: col, kind: c.el === 'void' || c.el === 'shadow' ? 'void' : 'storm' });
        break;
      }
      case 'burn': {
        const list = c.r ? this.enemiesNear(at.x, at.y, c.r, []) : tgt ? [tgt] : [];
        for (const e of list) { if (e.dead) continue; if (c.el === 'poison') { e.poison.dps = Math.max(e.poison.dps, dmg); e.poison.t = 4; } else this.applyBurn(e, dmg); }
        if (c.r) this.fx.ring(at.x, at.y, c.r, col, 0.35, 3);
        break;
      }
      case 'drain': {
        const list = this.enemiesNear(p.x, p.y, 320, []).filter((e) => !e.dead && e !== (c.on === 'kill' ? target : null)).sort((a, b) => dist2(a.x, a.y, p.x, p.y) - dist2(b.x, b.y, p.x, p.y)).slice(0, c.n);
        let got = 0;
        for (const e of list) { got += this.dealDamage(e, dmg, Object.assign({}, o, { noCrit: true })) || 0; this.addArc(e.x, e.y - 14, p.x, p.y - 16, col, 2); }
        if (got) this.healPlayer(Math.min(got * c.leech, s.maxHp * 0.1), true);
        break;
      }
      case 'rain': {
        const pool = near(420);
        for (let i = 0; i < c.n; i++) this.after(0.1 + i * 0.12, () => {
          const e = pick(pool.filter((q) => !q.dead)) || null, x = e ? e.x : p.x + rand(-200, 200), y = e ? e.y : p.y + rand(-200, 200);
          this.explode(x + rand(-20, 20), y + rand(-20, 20), 60, dmg, col, o);
        });
        break;
      }
    }
  },
});
