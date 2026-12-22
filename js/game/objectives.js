'use strict';
// =====================================================================
// TRIALS — short optional goals that appear during waves (bounty hunts,
// shrines to hold, cursed totems, treasure goblins, kill rushes). Each
// has a timer, a HUD tracker, an off-screen pointer and its own reward.
// =====================================================================
const TRIALS = {
  bounty: { name: 'Bounty Hunt', color: '#ffb040', dur: 35, desc: 'Slay the marked target before it escapes' },
  shrine: { name: 'Hold the Shrine', color: '#80e0ff', dur: 40, desc: 'Stand inside the shrine circle' },
  totems: { name: 'Cursed Totems', color: '#ff5070', dur: 45, desc: 'Destroy the totems empowering the horde' },
  goblin: { name: 'Treasure Goblin', color: '#ffd84a', dur: 24, desc: 'Catch the goblin before it vanishes' },
  slaughter: { name: 'Bloodbath', color: '#ff4040', dur: 25, desc: 'Slay enemies as fast as you can' },
};
const TRIAL_IDS = Object.keys(TRIALS);
Object.assign(Game.prototype, {
  initObjectives() {
    this.trial = null; this.trialsDone = 0; this.trialsFailed = 0; this.lastTrialWave = 0; this.lastTrialType = null;
    this.totemEmpower = false;
  },
  maybeStartTrial(w) {
    if (this.trial || w < 3 || w % 10 === 9 || w % 10 === 5) return;
    if (w - this.lastTrialWave < 2) return;
    if (w !== 3 && !chance(0.65)) return;
    this.lastTrialWave = w;
    this.after(3.5, () => { if (!this.over && !this.trial && !this.boss && !this.bossWarn) this.startTrial(); });
  },
  // free point some distance from the player, inside the arena
  trialPoint(minD, maxD) {
    const p = this.player;
    for (let i = 0; i < 30; i++) {
      const a = rand(0, TAU), d = rand(minD, maxD), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      if (x < 120 || y < 120 || x > this.W - 120 || y > this.H - 120 || this.pointBlocked(x, y, 40)) continue;
      return { x, y };
    }
    return { x: clamp(p.x + 300, 120, this.W - 120), y: clamp(p.y, 120, this.H - 120) };
  },
  startTrial(type) {
    const w = this.wave, p = this.player;
    type = type || pick(TRIAL_IDS.filter((t) => t !== this.lastTrialType && !(t === 'totems' && w < 6)));
    this.lastTrialType = type;
    const T = TRIALS[type], tr = { type, t: T.dur, dur: T.dur, prog: 0, need: 1, targets: [] };
    switch (type) {
      case 'bounty': {
        const pool = this.wavePool(w), ids = Object.keys(pool).filter((k) => !ENEMIES[k].group && ENEMIES[k].hp < 450);
        const id = pick(ids.length ? ids : ['orc']), pos = this.trialPoint(420, 620);
        const extra = MOD_IDS.filter((m) => m !== 'elite' && MODIFIERS[m].minWave <= w);
        const e = this.spawnEnemy(id, pos.x, pos.y, { mods: extra.length ? ['elite', pick(extra)] : ['elite'], evo: w > 20, force: true, name: 'Bounty: ' + ENEMIES[id].name });
        if (!e) return;
        e.maxHp = e.hp = e.hp * 1.8; e.bounty = true; tr.targets = [e];
        break;
      }
      case 'shrine': { const pos = this.trialPoint(300, 460); tr.x = pos.x; tr.y = pos.y; tr.r = 115; tr.need = 10; tr.spawnMul = 1.35; break; }
      case 'totems': {
        for (let i = 0; i < 3; i++) {
          const pos = this.trialPoint(350, 680);
          const e = this.spawnEnemy('totem', pos.x, pos.y, { force: true, evo: w > 20 });
          if (e) { e.maxHp = e.hp = e.hp * (1 + w * 0.04); tr.targets.push(e); this.fx.burst(pos.x, pos.y - 30, '#ff4060', 16, 160, 3, 0.6); }
        }
        tr.need = tr.targets.length; this.totemEmpower = true;
        break;
      }
      case 'goblin': {
        const pos = this.trialPoint(260, 360);
        const e = this.spawnEnemy('treasuregob', pos.x, pos.y, { force: true });
        if (!e) return;
        e.maxHp = e.hp = e.hp * (1 + w * 0.12); tr.targets = [e];
        break;
      }
      case 'slaughter': tr.need = Math.round(25 + w * 1.6); tr.k0 = this.kills; tr.spawnMul = 1.6; break;
    }
    this.trial = tr;
    this.banner('TRIAL: ' + T.name.toUpperCase(), T.desc, T.color, 2.6);
    AudioSys.play('warning');
  },
  updateObjectives(dt) {
    const tr = this.trial; if (!tr || this.over) return;
    const p = this.player;
    tr.t -= dt;
    switch (tr.type) {
      case 'bounty': case 'goblin': if (tr.targets[0].dead) tr.prog = 1; break;
      case 'totems': tr.prog = tr.targets.filter((e) => e.dead).length; break;
      case 'shrine':
        if (!p.dead && dist2(p.x, p.y, tr.x, tr.y) < tr.r * tr.r) { tr.prog = Math.min(tr.need, tr.prog + dt); if (Math.random() < 0.5) this.fx.p(tr.x + rand(-tr.r, tr.r) * 0.7, tr.y + rand(-tr.r, tr.r) * 0.35, 0, -60, 0.8, 3, '#80e0ff', { drag: 1 }); }
        break;
      case 'slaughter': tr.prog = this.kills - tr.k0; break;
    }
    if (tr.prog >= tr.need) return this.endTrial(true);
    if (tr.t <= 0) this.endTrial(false);
  },
  endTrial(ok) {
    const tr = this.trial, T = TRIALS[tr.type], p = this.player, w = this.wave;
    this.trial = null; this.totemEmpower = false;
    if (!ok) {
      this.trialsFailed++;
      // escaped targets vanish without rewards
      for (const e of tr.targets) if (!e.dead) { this.fx.burst(e.x, e.y - 15, '#a040ff', 16, 160, 3, 0.5); e.dead = true; e.noCorpse = true; }
      this.notify(`Trial failed: ${T.name}`, '#ff8080');
      return;
    }
    this.trialsDone++;
    const sx = p.x, sy = p.y - 40;
    const shards = 1 + Math.floor(w / 10);
    switch (tr.type) {
      case 'bounty': for (let i = 0; i < 12; i++) this.spawnPickup('coin', sx + rand(-50, 50), sy + rand(-40, 40), Math.ceil((4 + w) * p.stats.goldMult)); this.spawnPickup('shard', sx + 20, sy, shards); break;
      case 'shrine': this.healPlayer(p.stats.maxHp * 0.4); this.addBuff('blessing', 30, { atkPct: 0.15 }, { name: 'Blessing', icon: 'star', color: '#ffe080' }); this.spawnPickup('ultorb', sx, sy); this.spawnPickup('shard', sx + 20, sy, shards); break;
      case 'totems': { const e = tr.targets[tr.targets.length - 1]; this.spawnPickup('item', e.x, e.y, genItem(w + 3, p.stats.rareDrop + 0.5, rollRarity(1, 'rare'), null, this.lootArch())); this.spawnPickup('shard', e.x + 20, e.y, shards + 1); break; }
      case 'goblin': {
        const e = tr.targets[0];
        for (let i = 0; i < 20; i++) this.spawnPickup('coin', e.x + rand(-50, 50), e.y + rand(-50, 50), Math.ceil((4 + w) * p.stats.goldMult));
        this.spawnPickup('item', e.x - 20, e.y, genItem(w + 2, p.stats.rareDrop + 0.5, null, null, this.lootArch()));
        break;
      }
      case 'slaughter': this.addBuff('bloodlust', 15, { atkPct: 0.35, atkSpd: 0.2 }, { name: 'Bloodlust', icon: 'atk', color: '#ff4040' }); for (let i = 0; i < 12; i++) this.spawnPickup('coin', sx + rand(-50, 50), sy + rand(-40, 40), Math.ceil((4 + w) * p.stats.goldMult)); break;
    }
    this.banner('TRIAL COMPLETE', `${T.name} — reward earned`, '#60ff90', 2.4);
    AudioSys.play('chest');
  },
  // ground markers (drawn under entities)
  drawObjectivesWorld(ctx) {
    const tr = this.trial; if (!tr) return;
    if (tr.type === 'shrine') {
      const k = tr.prog / tr.need, pulse = 0.5 + 0.5 * Math.sin(this.time * 4);
      ctx.fillStyle = `rgba(90,200,255,${0.1 + 0.06 * pulse})`; ctx.beginPath(); ctx.ellipse(tr.x, tr.y, tr.r, tr.r * 0.5, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(140,230,255,0.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(tr.x, tr.y, tr.r, tr.r * 0.5, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(tr.x, tr.y, tr.r, tr.r * 0.5, 0, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
      // obelisk
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(tr.x, tr.y + 2, 16, 6, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#5a6a8a'; ctx.beginPath(); ctx.moveTo(tr.x - 10, tr.y); ctx.lineTo(tr.x - 6, tr.y - 52); ctx.lineTo(tr.x, tr.y - 62); ctx.lineTo(tr.x + 6, tr.y - 52); ctx.lineTo(tr.x + 10, tr.y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#1a1424'; ctx.lineWidth = 2; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; Art.drawImg(ctx, FxArt.glow('#80e0ff', 32), tr.x, tr.y - 40, 0, 0.8 + pulse * 0.3, 0.7); ctx.globalCompositeOperation = 'source-over';
    }
    if (tr.type === 'totems' && Math.random() < 0.15) {
      // cursed tethers from totems to nearby enemies
      for (const t of tr.targets) {
        if (t.dead) continue;
        const e = this.nearestEnemy(t.x, t.y, 380, (o) => !o.objective);
        if (e) this.addArc(t.x, t.y - 44, e.x, e.y - e.r, '#ff4060', 1.5);
      }
    }
  },
  // where the HUD arrow should point
  trialTarget() {
    const tr = this.trial; if (!tr) return null;
    if (tr.type === 'shrine') return { x: tr.x, y: tr.y };
    const live = tr.targets.filter((e) => !e.dead);
    if (!live.length) return null;
    const p = this.player; let best = live[0];
    for (const e of live) if (dist2(e.x, e.y, p.x, p.y) < dist2(best.x, best.y, p.x, p.y)) best = e;
    return best;
  },
  trialHud() {
    const tr = this.trial; if (!tr) return null;
    const T = TRIALS[tr.type];
    const prog = tr.type === 'shrine' ? `${tr.prog.toFixed(1)} / ${tr.need}s` : tr.type === 'slaughter' ? `${tr.prog} / ${tr.need} kills` : tr.type === 'totems' ? `${tr.prog} / ${tr.need} totems` : tr.prog ? 'Done!' : 'Hunt it down';
    return { name: T.name, color: T.color, prog, frac: tr.prog / tr.need, time: Math.max(0, tr.t), tfrac: tr.t / tr.dur };
  },
});
