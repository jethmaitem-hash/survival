'use strict';
// =====================================================================
// WEAPONS — class primary attack + auto-firing armory weapons,
// leveling, rarity scaling, mastery bonuses and evolutions.
// =====================================================================
function projImg(sprite, color, A) {
  switch (sprite) {
    case 'orb': return FxArt.orb(color, (A && A.r) || 6);
    case 'bolt': return FxArt.bolt(color, (A && A.len) || 24, 5);
    case 'arrow': case 'dagger': case 'shuriken': case 'skull': case 'feather': case 'star': case 'bullet': case 'rocket': case 'grenade': case 'meteor': case 'axe': case 'slash': case 'sword': return FxArt.shape(sprite, color);
    default: return FxArt.orb(color || '#fff', 5);
  }
}
const GLOW_SPRITES = new Set(['orb', 'skull', 'star', 'feather', 'bolt']);
Object.assign(Game.prototype, {
  // ---------------- class primary attack ----------------
  playerAttack() {
    this.comboOnAttack(); // Combo Arts: Lunge
    this.artOn('attack'); // Class Arts: every Nth attack
    const p = this.player, A = p.attack, s = p.stats, AEL = this.attackElement(A);
    const mastery = 1 + 0.04 * (Prog.masteryLevel(A.mastery) - 1);
    const base = s.atk * A.dmg * mastery;
    p.atkCd = A.cd / s.atkSpd; p.atkT = 0.25; p.attackCount++; p.animT = 0;
    const ang = p.aim, ox = p.x, oy = p.y - 14;
    if (A.kind === 'melee') {
      let mult = 1, heavy = false;
      if (p.flags.heavyEvery && p.attackCount % p.flags.heavyEvery === 0) { mult = 2.5; heavy = true; }
      const range = A.range * (1 + (s.range - 1) * 0.6) * Math.sqrt(s.area);
      const list = this.enemiesNear(ox + Math.cos(ang) * range * 0.3, oy + Math.sin(ang) * range * 0.3, range, []);
      let hits = 0;
      for (const e of list) {
        const ea = Math.atan2(e.y - e.r - oy, e.x - ox), d = dist(ox, oy, e.x, e.y - e.r);
        if (d > e.r + 22 && Math.abs(angDiff(ang, ea)) > A.arc / 2 + 0.15) continue;
        if (d > range + e.r) continue;
        this.dealDamage(e, base * mult, { el: AEL, knock: (A.knock || 18) + (heavy ? 70 : 0), kAng: ea, src: A.mastery, direct: true, fromAttack: true, critBonus: A.crit });
        hits++;
      }
      this.slashes.push({ x: ox + Math.cos(ang) * range * 0.35, y: oy + Math.sin(ang) * range * 0.35, ang, arc: A.arc, r: range * 0.8, color: heavy ? '#ffd060' : A.color, t: 0, dur: 0.18 });
      if (heavy) {
        // Heavy Strike shockwave scales with blast stats (Steel path)
        const sr = range * 0.9 * s.explRad;
        this.damageArea(ox + Math.cos(ang) * range * 0.6, oy + Math.sin(ang) * range * 0.6, sr, base * 1.2 * s.explDmg, { knock: 60, noCrit: true, el: AEL });
        this.fx.ring(ox + Math.cos(ang) * range * 0.6, oy + Math.sin(ang) * range * 0.6, sr, '#ffd060', 0.35, 6); this.addShake(4); AudioSys.play('heavy');
        this.fx.text(p.x, p.y - 50, 'HEAVY STRIKE', '#ffd060', 12);
      } else AudioSys.play('swing');
      if (A.wave) {
        this.spawnProj({ x: ox + Math.cos(ang) * 30, y: oy + Math.sin(ang) * 30, vx: Math.cos(ang) * 620, vy: Math.sin(ang) * 620, r: 26, dmg: base * 0.7, pierce: 99, life: 0.55, img: FxArt.shape('slash', AEL !== A.el && EL_COLOR[AEL] ? EL_COLOR[AEL] : A.color), size: 0.9, el: AEL, src: A.mastery, light: 80, ox, oy, fromAttack: false });
      }
      if (hits && heavy) this.hitstop = 0.04;
    } else {
      const n = (A.count || 1) + s.projCount;
      let dmg = base, pierce = (A.pierce || 0) + s.pierce, size = 1;
      if (p.flags.pierceEvery && p.attackCount % p.flags.pierceEvery === 0) { pierce = 999; dmg *= 2; size = 1.6; this.fx.ring(ox, oy, 30, '#ffffff', 0.25, 3); }
      let echo = false; p.castCount++;
      if (p.flags.echoEvery && p.castCount % p.flags.echoEvery === 0) echo = true;
      let el = AEL, color = AEL !== A.el ? EL_COLOR[AEL] : A.color;
      if (p.flags.elementCycle || el === 'cycle') { el = CYCLE_ELS[p.castCount % 3]; color = EL_COLOR[el]; }
      const spread = A.spread * (n > 1 ? 1 : 0);
      const img = projImg(A.sprite, color, A), glow = GLOW_SPRITES.has(A.sprite) ? FxArt.glow(color, 20) : null;
      for (let i = 0; i < n; i++) {
        const a = ang + (i - (n - 1) / 2) * spread + (n === 1 ? 0 : rand(-0.02, 0.02));
        this.spawnProj({
          x: ox + Math.cos(a) * 14, y: oy + Math.sin(a) * 14, vx: Math.cos(a) * A.speed, vy: Math.sin(a) * A.speed, r: (A.r || 6) * size,
          dmg, pierce, life: (A.range * s.range) / A.speed, img, glowImg: glow, size, el, splash: A.splash ? A.splash * s.area * s.explRad : 0, splashMult: s.explDmg, homing: A.homing || 0,
          chain: A.chain, knock: A.knock, critBonus: A.crit, src: A.mastery, fromAttack: true, ox: p.x, oy: p.y, farBonus: p.flags.farBonus, spinV: A.spin ? 16 : 0,
          color, light: glow ? 70 : 0, echo: echo && i === 0, trail: glow ? color : null,
        });
      }
      AudioSys.play(A.sfx || 'bow');
    }
  },
  // ---------------- armory weapons ----------------
  weaponStats(w) {
    const D = WEAPONS[w.id], s = this.player.stats;
    let dmgB = 0, cdB = 1, cnt = 0, prc = 0;
    for (let l = 2; l <= w.level; l++) { const L = WEAPON_LEVELS[l]; if (!L) continue; dmgB += L.dmg || 0; if (L.cd) cdB *= 1 - L.cd; cnt += L.count || 0; prc += L.pierce || 0; }
    const masteryKey = D.base || D.id;
    const mastery = 1 + 0.05 * (Prog.masteryLevel(masteryKey) - 1);
    const rarityMult = RARITY[w.rarity].mult;
    const multiProj = D.kind === 'bullet' || D.kind === 'shotgun' || D.kind === 'rocket' || D.kind === 'grenade' || D.kind === 'meteor' || D.kind === 'laser' || D.kind === 'orbit';
    return {
      dmg: s.atk * D.dmg * (1 + dmgB) * rarityMult * mastery * (D.explode ? s.explDmg : 1),
      cd: D.cd * cdB / Math.sqrt(s.atkSpd) * (1 - 0.15 * (Prog.masteryLevel(masteryKey) >= 6 ? 1 : 0)),
      count: D.count + cnt + (multiProj ? s.projCount : 0) + (w.rarity === 'legendary' && multiProj ? 1 : 0),
      pierce: D.pierce + prc + s.pierce,
      range: D.kind === 'pulse' ? D.explode * s.explRad : D.range * s.range,
      explode: D.explode ? D.explode * s.explRad : 0,
      crit: D.crit + (w.rarity === 'epic' ? 0.03 : w.rarity === 'legendary' ? 0.06 : 0),
      key: masteryKey,
    };
  },
  pickTarget(mode, range) {
    const p = this.player;
    if (mode === 'nearest') return this.focusTarget(range);
    const list = this.enemiesNear(p.x, p.y, range, this.tmp2).filter((e) => !e.untargetable);
    if (!list.length) return null;
    if (mode === 'strongest') { let b = list[0]; for (const e of list) if (e.hp > b.hp) b = e; return b; }
    if (mode === 'densest') { let b = null, bc = -1; for (let i = 0; i < Math.min(8, list.length); i++) { const e = list[Math.floor(Math.random() * list.length)]; const c = this.grid.query(e.x, e.y, 80, this.tmp).length; if (c > bc) { bc = c; b = e; } } return b; }
    return pick(list);
  },
  updateWeapons(dt) {
    const p = this.player; if (p.dead) return;
    for (const w of p.armory) {
      if (WEAPONS[w.id].kind === 'orbit') { this.updateOrbit(w, dt); continue; }
      w.cdT -= dt;
      if (w.cdT > 0) continue;
      const D = WEAPONS[w.id], S = this.weaponStats(w);
      const tgt = this.pickTarget(D.target, S.range);
      if (!tgt) { w.cdT = 0.1; continue; }
      w.cdT = S.cd;
      this.fireWeapon(w, D, S, tgt);
    }
  },
  fireWeapon(w, D, S, tgt) {
    const p = this.player, ox = p.x, oy = p.y - 16;
    const ang = Math.atan2(tgt.y - tgt.r - oy, tgt.x - ox);
    const color = D.proj.color;
    w.flashT = 0.08; w.ang = ang;
    switch (D.kind) {
      case 'bullet': case 'shotgun': {
        const img = projImg(D.proj.sprite, color, D.proj), n = S.count;
        for (let i = 0; i < n; i++) {
          const a = ang + (n > 1 ? (i - (n - 1) / 2) * (D.spread / Math.max(1, n - 1)) * (D.kind === 'shotgun' ? 1 : 0.6) : 0) + rand(-D.spread, D.spread) * (D.kind === 'shotgun' ? 0.25 : 0.5);
          const sp = D.speed * (D.kind === 'shotgun' ? rand(0.85, 1.1) : 1);
          this.spawnProj({ x: ox + Math.cos(a) * 18, y: oy + Math.sin(a) * 18, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: D.proj.r || 5, dmg: S.dmg, pierce: S.pierce, life: S.range / sp, img, glowImg: D.evolved ? FxArt.glow(color, 14) : null, src: S.key, critBonus: S.crit, chain: D.chain, homing: D.homing, critExplode: D.critExplode, knock: D.knock, spinV: D.spin ? 14 : 0, size: D.proj.sprite === 'slash' ? 0.8 : 1, burnMul: D.burn, el: D.burn ? 'fire' : D.chain ? 'lightning' : undefined, ox, oy, color, light: D.evolved ? 50 : 0 });
        }
        this.fx.spark(ox + Math.cos(ang) * 20, oy + Math.sin(ang) * 20, ang, color || '#ffe080', 2);
        break;
      }
      case 'rocket': {
        for (let i = 0; i < S.count; i++) {
          const a = ang + (i - (S.count - 1) / 2) * 0.2;
          this.spawnProj({ x: ox, y: oy, vx: Math.cos(a) * D.speed, vy: Math.sin(a) * D.speed, r: 8, dmg: S.dmg, pierce: 0, life: S.range / D.speed + 0.3, img: projImg(D.proj.sprite || 'rocket', color, { r: 8 }), glowImg: D.proj.sprite === 'orb' ? FxArt.glow(color, 16) : null, explode: S.explode, src: S.key, critBonus: S.crit, ox, oy, color: '#ff8020', trail: '#ffa040', light: 60, homing: 1.5, onEnd: (pr) => this.explode(pr.x, pr.y, S.explode, S.dmg, '#ff8020', { src: S.key }) });
        }
        break;
      }
      case 'meteor': {
        for (let i = 0; i < S.count; i++) {
          const t = i === 0 ? tgt : this.pickTarget('random', S.range) || tgt;
          const tx = t.x + rand(-20, 20), ty = t.y + rand(-20, 20);
          this.addTelegraph({ kind: 'circle', x: tx, y: ty, r: S.explode, delay: 0.55, color: '#ff8020' });
          this.lob('p', tx, ty, tx, ty, 0.6, 0, projImg('meteor'), () => { this.explode(tx, ty, S.explode, S.dmg, '#ff6020', { src: S.key, el: 'fire' }); this.addZone({ x: tx, y: ty, r: S.explode * 0.6, dur: 3.5, dmg: S.dmg * 0.15, el: 'fire', owner: 'p', kind: 'fire', color: '#ff6020' }); }, { fall: true, r: S.explode * 0.6, size: 1.6, color: '#ff6020' });
        }
        break;
      }
      case 'flame': {
        const n = S.count * 2;
        for (let i = 0; i < n; i++) {
          const a = ang + rand(-D.spread, D.spread), sp = D.speed * rand(0.8, 1.2);
          const pr = this.spawnProj({ x: ox + Math.cos(a) * 16, y: oy + Math.sin(a) * 16, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 14, dmg: S.dmg, pierce: 99, life: S.range / sp, img: null, src: S.key, el: 'fire', burnMul: D.burn, ox, oy, noCritNum: true });
          if (pr) pr.raw = false;
          this.fx.p(ox + Math.cos(a) * 16, oy + Math.sin(a) * 16, Math.cos(a) * sp, Math.sin(a) * sp, S.range / sp, rand(6, 11), Math.random() < 0.5 ? color : '#ffd040', { kind: 'flame', drag: 0.6, shrink: false });
        }
        if (D.burnZone && Math.random() < 0.15) this.addZone({ x: ox + Math.cos(ang) * S.range * 0.7, y: oy + 14 + Math.sin(ang) * S.range * 0.7, r: 45, dur: 2.5, dmg: S.dmg * 0.5, el: 'fire', owner: 'p', kind: 'fire', color: '#ff5020' });
        break;
      }
      case 'laser': {
        const n = S.count;
        for (let i = 0; i < n; i++) {
          const a = ang + (n > 1 ? (i - (n - 1) / 2) * D.spread : 0);
          const x2 = ox + Math.cos(a) * S.range, y2 = oy + Math.sin(a) * S.range;
          const col = D.proj.rainbow ? ['#ff60ff', '#60ffff', '#ffff60'][i % 3] : color;
          this.beams.push({ x1: ox, y1: oy, x2, y2, color: col, w: D.width * 0.6, t: 0.18, dur: 0.18 });
          // hit test along line
          const dx = Math.cos(a), dy = Math.sin(a);
          for (const e of this.enemies) {
            if (e.dead) continue;
            const px = e.x - ox, py = e.y - e.r - oy, along = px * dx + py * dy;
            if (along < 0 || along > S.range) continue;
            if (Math.abs(-px * dy + py * dx) < D.width + e.r) this.dealDamage(e, S.dmg, { src: S.key, critBonus: S.crit, el: 'arcane' });
          }
        }
        this.fx.light(ox, oy, 120, 0.15);
        break;
      }
      case 'pulse': {
        const slam = (r, dmg) => {
          this.damageArea(p.x, p.y, r, dmg, { src: S.key, critBonus: S.crit, knock: D.knock, stun: D.stun });
          this.fx.ring(p.x, p.y, r, color, 0.35, 6); this.fx.burst(p.x, p.y, '#a08a60', 14, 220, 3.5, 0.5, { add: false, grav: 300 });
          this.addShake(3); AudioSys.play('slam');
        };
        slam(S.explode, S.dmg);
        if (D.aftershock) this.after(0.35, () => slam(S.explode * 1.35, S.dmg * 0.6));
        break;
      }
      case 'grenade': {
        for (let i = 0; i < S.count; i++) {
          const t = i === 0 ? tgt : this.pickTarget('random', S.range) || tgt;
          const tx = t.x + rand(-30, 30), ty = t.y + rand(-30, 30);
          const dur = 0.45 + dist(ox, oy, tx, ty) / 900;
          this.lob('p', ox, oy, tx, ty, dur, 90, projImg(D.proj.sprite || 'grenade', color, { r: 7 }), () => {
            this.explode(tx, ty, S.explode, S.dmg, D.poisonZone ? '#70e040' : D.frost ? '#a0e8ff' : D.cluster ? '#c060ff' : '#ff9030', { src: S.key, el: D.poisonZone ? 'poison' : D.frost ? 'ice' : undefined });
            if (D.poisonZone) this.addZone({ x: tx, y: ty, r: S.explode * 0.9, dur: 4, dmg: S.dmg * 0.22, el: 'poison', owner: 'p', kind: 'poison', color: '#70e040' });
            if (D.cluster) for (let k = 0; k < D.cluster; k++) { const a2 = k / D.cluster * TAU, cx = tx + Math.cos(a2) * S.explode, cy = ty + Math.sin(a2) * S.explode; this.after(0.15 + k * 0.06, () => this.explode(cx, cy, S.explode * 0.55, S.dmg * 0.45, D.frost ? '#c0f0ff' : '#ff60a0', { src: S.key, el: D.frost ? 'ice' : undefined })); }
          });
        }
        break;
      }
    }
    if (D.kind !== 'flame' || Math.random() < 0.1) AudioSys.play(D.sfx);
  },
  // orbiting blades: continuous contact damage with a per-enemy hit cooldown
  updateOrbit(w, dt) {
    const D = WEAPONS[w.id], S = this.weaponStats(w), p = this.player;
    w.ang = (w.ang || 0) + D.speed * dt * Math.sqrt(p.stats.atkSpd);
    w.hits = w.hits || {}; w.hitT = (w.hitT || 0) + dt;
    const R = D.range * p.stats.range, n = S.count, list = w._q || (w._q = []);
    for (let i = 0; i < n; i++) {
      const a = w.ang + i / n * TAU, bx = p.x + Math.cos(a) * R, by = p.y - 12 + Math.sin(a) * R * 0.75;
      for (const e of this.enemiesNear(bx, by + 12, 24, list)) {
        const last = w.hits[e.id] || -9;
        if (w.hitT - last < S.cd) continue;
        w.hits[e.id] = w.hitT;
        this.dealDamage(e, S.dmg, { src: S.key, critBonus: S.crit, knock: D.knock, kAng: a + Math.PI / 2 });
      }
    }
    if (Math.random() < 0.02) { for (const k in w.hits) if (w.hitT - w.hits[k] > 3) delete w.hits[k]; }
  },
  drawOrbits(ctx) {
    const p = this.player; if (p.dead) return;
    for (const w of p.armory) {
      const D = WEAPONS[w.id]; if (D.kind !== 'orbit') continue;
      const S = this.weaponStats(w), R = D.range * p.stats.range, n = S.count, img = projImg(D.proj.sprite, D.proj.color);
      for (let i = 0; i < n; i++) {
        const a = (w.ang || 0) + i / n * TAU, bx = p.x + Math.cos(a) * R, by = p.y - 12 + Math.sin(a) * R * 0.75;
        if (D.proj.glow) { ctx.globalCompositeOperation = 'lighter'; Art.drawImg(ctx, FxArt.glow(D.proj.color, 16), bx, by, 0, 1.2, 0.7); ctx.globalCompositeOperation = 'source-over'; }
        Art.drawImg(ctx, img, bx, by, a + Math.PI / 2 + Math.PI / 2, 1.1);
      }
    }
  },
  // acquisition / leveling
  addArmoryWeapon(id, rarity) {
    const p = this.player;
    p.armory.push({ id, level: 1, rarity, cdT: 0.5 });
    this.notify(`New weapon: ${WEAPONS[id].name}`, RARITY[rarity].color, 'w:' + id);
  },
  canEvolveWeapon(w) {
    const D = WEAPONS[w.id];
    return !!(D.evo && w.level >= MAX_WEAPON_LEVEL && this.hasUpgradeKey(D.evo.need)); // all in-run: max level + its key card
  },
  evolveWeapon(w) {
    const into = WEAPONS[w.id].evo.into;
    w.id = into; w.evolved = true;
    Save.data.stats.flags.evoWeapon = true;
    this.banner('WEAPON EVOLVED!', WEAPONS[into].name, '#ff9a20', 3);
    this.screenFlash('#ffd080', 0.5); AudioSys.play('evolve');
    this.fx.burst(this.player.x, this.player.y - 15, '#ffb040', 40, 300, 4, 0.9);
  },
});
