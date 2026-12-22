'use strict';
// =====================================================================
// IN-RUN PICKUPS. (Level-up upgrades are class-unique: see data/classKit.js.)
// =====================================================================
// In-run pickups ("consumable equipment")
const PICKUPS = {
  potion: { name: 'Health Potion', desc: 'Restores 30% HP' },
  shieldorb: { name: 'Shield Orb', desc: 'Grants a 40% max HP shield' },
  dmgboost: { name: 'Damage Boost', desc: '+50% damage for 10s' },
  speedboost: { name: 'Speed Boost', desc: '+40% move speed for 10s' },
  magnet: { name: 'Magnet', desc: 'Pulls in all XP orbs' },
  bomb: { name: 'Bomb', desc: 'Damages all enemies on screen' },
  invuln: { name: 'Invincibility', desc: 'Invulnerable for 6s' },
  ultorb: { name: 'Ability Crystal', desc: 'Resets your ability cooldown and charges your ultimate by 25%' },
  goldchest: { name: 'Stage Chest', desc: 'Floor cleared: coins and a free upgrade' },
  legendchest: { name: 'Legendary Stage Chest', desc: 'Every 5th floor: equipment, coins and a legendary upgrade' },
  bosschest: { name: 'Boss Chest', desc: 'Boss rewards' },
};
