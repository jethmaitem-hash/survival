'use strict';
// =====================================================================
// ACHIEVEMENTS — checked against persistent stats & run results.
// =====================================================================
const ACHIEVEMENTS = [
  { id: 'first_blood', name: 'First Blood', desc: 'Defeat your first enemy.', icon: 'skull', test: (s) => s.totalKills >= 1, reward: { coins: 50 } },
  { id: 'slayer_1k', name: 'Monster Slayer', desc: 'Defeat 1,000 enemies in total.', icon: 'skull', test: (s) => s.totalKills >= 1000, reward: { coins: 500, sp: 1 } },
  { id: 'slayer_10k', name: 'Exterminator', desc: 'Defeat 10,000 enemies in total.', icon: 'skull', test: (s) => s.totalKills >= 10000, reward: { coins: 3000, sp: 2 } },
  { id: 'slayer_50k', name: 'Bane of Monsters', desc: 'Defeat 50,000 enemies in total.', icon: 'skull', test: (s) => s.totalKills >= 50000, reward: { coins: 10000, sp: 3 } },
  { id: 'wave5', name: 'Survivor', desc: 'Reach wave 5.', icon: 'trophy', test: (s) => s.bestWave >= 5, reward: { coins: 100 } },
  { id: 'wave10', name: 'Defender', desc: 'Reach wave 10.', icon: 'trophy', test: (s) => s.bestWave >= 10, reward: { coins: 300, sp: 1 } },
  { id: 'wave20', name: 'Veteran', desc: 'Reach wave 20.', icon: 'trophy', test: (s) => s.bestWave >= 20, reward: { coins: 1000, sp: 1 } },
  { id: 'wave30', name: 'Champion', desc: 'Reach wave 30.', icon: 'trophy', test: (s) => s.bestWave >= 30, reward: { coins: 3000, sp: 2 } },
  { id: 'wave50', name: 'Legend', desc: 'Reach wave 50.', icon: 'crown', test: (s) => s.bestWave >= 50, reward: { coins: 10000, sp: 3 } },
  { id: 'boss1', name: 'Boss Breaker', desc: 'Defeat a major boss.', icon: 'crown', test: (s) => s.totalBosses >= 1, reward: { coins: 500, sp: 1 } },
  { id: 'boss10', name: 'Kingslayer', desc: 'Defeat 10 major bosses.', icon: 'crown', test: (s) => s.totalBosses >= 10, reward: { coins: 4000, sp: 2 } },
  { id: 'allbosses', name: 'Conqueror', desc: 'Defeat all five bosses.', icon: 'crown', test: (s) => BOSS_ORDER.every((b) => (s.kills[b] || 0) > 0), reward: { coins: 5000, sp: 2 } },
  { id: 'dragonEvo', name: 'Dragonbane', desc: 'Defeat the evolved Elder Storm Dragon.', icon: 'scale', test: (s) => s.flags.dragonEvo, reward: { coins: 15000, sp: 3 } },
  { id: 'evolve1', name: 'Awakening', desc: 'Evolve to a Tier 2 class.', icon: 'skillpt', test: (s, d) => maxTier(d) >= 2, reward: { coins: 500 } },
  { id: 'evolve3', name: 'Ascendant', desc: 'Evolve to a Tier 3 class.', icon: 'skillpt', test: (s, d) => maxTier(d) >= 3, reward: { coins: 2000, sp: 1 } },
  { id: 'evolve4', name: 'Living Legend', desc: 'Evolve to a Tier 4 Legendary class.', icon: 'skillpt', test: (s, d) => maxTier(d) >= 4, reward: { coins: 8000, sp: 2 } },
  { id: 'evolve5', name: 'Mythical', desc: 'Evolve to a Tier 5 Mythical class.', icon: 'crown', test: (s, d) => maxTier(d) >= 5, reward: { coins: 30000, sp: 5 } },
  { id: 'level10', name: 'Seasoned', desc: 'Reach character level 10.', icon: 'xp', test: (s, d) => d.level >= 10, reward: { coins: 500 } },
  { id: 'level30', name: 'Hero', desc: 'Reach character level 30.', icon: 'xp', test: (s, d) => d.level >= 30, reward: { coins: 3000, sp: 2 } },
  { id: 'rich', name: 'Treasure Hunter', desc: 'Earn 50,000 coins in total.', icon: 'gold', test: (s) => s.totalCoins >= 50000, reward: { sp: 1 } },
  { id: 'legendary', name: 'Legendary Find', desc: 'Find a legendary item.', icon: 'rare', test: (s) => s.flags.legendary, reward: { coins: 1000 } },
  { id: 'evoweapon', name: 'Weapon Smith', desc: 'Evolve an armory weapon during a run.', icon: 'expl', test: (s) => s.flags.evoWeapon, reward: { coins: 1500, sp: 1 } },
  { id: 'challenge', name: 'Ten Minute Hero', desc: 'Win the Survival Challenge.', icon: 'clock', test: (s) => s.flags.challengeWin, reward: { coins: 3000, sp: 2 } },
  { id: 'bossrush5', name: 'Gauntlet', desc: 'Defeat 5 bosses in a single Boss Rush.', icon: 'crown', test: (s) => s.bestBossRush >= 5, reward: { coins: 5000, sp: 2 } },
  { id: 'mastery5', name: 'Weapon Master', desc: 'Reach mastery 5 with any weapon.', icon: 'atk', test: (s, d) => Object.values(d.mastery).some((m) => masteryLevel(m) >= 5), reward: { coins: 2000, sp: 1 } },
];
function maxTier(d) { return Math.max(...d.unlockedClasses.map((c) => CLASSES[c] ? CLASSES[c].tier : 1)); }
function masteryLevel(xp) { let l = 1; while (l < MAX_MASTERY && xp >= MASTERY_XP[l + 1]) l++; return l; }
