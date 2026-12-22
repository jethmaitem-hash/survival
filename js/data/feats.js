'use strict';
// =====================================================================
// LATE-RUN UPGRADES (build 24). A run used to show only 21–32 different offers, and almost nothing new
// after run level 25. Two new pools keep later level-ups fresh:
//  · Feats (from run level 30): strong one-time upgrades open to every class line
//  · Awakenings (from run level 44, after the last ascension): change how your skill and ultimate work
// =====================================================================
const FEAT_LEVEL = 30, AWAKEN_LEVEL = 44;
const feat = (id, name, icon, text, fx) => Object.assign({ id, arch: null, path: 'feat', tier: 'feat', feat: true, name, icon, max: 1, text }, fx);
const awk = (id, name, icon, text, fx) => Object.assign({ id, arch: null, path: 'awaken', tier: 'awaken', awaken: true, name, icon, max: 1, text }, fx);
const FEAT_CARDS = [
  feat('ft_phoenix', 'Phoenix Feather', 'heal', 'Return from death once more this run', { flagsAdd: { revive: 1 } }),
  feat('ft_giant', "Giant's Blood", 'hp', '+25% max HP · +15 armor', { mods: { hpPct: 0.25, armor: 15 } }),
  feat('ft_glass', 'Glass Cannon', 'atk', '+40% damage · −12% max HP', { mods: { atkPct: 0.4, hpPct: -0.12 } }),
  feat('ft_tempo', 'Battle Rhythm', 'atkSpd', '+20% attack speed · +10% move speed', { mods: { atkSpd: 0.2, speedPct: 0.1 } }),
  feat('ft_exec', 'Executioner', 'crit', '+40% damage to foes below 50% HP', { mods: { execute: 0.4 } }),
  feat('ft_slayer', 'Giant Slayer', 'atk', '+40% damage to elites and bosses', { flagsAdd: { eliteBonus: 0.4 } }),
  feat('ft_vamp', 'Vampiric Pact', 'lifesteal', '+5% life steal', { mods: { lifesteal: 0.05 } }),
  feat('ft_bulwark', 'Bulwark', 'shield', '+8% damage reduction · reflect 30% of melee damage', { mods: { dr: 0.08, thorns: 0.3 } }),
  feat('ft_storm', 'Stormborn', 'ability', '10% chance on hit to call a lightning strike', { flagsAdd: { strikeChance: 0.1 } }),
  feat('ft_deadeye', 'Deadeye', 'crit', '+10% crit chance · +40% critical damage', { mods: { crit: 0.1, critDmg: 0.4 } }),
  feat('ft_sage', 'Sage', 'ability', '−15% skill cooldown · +20% skill damage', { mods: { cdr: 0.15, abilityDmg: 0.2 } }),
  feat('ft_reach', 'Wide Reach', 'area', '+20% area of effect', { mods: { area: 0.2 } }),
  feat('ft_fortune', 'Fortune', 'gold', '+60% pickup range · +15% XP', { mods: { pickupPct: 0.6, xpMult: 0.15 } }),
  feat('ft_iron', 'Iron Will', 'hp', '+6 HP per second', { mods: { regen: 6 } }),
];
const AWAKEN_CARDS = [
  awk('aw_echo', 'Ultimate Echo', 'ability', 'Your ultimate strikes again 1s later at 50% power', { flagsSet: { ultEcho: 0.5 } }),
  awk('aw_over', 'Overcharge', 'ability', 'Ultimate: +50% damage and +25% area', { mods: { ultDmg: 0.5, ultArea: 0.25 } }),
  awk('aw_soul', 'Quickened Soul', 'ability', 'Ultimate charges 50% faster', { mods: { ultCharge: 0.5 } }),
  awk('aw_twin', 'Twin Skill', 'ability', 'Skill: −30% cooldown and +30% damage', { mods: { abilityCdr: 0.3, abilityDmg: 0.3 } }),
  awk('aw_surge', 'Skill Surge', 'ability', 'Every skill cast charges 12% of your ultimate', { flagsAdd: { skillUlt: 12 } }),
  awk('aw_aftershock', 'Aftershock', 'area', 'Your skill strikes again 0.6s later at 40% power', { flagsSet: { skillEcho: 0.4 } }),
];
for (const c of FEAT_CARDS.concat(AWAKEN_CARDS)) CARD_BY_ID[c.id] = c;
