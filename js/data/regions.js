'use strict';
// =====================================================================
// THE HOLLOW TOWER — Endless mode is a 300-floor climb. Every floor is
// its own stage: slay enough foes to reveal the stairway up. The tower is
// built in 10-floor sections themed after six lands that repeat (stronger
// each time) on the way up. A guardian holds every 10th floor, and the
// Hollow King waits at the very top, on floor 300.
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
const REGION_WAVES = 10, TOWER_FLOORS = 300;
// section (land) index 0..5 and loop number for a floor; the last section is always the Throne
// build 28: no more repeats. Sections 1-6 are the six story lands, 7-29 the upper lands (js/data/lands.js),
// and the 30th is the Hollow Throne again for the finale. `loop` only grows the difficulty now.
function allLands() { return allLands.c || (allLands.c = REGIONS.concat(typeof UPPER_LANDS !== 'undefined' ? UPPER_LANDS : [])); }
function regionOf(w) {
  w = Math.max(1, w);
  const n = Math.floor((w - 1) / REGION_WAVES), loop = Math.floor(n / REGIONS.length), L = allLands();
  const idx = w > TOWER_FLOORS - REGION_WAVES ? REGIONS.length - 1 : Math.min(n, L.length - 1);
  return { idx, loop, R: L[idx], section: n + 1 };
}
// ---------------------------------------------------------------------
// FLOOR PLANS — every floor of a section is its own place on the road up:
// a named location, a map layout, a floor type and a time of day (each
// section runs from dawn on its first floor to night at its guardian).
// Plans are fixed per floor number, so a retried floor looks the same.
// ---------------------------------------------------------------------
const REGION_PLACES = {
  fields: ['Old Farmstead', 'Mill Crossing', 'Scarecrow Rows', 'Bandit Camp', 'Flooded Meadow', "Shepherd's Ruins", 'Standing Stones', 'Burned Village', 'Barrow Hills', "Golem's Barrow"],
  forest: ['Forest Edge', "Hunter's Lodge", 'Mossy Ruins', 'Silk Thicket', 'Witch Pond', 'Fallen Oak', 'Spider Hollow', 'Moonlit Glade', 'Webbed Shrine', "The Queen's Nest"],
  ashen: ['Cinder Road', 'Slag Fields', 'Broken Forge', 'Lava Crossing', 'Bone Dunes', 'Imp Warrens', 'Obsidian Gate', 'Ember Shrine', 'Smoking Pits', 'The Demon Forge'],
  frost: ['Snowbound Pass', 'Frozen Camp', 'Ice Cave Mouth', 'Glacier Bridge', "Soldiers' Grave", 'Whiteout Ridge', 'Rime Chapel', 'Crystal Hollow', 'The Death March', "The Lich's Throne"],
  citadel: ['Outer Gate', 'Market Ruins', 'Burned Barracks', 'Cathedral Steps', "Knights' Graves", 'Royal Gardens', 'Inner Wall', 'Dragon Scars', 'Throne Road', "The Dragon's Roost"],
  throne: ['Edge of Nothing', 'Floating Stairs', 'Mirror Hall', 'Shattered Sky', 'Hungering Dark', 'Echo Chamber', 'Starless Bridge', 'Crown Vault', 'The Last Gate', 'The Hollow Throne'],
};
// map layouts: how the floor is built and where the stairway waits
const FLOOR_LAYOUTS = {
  road: { name: 'Road', hint: 'Follow the road east: the stairway waits at its end' },
  open: { name: 'Open ground', hint: 'The stairway is marked on your map' },
  grove: { name: 'Thickets', hint: 'Paths wind between thickets toward the stairway' },
  ruins: { name: 'Ruins', hint: 'Broken walls hide the way: follow the marker' },
  clearing: { name: 'Clearing', hint: 'A wide clearing: the stairway lies at its edge' },
  arena: { name: 'Arena', hint: '' },
};
// floor types: what the floor asks of you
const FLOOR_KINDS = {
  battle: { name: 'Battle', need: 1, pop: 1, rate: 1, hp: 1, elite: 0, color: '#ffd84a', desc: 'Defeat the army, then the Floor Captain' },
  elite: { name: 'Elite Hunt', need: 0.6, pop: 0.6, rate: 0.7, hp: 1, elite: 0.3, color: '#ff9040', desc: 'A smaller army full of elites. Elites count triple' },
  horde: { name: 'Horde', need: 1.4, pop: 1.5, rate: 1.7, hp: 0.65, elite: 0, color: '#ff5060', desc: 'A huge army of weaker foes. Keep moving' },
  guardian: { name: 'Guardian', need: 0, pop: 0, rate: 0, hp: 1, elite: 0, color: '#ff3030', desc: 'Defeat the guardian' },
};
function floorHash(w) { let h = (w * 2654435761) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; return h >>> 0; }
function floorPlan(w) {
  w = Math.max(1, w);
  const r = regionOf(w), i = (w - 1) % REGION_WAVES, h = floorHash(w);
  const place = (REGION_PLACES[r.R.id] || [])[i] || r.R.name;
  if (w % REGION_WAVES === 0) return { w, i, place, layout: 'arena', kind: 'guardian', dark: 0.36, R: r.R };
  // the first floor of every section is the road into the new land
  // each section shuffles its own order of layouts, so neighbouring floors never look alike
  // the road leads into the land (1st floor) and through its heart (6th floor)
  const order = ['open', 'grove', 'ruins', 'clearing'].map((k, j) => [k, floorHash(r.section * 7 + j)]).sort((x, y) => x[1] - y[1]).map((x) => x[0]);
  const layout = i === 0 || i === 5 ? 'road' : order[(i - 1 - (i > 5 ? 1 : 0)) % order.length];
  // floors 1-3 teach the basics; then about 1 in 4 floors is an Elite Hunt and 1 in 5 a Horde, never twice in a row
  let kind = 'battle';
  if (w > 3) { const k = (h >>> 8) % 100; kind = k < 25 ? 'elite' : k < 45 ? 'horde' : 'battle'; if (kind !== 'battle' && w > 4 && floorPlanKind(w - 1) === kind) kind = 'battle'; }
  return { w, i, place, layout, kind, dark: 0.02 + i * 0.035, R: r.R };
}
function floorPlanKind(w) { if (w % REGION_WAVES === 0 || w <= 3) return w % REGION_WAVES === 0 ? 'guardian' : 'battle'; const k = (floorHash(w) >>> 8) % 100; return k < 25 ? 'elite' : k < 45 ? 'horde' : 'battle'; }
// kills needed to clear a regular floor: grows quickly early, then levels off (26 on floor 1, ~40 on 10,
// ~60 on 50, capped at 80) so high floors stay brisk; the floor type scales it. Elites count 3, champions 5.
function floorBaseNeed(w) { return Math.min(110, Math.round(34 + 12 * Math.log2(1 + w / 3))); } // build 29: bigger armies
function floorNeed(w) { const K = FLOOR_KINDS[floorPlan(w).kind]; return Math.max(8, Math.round(floorBaseNeed(w) * K.need)); }
// guardian of a 10th floor: the land's guardian; the Throne sections (until the top) send
// a past guardian back, and floor 300 is the Hollow King himself
function floorGuardian(w) {
  const r = regionOf(w);
  if (w >= TOWER_FLOORS) return { id: 'hollowking', slot: 5, cycle: r.loop, evo: false };
  // floors 10-50: the five story guardians; every guardian floor after that has its own unique boss
  if (w <= 50) return { id: r.R.boss, slot: r.idx, cycle: 0, evo: r.idx >= 2 };
  return { id: guardianFor(w).id, slot: 5, cycle: r.loop, evo: true };
}
function towerData() {
  const d = Save.data; d.tower = d.tower || {};
  const t = d.tower; t.best = Math.min(TOWER_FLOORS, t.best || 0); t.checkpoint = clamp(t.checkpoint || 1, 1, TOWER_FLOORS);
  return t;
}
