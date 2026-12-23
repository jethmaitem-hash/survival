'use strict';
// =====================================================================
// TOWER CLIMB — endless mode. Each floor is a stage: slay floorNeed(w)
// foes and a stairway appears; step in (or wait for it to pull you up)
// to reach the next floor, with a fresh map. Every 10th floor is held by
// a guardian. Sections of 10 floors are themed after the six REGIONS.
// Guardian floors become checkpoints you can start later runs from.
// =====================================================================
const GATE_AUTO = 10; // seconds before the stairway pulls you up anyway
Object.assign(Game.prototype, {
  initJourney(opts) {
    this.journey = this.mode === 'endless';
    this.gate = null; this.fade = 0; this.traveling = false;
    this.floorKills = 0; this.floorCleared = false; this.captain = null; this.captainDown = false;
    this.shardsThisRun = [];
    this.startFloor = 1;
    if (this.journey) {
      const t = towerData();
      // any floor this hero has reached can be retried (checkpoints and the last floor reached)
      this.startFloor = clamp(Math.floor(opts.startFloor || 1), 1, Math.max(1, t.checkpoint, t.best));
      const r = regionOf(this.startFloor);
      this.regionIdx = r.idx; this.loop = r.loop;
      this.arenaId = r.R.arena;
    } else { this.regionIdx = 0; this.loop = 0; }
  },
  region() { return allLands()[this.regionIdx]; },
  regionTheme() { const R = this.region(); return { id: R.id, name: R.name, color: R.color, ids: R.ids, mod: R.mod, region: true }; },
  floorGoal() { return this.wave % REGION_WAVES === 0 ? 0 : floorNeed(this.wave); },
  // called once the run is set up
  startJourney() {
    const R = this.region(), w = this.wave, pl = floorPlan(w);
    this.theme = this.regionTheme();
    this.applyFloorKind();
    this.after(0.4, () => this.banner(`FLOOR ${w} · ${pl.place.toUpperCase()}`, `${R.name} · ${this.sectionLabel()}`, R.color, 3));
    this.after(3.6, () => this.notify(R.line, R.color));
    if (w % REGION_WAVES) this.after(5.2, () => this.floorBrief());
    if (w % REGION_WAVES) this.announceDoctrines();
    if (w > 1) this.headStart(w);
    if (w % REGION_WAVES === 0) this.queueGuardian(w);
    const st = storyData();
    if (!st.seenIntro) { st.seenIntro = true; Save.save(); this.after(0.2, () => UI.showStory && UI.showStory(this, 'prologue')); }
  },
  // floor type effects (Elite Hunt / Horde) for the current floor
  applyFloorKind() { const K = FLOOR_KINDS[floorPlan(this.wave).kind]; this.floorKind = K; this.floorHpMul = K.hp; },
  // one line telling you what this floor asks of you and where to go
  floorBrief() {
    const pl = floorPlan(this.wave), K = FLOOR_KINDS[pl.kind], Lh = FLOOR_LAYOUTS[pl.layout];
    this.notify(pl.kind === 'battle' ? `${Lh.hint}.` : `${K.name}: ${K.desc}.`, K.color, pl.kind === 'elite' ? 'crown' : pl.kind === 'horde' ? 'skull' : 'star');
  },
  sectionLabel() { const r = regionOf(this.wave); return `Section ${r.section} of ${TOWER_FLOORS / REGION_WAVES}`; },
  // starting from a checkpoint: catch the hero up to the floor with an automatic build,
  // then hand over a few picks to make it your own
  headStart(floor) {
    const p = this.player, target = Math.min(120, Math.round(floor <= 30 ? 3 + floor * 0.95 : 31 + 7 * Math.log2(floor / 30)));
    const play = AudioSys.play; AudioSys.play = () => {};
    const score = (c) => c.type === 'wevo' ? 9 : c.type === 'weapon' ? 8 : c.type === 'wlevel' ? 6 : c.type === 'card' ? ((t) => (t === 3 ? 8 : t === 2 ? 6 : t === 'spec' ? 5.5 : t === 'art' ? 7 : 3))(CARD_BY_ID[c.id].tier) + (CARD_BY_ID[c.id].spoils ? -2 : 0) + ({ dmg: 3, maxhp: 2.5, atkspd: 2 }[CARD_BY_ID[c.id].key] || 0) + Math.random() : 1;
    try {
      while (p.level < target - 3) {
        p.level++; p.xpNext = this.xpForLevel(p.level);
        const ch = this.rollChoices('level'); let b = ch[0];
        for (const c of ch) if (score(c) > score(b)) b = c;
        this.applyChoice(b);
      }
    } finally { AudioSys.play = play; }
    this.levelUpQueue += 3; p.level += 3; p.xpNext = this.xpForLevel(p.level);
    this.coins += floor * 6;
    p.hp = p.stats.maxHp;
    this.notify(`Climb resumed at floor ${floor}: hero caught up to Lv ${p.level}. Pick your last 3 upgrades!`, '#ffd84a');
  },
  queueGuardian(w) {
    const G = floorGuardian(w);
    this.queueBoss(G.id, G.evo, G.cycle, G.slot, 3.5);
    AudioSys.play('warning'); this.addShake(4);
    const B = BOSSES[G.id], S = STORY.shards[G.id];
    if (B.gen) this.after(1.2, () => this.notify(`A unique guardian: ${B.name} (${B.element}) · ${B.affixes.map((a) => BOSS_AFFIXES[a].name).join(', ')}`, B.color, 'crown'));
    this.banner(G.id === 'hollowking' ? 'THE SUMMIT' : `GUARDIAN FLOOR ${w}`, B.intro, '#ff3030', 3.2);
    if (S && !storyData().shards[G.id]) this.after(1.2, () => this.notify(`${B.name} guards the ${S.name}.`, S.color, 'crown'));
  },
  // tower bookkeeping every frame (from updateWaves)
  updateJourney(dt) {
    if (this.fade > 0 && !this.traveling) this.fade = Math.max(0, this.fade - dt * 1.6);
    this.updateDuel(dt);
    if (!this.journey) return;
    const w = this.wave;
    if (!this.floorCleared && !this.boss && !this.bossWarn && w % REGION_WAVES !== 0) {
      const need = floorNeed(w);
      // a Floor Captain guards every stairway: it appears at 70% of the quota and must fall
      if (!this.captain && this.floorKills >= Math.ceil(need * 0.7)) this.spawnCaptain();
      const c = this.captain;
      if (c && c.dead) this.captainDown = true;
      // the captain hunts you: if you keep away it blinks back into the fight
      else if (c) {
        c.huntT = (c.huntT || 0) + dt;
        if (c.huntT > 5 && dist2(c.x, c.y, this.player.x, this.player.y) > 650 * 650) { c.huntT = 0; this.teleportEnemy(c, this.player.x, this.player.y, 240); this.fx.burst(c.x, c.y - 15, '#ffb040', 16, 160, 3, 0.5); }
      }
      if (this.floorKills >= need && this.captainDown) this.clearFloor();
    }
    const gt = this.gate; if (!gt || this.traveling) return;
    gt.t += dt;
    const p = this.player;
    if (Math.random() < 0.6) { const a = rand(0, TAU); this.fx.p(gt.x + Math.cos(a) * 70, gt.y + Math.sin(a) * 35 - 20, -Math.cos(a) * 60, -Math.sin(a) * 30 - 20, 0.8, 3, gt.color, { drag: 0.5 }); }
    if (dist2(p.x, p.y, gt.x, gt.y) < gt.r * gt.r || gt.t >= GATE_AUTO) this.travel();
  },
  clearFloor() {
    this.floorCleared = true;
    this.banner(`FLOOR ${this.wave} CLEARED`, 'The stairway up appears', '#60ff90', 2.2);
    this.openGate();
    // no free full heals: a small breather, less the higher you climb
    this.healPlayer(this.player.stats.maxHp * (this.wave < 20 ? 0.06 : 0.03), true);
  },
  // Floor Captain: a named elite with extra affixes. Tougher every floor; drops loot.
  spawnCaptain() {
    const w = this.wave, pos = this.spawnPos(420); if (!pos) return;
    const pool = Object.keys(this.wavePool(w)).filter((id) => ENEMIES[id] && !ENEMIES[id].noCaptain);
    const type = pick(pool.length ? pool : ['orc']), D = ENEMIES[type];
    const extra = MOD_IDS.filter((m) => m !== 'elite' && m !== 'vampiric' && MODIFIERS[m].minWave <= Math.max(w, 6));
    const n = Math.min(3, 1 + Math.floor(w / 12)), mods = ['elite'];
    for (let i = 0; i < n && extra.length; i++) mods.push(extra.splice(Math.floor(Math.random() * extra.length), 1)[0]);
    const e = this.spawnEnemy(type, pos.x, pos.y, { champion: true, mods, evo: w > 15, name: 'Floor Captain ' + D.name, force: true });
    if (!e) return;
    // undo the champion x3 and the extra affixes' HP: a captain is an elite with ~3-6x its HP, not a wall
    const affHp = mods.reduce((m, id) => m * (id === 'elite' ? 1 : MODIFIERS[id].hp || 1), 1);
    e.maxHp = e.hp = e.hp / 3 / affHp * (1 + Math.min(0.6, w * 0.012)); e.dmg *= 1.2; e.captain = true; e.closeIn = true; // build 29: the Captain comes for you (reinforcements never stop)
    if (e.barrierMax) e.barrier = e.barrierMax = e.hp * 0.3;
    this.captain = e;
    this.banner('FLOOR CAPTAIN', `${D.name} guards the stairway. Slay it!`, '#ffb040', 2.2);
    AudioSys.play('roar');
  },
  // a guardian fell: claim its shard (first time), set a checkpoint, open the stairs
  onGuardianDefeated(e) {
    const id = e.bdef.id, st = storyData(), w = this.wave, t = towerData();
    this.floorCleared = true;
    if (w + 1 > t.checkpoint && w < TOWER_FLOORS) { t.checkpoint = w + 1; this.after(4.6, () => this.notify(`Checkpoint: future climbs can start at floor ${w + 1}`, '#60ff90', 'star')); }
    if (id === 'hollowking' && w >= TOWER_FLOORS) {
      const first = !st.kingDefeated;
      st.kingDefeated = true; st.kingKills = (st.kingKills || 0) + 1;
      this.storyComplete = true;
      this.after(3, () => this.banner('THE CROWN IS WHOLE', STORY.king.defeat, '#ffd860', 5));
      this.after(3.4, () => { this.screenFlash('#fff4c0', 0.8); AudioSys.play('evolve'); });
      if (first) this.after(3.6, () => { this.mats.core += 30; this.coins += 25000; this.notify('THE TOWER IS CONQUERED! +25000 coins, +30 Guardian Cores', '#ffd860', 'crown'); });
      this.after(8.5, () => UI.showStory && UI.showStory(this, 'epilogue'));
    } else if (STORY.shards[id] && !st.shards[id]) {
      const S = STORY.shards[id];
      st.shards[id] = true;
      this.shardsThisRun.push(id);
      this.after(3, () => this.banner(`${S.name.toUpperCase()} RECLAIMED`, S.defeat, S.color, 4.5));
      this.after(4, () => this.notify(`Sun Crown: ${shardCount()}/5 shards`, S.color, 'crown'));
    }
    Save.save();
    this.after(5.5, () => { if (w < TOWER_FLOORS) this.openGate(); else this.after(6, () => this.endRun(true)); });
  },
  openGate() {
    if (this.over || this.gate) return;
    const p = this.player;
    // the stairway was placed (sealed) when the floor was built: it opens where you have seen it all along
    let pt = this.stairPos && !this.pointBlocked(this.stairPos.x, this.stairPos.y, 40) ? { ...this.stairPos } : null;
    for (let i = 0; i < 30 && !pt; i++) {
      const a = rand(0, TAU), d = rand(380, 640), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      if (x < 160 || y < 160 || x > this.W - 160 || y > this.H - 160 || this.pointBlocked(x, y, 60)) continue;
      pt = { x, y };
    }
    pt = pt || { x: clamp(p.x + 420, 160, this.W - 160), y: p.y };
    const next = regionOf(this.wave + 1), newLand = next.R !== this.region() || next.loop !== this.loop;
    this.gate = { x: pt.x, y: pt.y, t: 0, r: 56, color: next.R.color, label: newLand ? `To ${next.R.name}` : `Floor ${this.wave + 1}` };
    const nextPlan = floorPlan(this.wave + 1);
    this.notify(newLand ? `Stairway to a new land: ${next.R.name}` : `The stairway is open. Next: ${nextPlan.place} (${FLOOR_KINDS[nextPlan.kind].name})`, next.R.color);
    AudioSys.play('evolve');
    this.fx.explosion(pt.x, pt.y, 120, next.R.color, true);
  },
  travel() {
    if (this.traveling) return;
    this.traveling = true;
    AudioSys.play('dash');
    const step = () => { this.fade = Math.min(1, this.fade + 0.14); if (this.fade < 1) this.after(0.03, step); else this.arrive(); };
    step();
  },
  arrive() {
    const p = this.player;
    // everything left on the floor is collected on the way up
    let xp = 0, gold = 0;
    for (const k of this.pickups) { if (k.type === 'xp') xp += k.val || 0; else if (k.type === 'coin') gold += k.val || 0; }
    if (xp) this.addXp(xp);
    if (gold) this.coins += Math.round(gold);
    const keep = this.pickups.filter((k) => k.type !== 'xp' && k.type !== 'coin');
    this.pickups = [];
    for (const e of this.enemies) { e.dead = true; e.noCorpse = true; }
    this.enemies = []; this.corpses = []; this.eprojectiles = []; this.projectiles = []; this.zones = []; this.telegraphs = [];
    if (this.trial) { this.trial.targets = []; this.trial = null; this.totemEmpower = false; }
    this.boss = null; this.bossWarn = null; this.duelRing = null;
    const prevIdx = this.regionIdx, prevLoop = this.loop;
    const r = regionOf(this.wave + 1);
    this.regionIdx = r.idx; this.loop = r.loop;
    this.arenaId = r.R.arena;
    this.buildWorld(this.wave + 1);
    p.x = this.floorStart.x; p.y = this.floorStart.y; p.vx = 0; p.vy = 0;
    this.cam.x = p.x; this.cam.y = p.y;
    for (const a of this.allies) { a.x = p.x + rand(-60, 60); a.y = p.y + rand(-60, 60); }
    for (const k of keep) { k.x = p.x + rand(-90, 90); k.y = p.y + rand(-90, 90); this.pickups.push(k); }
    this.gate = null; this.traveling = false; this.fade = 1;
    this.floorKills = 0; this.floorCleared = false; this.captain = null; this.captainDown = false;
    this.nextWave();
    const t = towerData(); if (this.wave > t.best) t.best = this.wave;
    if (r.idx !== prevIdx || r.loop !== prevLoop) {
      this.after(0.2, () => this.banner(r.R.name.toUpperCase(), `Floor ${this.wave} · ${this.sectionLabel()}`, r.R.color, 3.4));
      this.after(3.6, () => this.notify(r.R.line, r.R.color));
      if (r.R.upper && r.idx !== prevIdx) this.after(4.2, () => this.notify(`A new land: ${r.R.name}. Its armies fight their own way.`, '#ffd860'));
    }
  },
  // guardian duels: the floor is cleared and a ring of runes seals you in with the guardian
  startDuel(b) {
    const p = this.player;
    for (const e of this.enemies) if (e !== b && !e.dead && !e.wardOf) { e.dead = true; e.noCorpse = true; this.fx.burst(e.x, e.y - 15, '#a040ff', 10, 140, 3, 0.4); }
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.eprojectiles = [];
    const r = 560, x = clamp((p.x + b.x) / 2, r * 0.6, this.W - r * 0.6), y = clamp((p.y + b.y) / 2, r * 0.6, this.H - r * 0.6);
    this.duelRing = { x, y, r, t: 0 };
    this.notify('DUEL! The ring seals you in with the guardian. No one else may interfere.', '#ff6060');
  },
  updateDuel(dt) {
    const R = this.duelRing; if (!R) return;
    R.t += dt;
    for (const a of [this.player, this.boss]) {
      if (!a || a.dead || a.untargetable) continue;
      const dx = a.x - R.x, dy = a.y - R.y, d = Math.hypot(dx, dy), lim = R.r - (a.r || 16);
      if (d > lim) { a.x = R.x + dx / d * lim; a.y = R.y + dy / d * lim; if (a === this.player && Math.random() < 0.3) this.fx.p(a.x, a.y - 10, -dx / d * 80, -dy / d * 80, 0.4, 3, '#ff6060'); }
    }
  },
  drawDuel(ctx) {
    const R = this.duelRing; if (!R) return;
    const a = Math.min(1, R.t * 2), pulse = 0.5 + 0.5 * Math.sin(this.time * 4), col = this.boss ? this.boss.bdef.color : '#ff6060';
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = rgba(col, 0.25); ctx.lineWidth = 26; ctx.beginPath(); ctx.ellipse(R.x, R.y, R.r, R.r, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(col, 0.6 + pulse * 0.3); ctx.lineWidth = 4; ctx.setLineDash([22, 14]); ctx.lineDashOffset = -this.time * 40;
    ctx.beginPath(); ctx.ellipse(R.x, R.y, R.r, R.r, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 16; i++) { const an = i / 16 * TAU + this.time * 0.2; ctx.fillStyle = rgba('#ffffff', 0.5 + pulse * 0.4); ctx.fillRect(R.x + Math.cos(an) * R.r - 3, R.y + Math.sin(an) * R.r - 3, 6, 6); }
    ctx.restore();
  },
  // the sealed stairway: visible from the start of the floor so you always know where you are heading
  drawSealedStair(ctx) {
    const s = this.stairPos; if (!s || this.gate || !this.journey || this.floorCleared) return;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(s.x, s.y + 4, 66, 22, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 6; i++) { const y = s.y - i * 14, w = 46 - i * 5; P.rr(ctx, s.x - w, y - 6, w * 2, 9, 3, shade('#5a5468', i * 0.05), { line: 1.6 }); }
    // rune seal
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 2), R = this.plan ? this.plan.R : null, c = R ? R.color : '#a090ff';
    ctx.strokeStyle = rgba(c, 0.35 + pulse * 0.25); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(s.x, s.y - 60, 30, 48, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s.x - 20, s.y - 95); ctx.lineTo(s.x + 20, s.y - 25); ctx.moveTo(s.x + 20, s.y - 95); ctx.lineTo(s.x - 20, s.y - 25); ctx.stroke();
    const need = floorNeed(this.wave), left = Math.max(0, need - this.floorKills);
    const txt = left > 0 ? `SEALED · slay ${left} more` : this.captainDown ? 'Opening…' : 'SEALED · slay the Floor Captain';
    ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#e8e0ff'; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 3;
    ctx.strokeText(txt, s.x, s.y - 120); ctx.fillText(txt, s.x, s.y - 120);
    ctx.restore();
  },
  drawGate(ctx) {
    this.drawDuel(ctx);
    this.drawSealedStair(ctx);
    const gt = this.gate; if (!gt) return;
    const t = this.time, c = gt.color, pulse = 0.5 + 0.5 * Math.sin(t * 3);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    Art.drawImg(ctx, FxArt.glow(c, 90), gt.x, gt.y - 30, 0, 1, 0.5 + pulse * 0.3);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(gt.x, gt.y + 4, 66, 22, 0, 0, TAU); ctx.fill();
    // spiral stairway of light
    for (let i = 0; i < 6; i++) {
      const y = gt.y - i * 14, w = 46 - i * 5;
      P.rr(ctx, gt.x - w, y - 6, w * 2, 9, 3, shade('#8a84a0', i * 0.06), { line: 1.6 });
    }
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = rgba(i % 2 ? '#ffffff' : c, 0.8 - i * 0.2); ctx.lineWidth = 4 - i;
      ctx.beginPath(); ctx.ellipse(gt.x, gt.y - 60, 30 + i * 8, 50 + i * 8, 0, (t * (2 + i)) % TAU, (t * (2 + i)) % TAU + 4.4); ctx.stroke();
    }
    ctx.fillStyle = rgba(c, 0.25 + pulse * 0.2); ctx.beginPath(); ctx.ellipse(gt.x, gt.y - 60, 26, 44, 0, 0, TAU); ctx.fill();
    const left = Math.max(0, Math.ceil(GATE_AUTO - gt.t));
    ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 3;
    ctx.strokeText(`▲ ${gt.label} · ${left}s`, gt.x, gt.y - 124); ctx.fillText(`▲ ${gt.label} · ${left}s`, gt.x, gt.y - 124);
    ctx.restore();
  },
  // cinematic letterbox + name card when a guardian arrives
  drawBossCard(ctx, W, H) {
    const c = this.bossCard; if (!c) return;
    const el = c.dur - c.t, a = Math.min(1, el * 3, c.t * 2), bar = H * 0.11 * a;
    ctx.save();
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar);
    ctx.globalAlpha = a;
    const cy = H * 0.3, fs = Math.min(34, W / 13);
    const g = ctx.createLinearGradient(0, cy - fs, 0, cy + fs * 2.6); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.3, 'rgba(0,0,0,0.55)'); g.addColorStop(0.7, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, cy - fs, W, fs * 3.6);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `600 ${Math.round(fs * 0.42)}px sans-serif`; ctx.fillStyle = c.color; ctx.fillText(c.title.toUpperCase(), W / 2, cy - fs * 0.15);
    ctx.font = `900 ${Math.round(fs)}px sans-serif`; ctx.lineWidth = 5; ctx.strokeStyle = '#000'; ctx.strokeText(c.name.toUpperCase(), W / 2, cy + fs * 0.65, W - 20);
    ctx.fillStyle = '#fff'; ctx.fillText(c.name.toUpperCase(), W / 2, cy + fs * 0.65, W - 20);
    ctx.fillStyle = c.color; ctx.fillRect(W / 2 - W * 0.3 * a, cy + fs * 1.3, W * 0.6 * a, 2);
    if (c.taunt) { ctx.font = `italic ${Math.round(fs * 0.45)}px serif`; ctx.fillStyle = '#e8e0f0'; ctx.fillText(`"${c.taunt}"`, W / 2, cy + fs * 1.85, W - 30); }
    ctx.restore();
  },
  drawFade(ctx, W, H) { if (this.fade > 0) { ctx.fillStyle = `rgba(0,0,0,${this.fade})`; ctx.fillRect(0, 0, W, H); } },
});
