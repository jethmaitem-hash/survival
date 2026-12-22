'use strict';
// =====================================================================
// IN-RUN ASCENSION — at set run levels the hero may choose the next
// branch of their class tree on the spot. The new class applies for the
// rest of the run. If that class is still locked, an Ascension Trial
// starts: survive a few more floors to unlock it
// permanently. The menu evolution path still works as an alternative.
// =====================================================================
// Ascension is a milestone of the climb: it needs BOTH the run level and the floor
// (just past a guardian), so the highest forms are long-term goals, not floor-10 rewards.
const ASCEND_LEVELS = { 1: 10, 2: 22, 3: 34, 4: 45 };
const ASCEND_WAVES = { 1: 11, 2: 31, 3: 61, 4: 101 };
Object.assign(Game.prototype, {
  initAscension() {
    this.ascOffered = {}; this.ascTrial = null; this.ascUnlocked = []; this.ascPath = [];
    this.creditClass = this.classId; // class that receives class XP / kill credit
    Prog.runFrom = {};
    this.after(3.2, () => { const h = this.player && this.ascendHint(); if (h) this.notify(h.slice(2), '#ffd84a', 'skillpt'); });
  },
  ascendLevel() { return ASCEND_LEVELS[this.player.cls.tier] || 0; },
  // HUD hint: when the next branch choice comes, and between which classes
  ascendHint() {
    const p = this.player, C = p.cls, lvl = ASCEND_LEVELS[C.tier];
    if (!lvl || !C.children.length || this.ascOffered[C.tier] || this.ascTrial) return null;
    const wv = `${this.journey ? 'floor' : 'wave'} ${ASCEND_WAVES[C.tier]}`;
    return `✦ Next class at LV ${lvl} and ${wv}: ${C.children.map((c) => CLASSES[c].name).join(' / ')}`;
  },
  canAscend() {
    const p = this.player, C = p.cls, lvl = ASCEND_LEVELS[C.tier];
    const waveOk = this.wave >= ASCEND_WAVES[C.tier];
    return !!lvl && p.level >= lvl && waveOk && C.children.length > 0 && !this.ascOffered[C.tier] && !this.ascTrial && !p.dead && !this.over;
  },
  ascendOptions() {
    const d = Save.data, C = this.player.cls;
    return C.children.map((id) => ({ id, unlocked: d.unlockedClasses.includes(id), need: this.ascTrialNeed(id) }));
  },
  ascTrialNeed(id) { return 3 + CLASSES[id].tier; },
  declineAscension() {
    this.ascOffered[this.player.cls.tier] = true;
    this.chestQueue.push('legend');
    this.notify(`You remain a ${this.player.cls.name} — a legendary reward instead`, '#ffd84a');
  },
  ascend(childId) {
    const p = this.player, prev = this.classId, C = CLASSES[childId], d = Save.data;
    this.ascOffered[p.cls.tier] = true;
    Prog.runFrom[childId] = prev;
    this.classId = childId; this.ascPath.push(childId);
    p.cls = C; p.attack = C.attack; p.attackCount = 0; p.castCount = 0;
    p.perm = Prog.permanentMods(childId);
    this.applyRunFlags(); // permanent flags of the new class + this run's card mechanics
    this.checkTierUnlocks && this.checkTierUnlocks();
    const hadSp = p.specialty; p.specialty = specialtyOf(childId);
    if (p.specialty && (!hadSp || hadSp.id !== p.specialty.id)) this.after(1.2, () => this.notify(`Specialty: ${p.specialty.name}. ${p.specialty.desc}`, CLASS_PATHS[C.arch][p.specialty.path || 'com'].color, 'crown'));
    this.updateAttunement();
    this.grantRevives();
    // swap permanent companions for the new class's
    for (const a of this.allies) if (a.companion) a.dead = true;
    this.allies = this.allies.filter((a) => !a.dead);
    this.spawnCompanions();
    this.recomputeStats();
    p.hp = p.stats.maxHp; p.abilityCd = 0; p.ult = Math.min(100, p.ult + 50); p.iframes = 2;
    if (p.flags.startShield) p.shield = Math.max(p.shield, p.stats.maxHp * p.flags.startShield);
    // cinematic
    const col = TIER_COLORS[C.tier];
    this.slowmo = 1.4; this.screenFlash(col, 0.8); this.addShake(12);
    this.fx.explosion(p.x, p.y - 20, 220, col, true); this.fx.ring(p.x, p.y - 15, 260, col, 0.8, 10);
    this.damageArea(p.x, p.y, 260, p.stats.atk * 6, { el: 'holy', raw: true, knock: 260 });
    AudioSys.play('evolve');
    this.banner('ASCENSION!', `${CLASSES[prev].name} → ${C.name}`, col, 3.2);
    if (d.unlockedClasses.includes(childId)) this.creditClass = childId;
    else {
      this.ascTrial = { cls: childId, from: prev, waves: 0, need: this.ascTrialNeed(childId) };
      this.after(3.4, () => this.banner('ASCENSION TRIAL', `Survive ${this.ascTrial ? this.ascTrial.need : 0} ${this.journey ? 'floors' : 'waves'} to unlock ${C.name} forever`, '#ffd84a', 3));
    }
    if (typeof HUD !== 'undefined' && Input.st.touch) HUD.setupTouch(this);
  },
  spawnCompanions() {
    const p = this.player;
    const comp = (type, n) => { for (let i = 0; i < (n || 1); i++) { const a = this.spawnAlly(type, Infinity, 1, i); if (a) a.companion = true; } };
    if (p.flags.companion) comp(p.flags.companion, p.flags.companionN);
    if (p.flags.companion2) comp(p.flags.companion2, p.flags.companion2N);
  },
  // called on every new wave (and each boss-rush round)
  onAscensionWave() {
    const t = this.ascTrial; if (!t || this.over) return;
    t.waves++;
    const d = Save.data; d.ascBest = d.ascBest || {}; d.ascBest[t.cls] = Math.max(d.ascBest[t.cls] || 0, t.waves);
    if (t.waves >= t.need) this.completeAscTrial();
    else this.notify(`Ascension Trial: ${t.waves} / ${t.need}`, '#ffd84a');
  },
  completeAscTrial() {
    const t = this.ascTrial, d = Save.data; this.ascTrial = null;
    if (!d.unlockedClasses.includes(t.cls)) {
      d.unlockedClasses.push(t.cls);
      d.classes[t.cls] = defaultClassRecord(); d.classes[t.cls].from = t.from;
      d.currentClass = t.cls;
      Save.save();
    }
    this.creditClass = t.cls; this.ascUnlocked.push(t.cls);
    const C = CLASSES[t.cls];
    this.banner('CLASS UNLOCKED!', `${C.name} is now permanently yours`, TIER_COLORS[C.tier], 3.4);
    this.screenFlash(TIER_COLORS[C.tier], 0.5); AudioSys.play('evolve');
  },
  ascTrialHud() {
    const t = this.ascTrial; if (!t) return null;
    return { name: `Ascension Trial: ${CLASSES[t.cls].name}`, prog: `${t.waves} / ${t.need} ${this.journey ? 'floors' : 'waves'}`, frac: t.waves / t.need };
  },
});
