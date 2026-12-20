'use strict';
// =====================================================================
// THE HOLLOW TOWER — Endless mode is a 1000-floor climb. Every floor is
// its own stage: slay enough foes to reveal the stairway up. The tower is
// built in 10-floor sections themed after six lands that repeat (stronger
// each time) on the way up. A guardian holds every 10th floor, and the
// Hollow King waits at the very top, on floor 1000.
// =====================================================================
const REGIONS = [
  { id: 'fields', arena: 'grassland', name: 'The Verdant Fields', boss: 'golem', color: '#8ee060',
    ids: ['slime', 'zombie', 'goblin', 'skeleton', 'orc', 'bat'], mod: 'swift',
    line: 'The road from the Last Stand runs through old farmland. Something huge sleeps under the hills.' },
  { id: 'forest', arena: 'forest', name: 'The Whispering Forest', boss: 'spiderqueen', color: '#b080ff',
    ids: ['stalker', 'venom', 'bat', 'darkmage', 'voidm', 'goblin'], mod: 'vampiric',
    line: 'Silk hangs between the trees. Every shadow here has teeth.' },
  { id: 'ashen', arena: 'ashen', name: 'The Ashen Wastes', boss: 'demonlord', color: '#ff7040',
    ids: ['exploder', 'firedemon', 'darkmage', 'orc', 'imp'], mod: 'burning',
    line: 'The earth itself is burning. The Demon Lord\'s forges never sleep.' },
  { id: 'frost', arena: 'frost', name: 'The Frozen Peaks', boss: 'lich', color: '#90e8ff',
    ids: ['icebeast', 'skeleton', 'reaper', 'necro', 'zombie'], mod: 'frozen',
    line: 'Every soldier who froze on these slopes still marches for the Lich King.' },
  { id: 'citadel', arena: 'ruins', name: 'The Fallen Citadel', boss: 'dragon', color: '#e0c080',
    ids: ['darkknight', 'skeleton', 'orc', 'reaper', 'darkmage'], mod: 'enlarged',
    line: 'The old capital. Its knights serve the dragon now, and the sky is full of fire.' },
  { id: 'throne', arena: 'void', name: 'The Hollow Throne', boss: 'hollowking', color: '#d060ff',
    ids: ['voidm', 'stalker', 'reaper', 'darkknight', 'necro', 'firedemon'], mod: 'shielded',
    line: 'Beyond the last gate there is no ground, only the King\'s hunger.' },
];
const REGION_WAVES = 10, TOWER_FLOORS = 1000;
// section (land) index 0..5 and loop number for a floor; the last section is always the Throne
function regionOf(w) {
  w = Math.max(1, w);
  const n = Math.floor((w - 1) / REGION_WAVES), loop = Math.floor(n / REGIONS.length);
  const idx = w > TOWER_FLOORS - REGION_WAVES ? REGIONS.length - 1 : n % REGIONS.length;
  return { idx, loop, R: REGIONS[idx], section: n + 1 };
}
// kills needed to clear a regular floor
function floorNeed(w) { return Math.min(160, Math.round(26 + w * 2)); }
// guardian of a 10th floor: the land's guardian; the Throne sections (until the top) send
// a past guardian back, and floor 1000 is the Hollow King himself
function floorGuardian(w) {
  const r = regionOf(w);
  if (w >= TOWER_FLOORS) return { id: 'hollowking', slot: 5, cycle: r.loop, evo: false };
  // floors 10-50: the five story guardians; every guardian floor after that has its own unique boss
  if (w <= 50) return { id: r.R.boss, slot: r.idx, cycle: 0, evo: r.idx >= 2 };
  return { id: guardianFor(w).id, slot: 5, cycle: r.loop, evo: true };
}
function towerData() {
  const d = Save.data; d.tower = d.tower || {};
  const t = d.tower; t.best = t.best || 0; t.checkpoint = t.checkpoint || 1;
  return t;
}
