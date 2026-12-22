'use strict';
// =====================================================================
// COMBO ARTS (build 28). Chaining the hero's moves in the right order sets off bonus effects,
// for every class. Each art raises the COMBO CHAIN (up to 5, +10% combo damage per step, resets
// after 6s without one); a full chain unleashes OVERDRIVE.
//  · Phantom Strike  Skill → Dash (1.5s): the dash leaves a blade trail that cuts all it crossed
//  · Blitz           Dash → Skill (1s): the skill's cooldown is cut by 40%
//  · Lunge           Dash → Attack (0.7s): the attack hits +80% and always crits
//  · Finisher        Skill → Ultimate (2.5s): the ultimate deals +30%
//  · Aftershock      Ultimate → Dash (2s): a blast where the dash ends
//  · Breaker         hit a stunned or frozen foe: +40% on that hit (once every 1.5s)
//  · OVERDRIVE       chain 5: 6s of +25% damage and +30% attack speed, and 30% ultimate charge
// =====================================================================
const COMBO_ARTS = {
  phantom: { name: 'Phantom Strike', seq: 'Skill → Dash', color: '#c0a0ff', desc: 'The dash leaves a blade trail that cuts everything it crossed.' },
  blitz: { name: 'Blitz', seq: 'Dash → Skill', color: '#80e0ff', desc: 'The skill comes back 40% sooner.' },
  lunge: { name: 'Lunge', seq: 'Dash → Attack', color: '#ffd060', desc: 'The next attack hits +80% and always crits.' },
  finisher: { name: 'Finisher', seq: 'Skill → Ultimate', color: '#ff7050', desc: 'The ultimate deals +30% damage.' },
  aftershock: { name: 'Aftershock', seq: 'Ultimate → Dash', color: '#ff9040', desc: 'A blast erupts where the dash ends.' },
  breaker: { name: 'Breaker', seq: 'Hit a stunned or frozen foe', color: '#80ffe0', desc: '+40% damage on that hit.' },
};
const COMBO_CHAIN_MAX = 5, COMBO_CHAIN_TIME = 6;
Object.assign(Game.prototype, {
  comboState() { const p = this.player; return p.cmb || (p.cmb = { last: {}, chain: 0, chainT: 0, breakerT: 0, lungeT: 0, tip: false }); },
  comboMult() { return 1 + 0.1 * this.comboState().chain; },
  // a move happened: note it, and say which art (if any) it completes
  comboMove(kind) {
    const C = this.comboState(), t = this.time, ago = (k) => t - (C.last[k] ?? -99);
    let art = null;
    if (kind === 'dash') art = ago('ult') <= 2 ? 'aftershock' : ago('skill') <= 1.5 ? 'phantom' : null;
    else if (kind === 'skill') art = ago('dash') <= 1 ? 'blitz' : null;
    else if (kind === 'ult') art = ago('skill') <= 2.5 ? 'finisher' : null;
    else if (kind === 'attack') art = ago('dash') <= 0.7 && !C.lungeUsed ? 'lunge' : null;
    C.last[kind] = t;
    if (kind === 'dash') C.lungeUsed = false;
    if (art === 'lunge') C.lungeUsed = true;
    return art;
  },
  comboFire(art) {
    const C = this.comboState(), p = this.player, A = COMBO_ARTS[art];
    C.chain = Math.min(COMBO_CHAIN_MAX, C.chain + 1); C.chainT = COMBO_CHAIN_TIME;
    this.fx.text(p.x, p.y - 62, `${A.name.toUpperCase()}  ×${C.chain}`, A.color, 13);
    AudioSys.play('crit');
    if (C.chain >= COMBO_CHAIN_MAX) {
      C.chain = 0;
      this.addBuff('overdrive', 6, { atkPct: 0.25, atkSpd: 0.3 }, { overdrive: true });
      p.ult = Math.min(100, p.ult + 30);
      this.banner('OVERDRIVE', '+25% damage · +30% attack speed', '#ffd84a', 1.6); this.screenFlash('#ffd84a', 0.25); this.addShake(5);
    }
  },
  updateCombos(dt) {
    const C = this.comboState(); C.chainT -= dt; C.breakerT -= dt; C.lungeT -= dt;
    if (C.chainT <= 0) C.chain = 0;
    if (!C.tip && this.time > 8) { C.tip = true; this.notify('Combo Arts: Skill → Dash = Phantom Strike · Dash → Attack = Lunge · Skill → Ultimate = Finisher. Chain 5 for OVERDRIVE!', '#ffd84a', 'star'); }
  },
  // hooks from the hero's moves ------------------------------------------------------
  comboOnDash(x0, y0) {
    const art = this.comboMove('dash'); if (!art) return;
    const p = this.player, s = p.stats, m = this.comboMult();
    this.after(0.18, () => {
      if (p.dead) return;
      if (art === 'phantom') { // cut everything along the dash
        const dx = p.x - x0, dy = p.y - y0, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
        for (const e of this.enemies) {
          if (e.dead) continue; const px = e.x - x0, py = e.y - y0, along = px * ux + py * uy, perp = Math.abs(-px * uy + py * ux);
          if (along > -30 && along < len + 30 && perp < 60 + e.r) this.dealDamage(e, s.atk * 2.5 * m, { combo: true, critBonus: 0.2 });
        }
        this.slashes.push({ x: (x0 + p.x) / 2, y: (y0 + p.y) / 2 - 12, ang: Math.atan2(dy, dx), arc: 0.4, r: len / 2 + 30, color: COMBO_ARTS.phantom.color, t: 0, dur: 0.3 });
      } else { // aftershock
        for (const e of this.enemiesNear(p.x, p.y, 150, this.tmp)) this.dealDamage(e, s.atk * 3 * m, { combo: true, knock: 120 });
        this.fx.explosion(p.x, p.y, 150, COMBO_ARTS.aftershock.color); this.addShake(4);
      }
      this.comboFire(art);
    });
  },
  // returns the power multiplier for the cast (Finisher)
  comboOnCast(ult) {
    const art = this.comboMove(ult ? 'ult' : 'skill'); if (!art) return 1;
    this.comboFire(art);
    if (art === 'blitz') this.after(0, () => { const p = this.player; p.abilityCd *= 0.6; });
    return art === 'finisher' ? 1.3 * this.comboMult() : 1;
  },
  comboOnAttack() { const art = this.comboMove('attack'); if (art) { this.comboState().lungeT = 0.3; this.comboFire(art); } },
  // inside dealDamage: Lunge and Breaker bonuses
  comboHitMult(e, o) {
    const C = this.comboState(); let m = 1;
    if (o.fromAttack && C.lungeT > 0) m *= 1.8 * this.comboMult();
    if ((e.stunT > 0 || e.frozenT > 0) && !o.combo && !o.dot) {
      m *= 1.4;
      if (C.breakerT <= 0) { C.breakerT = 1.5; this.comboFire('breaker'); }
    }
    return m;
  },
});
