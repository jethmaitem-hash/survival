'use strict';
// =====================================================================
// DAILY HOOKS (build 16): a 7-day login calendar and 3 daily quests per hero.
// Quests count progress from finished runs; goals scale with the hero's best floor.
// =====================================================================
const DAILY_REWARDS = [
  { coins: 300 }, { coins: 500 }, { shard: 6 }, { coins: 900 }, { shard: 12 }, { core: 3 },
  { coins: 3000, core: 6, sp: 1, big: true },
];
const QUEST_POOL = [
  { id: 'kills', name: 'Monster Hunter', icon: '⚔️', text: (n) => `Defeat ${fmt(n)} enemies`, goal: [250, 500, 900], stat: 'kills', reward: { coins: 500 } },
  { id: 'floors', name: 'Climber', icon: '🏰', text: (n) => `Clear ${n} floors`, goal: [3, 6, 10], stat: 'floors', reward: { coins: 600 } },
  { id: 'guardian', name: 'Guardian Slayer', icon: '👑', text: () => 'Defeat a tower guardian', goal: [1, 1, 2], stat: 'bosses', reward: { core: 2 }, minBest: 8 },
  { id: 'level', name: 'Power Surge', icon: '⚡', text: (n) => `Reach level ${n} in one run`, goal: [10, 16, 22], stat: 'level', max: true, reward: { shard: 8 } },
  { id: 'coins', name: 'Treasure Seeker', icon: '💰', text: (n) => `Collect ${fmt(n)} coins in runs`, goal: [800, 1600, 3200], stat: 'coins', reward: { shard: 8 } },
  { id: 'runs', name: 'Into the Tower', icon: '🚪', text: (n) => `Play ${n} runs`, goal: [2, 2, 3], stat: 'runs', reward: { coins: 400 } },
  { id: 'ascend', name: 'Ascendant', icon: '✦', text: () => 'Ascend to a new class during a run', goal: [1, 1, 1], stat: 'ascend', reward: { core: 2, shard: 5 }, minBest: 6 },
  { id: 'time', name: 'Survivor', icon: '⏳', text: (n) => `Survive ${n} minutes in total`, goal: [8, 12, 18], stat: 'minutes', reward: { coins: 500 } },
];
const QUEST_BONUS = { coins: 1000, core: 2 };

const Daily = {
  dayKey(offset = 0) { const d = new Date(Date.now() + offset * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; },
  state() {
    const d = Save.data;
    const D = d.daily || (d.daily = { last: '', streak: 0, qDate: '', quests: [], bonus: false });
    if (D.qDate !== this.dayKey()) this.rollQuests(D);
    return D;
  },
  // three different quests, picked from today's date and the hero, with goals scaled to progress
  rollQuests(D) {
    const d = Save.data, best = ((d.tower || {}).best) || 0, tier = best < 10 ? 0 : best < 40 ? 1 : 2;
    let seed = 0; const key = this.dayKey() + ((d.hero && d.hero.name) || '');
    for (let i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) >>> 0;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
    const pool = QUEST_POOL.filter((q) => !q.minBest || best >= q.minBest);
    D.quests = [];
    while (D.quests.length < 3 && pool.length) { const q = pool.splice(Math.floor(rnd() * pool.length), 1)[0]; D.quests.push({ id: q.id, goal: q.goal[Math.min(tier, q.goal.length - 1)], prog: 0, claimed: false }); }
    D.qDate = this.dayKey(); D.bonus = false;
  },
  canClaim() { return this.state().last !== this.dayKey(); },
  // the calendar day the next claim gives (a missed day restarts the week)
  nextDay() { const D = this.state(); return D.last === this.dayKey(-1) ? (D.streak % 7) + 1 : 1; },
  claim() {
    if (!this.canClaim()) return null;
    const D = this.state(), n = this.nextDay(), r = DAILY_REWARDS[n - 1];
    D.streak = n; D.last = this.dayKey(); this.give(r); Save.save();
    return { day: n, reward: r };
  },
  give(r) { const d = Save.data; for (const k in r) { if (k === 'coins') d.coins += r[k]; else if (k === 'sp') d.sp += r[k]; else if (MAT_NAMES[k]) d.mats[k] = (d.mats[k] || 0) + r[k]; } },
  rewardText(r) { return Object.entries(r).filter(([k]) => k !== 'big').map(([k, v]) => `+${fmt(v)} ${k === 'coins' ? 'coins' : k === 'sp' ? 'talent point' + (v > 1 ? 's' : '') : MAT_NAMES[k]}`).join(' · '); },
  def(id) { return QUEST_POOL.find((q) => q.id === id); },
  // count a finished run; returns the quests it completed
  record(g) {
    const D = this.state(), p = g.player || {};
    const run = { kills: g.kills || 0, floors: Math.max(0, (g.wave || 1) - (g.startFloor || 1)), bosses: g.bossKills || 0, level: p.level || 1, coins: Math.floor(g.coins || 0), runs: 1, ascend: (g.ascPath || []).length ? 1 : 0, minutes: (g.time || 0) / 60 };
    const done = [];
    for (const q of D.quests) {
      const Q = this.def(q.id); if (!Q || q.prog >= q.goal) continue;
      q.prog = Q.max ? Math.max(q.prog, run[Q.stat]) : q.prog + run[Q.stat];
      q.prog = Math.min(q.goal, Math.round(q.prog * 10) / 10);
      if (q.prog >= q.goal) done.push(Q);
    }
    return done;
  },
  questsReady() { return this.state().quests.filter((q) => q.prog >= q.goal && !q.claimed).length + (this.bonusReady() ? 1 : 0); },
  bonusReady() { const D = this.state(); return !D.bonus && D.quests.length > 0 && D.quests.every((q) => q.claimed); },
  claimQuest(i) { const q = this.state().quests[i]; if (!q || q.claimed || q.prog < q.goal) return null; q.claimed = true; const r = this.def(q.id).reward; this.give(r); Save.save(); return r; },
  claimBonus() { if (!this.bonusReady()) return null; this.state().bonus = true; this.give(QUEST_BONUS); Save.save(); return QUEST_BONUS; },
  timeLeft() { const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1); const s = Math.max(0, (m - n) / 1000 | 0); return `${Math.floor(s / 3600)}h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}m`; },
};
