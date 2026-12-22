'use strict';
// =====================================================================
// THE UPPER TOWER (build 28). The tower used to repeat its six lands from floor 61 ("Ascent 2").
// Now every 10-floor section from 61 to 290 is a land of its own: its own ground and props
// (a new ARENAS palette), enemy mix, signature modifier, intro line and ten place names.
// The Hollow Throne still closes the climb (floors 291-300).
// =====================================================================
const AR = (name, base, dark, light, accent, dirt, props, extra) => Object.assign({ name, base, dark, light, accent, dirt, props, desc: name }, extra);
Object.assign(ARENAS, {
  mire: AR('Sunken Mire', '#4a5a3a', '#384630', '#5e6e48', ['#a0c060', '#607040', '#c0d080'], '#3a3020', { deadtree: 30, tree: 12, rock: 14, bush: 50, torch: 8, statue: 3 }, { dark0: 0.08 }),
  dunes: AR('Glass Dunes', '#d8b878', '#c09a5c', '#ecd29a', ['#fff0c0', '#e0a050', '#c08040'], '#b08850', { rock: 34, pillar: 14, statue: 8, deadtree: 10, wall: 6, torch: 10 }, { noDecor: true, dark0: -0.05 }),
  autumn: AR('Ember Woods', '#8a6a34', '#6e5228', '#a68244', ['#ff9030', '#e05020', '#ffd060', '#c03020'], '#5a4020', { tree: 46, deadtree: 14, rock: 14, bush: 36, torch: 10 }),
  crystal: AR('Crystal Caverns', '#3a4a6a', '#2c3854', '#4c5e84', ['#80f0ff', '#c0a0ff', '#ffffff'], '#6080c0', { crystal: 40, rock: 26, pillar: 10, torch: 12 }, { stone: true, moss: '#60e0ff', noDecor: true, dark0: 0.14 }),
  crimson: AR('Crimson Barrens', '#6a3036', '#50222a', '#843e44', ['#ff4050', '#ff8060', '#c02030'], '#a02028', { deadtree: 28, rock: 26, statue: 6, pillar: 8, torch: 16 }, { noDecor: true, dark0: 0.1 }),
  jungle: AR('Serpent Jungle', '#2e6a36', '#22522a', '#3e8446', ['#f0e040', '#ff6090', '#60e0a0', '#ffffff'], '#4a3a20', { tree: 80, bush: 70, rock: 12, statue: 6, pillar: 6, torch: 8 }, { dark0: 0.1 }),
  tundra: AR('Pale Tundra', '#a8b8b0', '#8a9c94', '#c6d4cc', ['#ffffff', '#c0e0d0'], '#788a80', { snowtree: 18, rock: 30, deadtree: 12, pillar: 6, torch: 8 }, { noDecor: true }),
  basalt: AR('Basalt Steps', '#2e2c30', '#1e1c22', '#423e44', ['#ff7030', '#ffb060'], '#ff5a20', { rock: 40, pillar: 16, wall: 10, statue: 6, torch: 22 }, { lava: true, stone: true, noDecor: true, dark0: 0.12 }),
  orchard: AR('Moonlit Orchard', '#4c6a50', '#3a5640', '#5e8262', ['#f0f0ff', '#c0a0ff', '#ffd0f0'], '#4a4030', { tree: 40, bush: 44, statue: 8, wall: 6, torch: 14, rock: 10 }, { dark0: 0.16 }),
  marble: AR('Sky Gardens', '#b8b4c4', '#9c98aa', '#d4d0de', ['#80c0ff', '#ffffff', '#ffd080', '#80e0a0'], '#8a86a0', { pillar: 34, statue: 16, wall: 12, bush: 24, tree: 10, torch: 16 }, { stone: true, moss: '#90e0a0' }),
  bone: AR('Ossuary Fields', '#8a8470', '#6e6a58', '#a6a088', ['#f0ecd8', '#c0b8a0'], '#5a5440', { deadtree: 24, statue: 12, pillar: 14, rock: 18, wall: 8, torch: 16 }, { noDecor: true, dark0: 0.08 }),
  coral: AR('Drowned Reef', '#2e6a78', '#22525e', '#3e8494', ['#ff8070', '#ffd060', '#80fff0', '#ff60c0'], '#2a4a50', { crystal: 30, rock: 30, pillar: 10, bush: 30, statue: 4 }, { stone: true, moss: '#60ffd0', noDecor: true, dark0: 0.1 }),
  storm: AR('Thunder Heights', '#4a4e5e', '#383c4a', '#5e6274', ['#a0c0ff', '#ffffff', '#ffe060'], '#30344a', { rock: 36, pillar: 18, crystal: 12, deadtree: 10, torch: 12, wall: 6 }, { stone: true, noDecor: true, dark0: 0.14 }),
  gold: AR('Gilded Halls', '#8a7440', '#6e5c30', '#a68c54', ['#ffe080', '#fff0c0', '#c09040'], '#5a4a26', { pillar: 32, statue: 18, wall: 18, torch: 28, crystal: 6 }, { stone: true, moss: '#ffd060', noDecor: true }),
  fungal: AR('Spore Hollows', '#4a3a5a', '#382c46', '#5e4a72', ['#c0ff60', '#ff80ff', '#60ffe0'], '#3a2a40', { tree: 20, bush: 50, crystal: 16, rock: 18, deadtree: 10 }, { dark0: 0.12 }),
  rift: AR('Shattered Rift', '#3a2e3e', '#281e2c', '#4e3e54', ['#ff60a0', '#a060ff', '#60a0ff'], '#702060', { crystal: 30, pillar: 18, rock: 24, wall: 10, torch: 12 }, { stone: true, moss: '#ff60c0', noDecor: true, dark0: 0.18 }),
});
const L = (id, arena, name, color, ids, mod, line, places) => ({ id, arena, name, color, ids, mod, line, places, upper: true });
// sections 7..29 (floors 61-290), in climbing order
const UPPER_LANDS = [
  L('mire', 'mire', 'The Sunken Mire', '#a0c060', ['zombie', 'venom', 'slime', 'necro', 'bat'], 'toxic', 'Above the Throne\'s first gate the tower floods. Something drowned keeps the dead moving.',
    ['Reed Landing', 'Drowned Chapel', 'Bog Lanterns', 'Leech Pools', 'Sunken Village', 'Rotting Causeway', 'Hag\'s Hut', 'Willow Graves', 'The Black Water', 'The Drowned Altar']),
  L('dunes', 'dunes', 'The Glass Dunes', '#ffd080', ['goblin', 'orc', 'exploder', 'imp', 'stalker'], 'swift', 'Lightning struck the sand so often it turned to glass. Raiders ride the storms.',
    ['Shimmer Road', 'Glass Garden', 'Raider Camp', 'Buried Obelisk', 'Sandglass Bazaar', 'Scorpion Ridge', 'Mirage Oasis', 'Sunken Sphinx', 'The Storm Wall', 'The Glass Throne']),
  L('autumn', 'autumn', 'The Ember Woods', '#ff9030', ['stalker', 'orc', 'firedemon', 'goblin', 'bat'], 'burning', 'A forest caught forever in its last autumn. The leaves are embers that never cool.',
    ['Falling Leaf Path', 'Charcoal Camp', 'Ember Creek', 'Hollow Elm', 'Harvest Shrine', 'Smoke Clearing', 'Woodcutter\'s End', 'Cinder Glade', 'The Burning Oak', 'The Ashen Grove']),
  L('crystal', 'crystal', 'The Crystal Caverns', '#80f0ff', ['icebeast', 'voidm', 'darkmage', 'skeleton', 'bat'], 'shielded', 'The tower\'s roots shine here. Every crystal hums with a stolen soul.',
    ['Glowing Mouth', 'Prism Hall', 'Miner\'s Rest', 'Singing Shafts', 'Geode Lake', 'Shard Bridge', 'Echo Vault', 'Lattice Maze', 'The Heartstone', 'The Crystal Core']),
  L('crimson', 'crimson', 'The Crimson Barrens', '#ff4050', ['firedemon', 'reaper', 'orc', 'imp', 'darkknight'], 'vampiric', 'A battlefield so old the ground drank the blood of both armies, and grew thirsty.',
    ['Blood Road', 'Rusted Banners', 'Bone Trenches', 'War Camp', 'Red Fields', 'Siege Ruins', 'Crow Hill', 'The Last Charge', 'Field of Spears', 'The Crimson Crown']),
  L('jungle', 'jungle', 'The Serpent Jungle', '#60e0a0', ['venom', 'stalker', 'bat', 'goblin', 'darkmage'], 'toxic', 'Vines swallowed a temple city whole. The serpent priests still pray in the dark.',
    ['Vine Gate', 'Serpent Steps', 'Overgrown Plaza', 'Fang Falls', 'Idol Garden', 'Rotting Canopy', 'Priest Quarters', 'Jade Pools', 'The Coiled Temple', 'The Serpent Altar']),
  L('tundra', 'tundra', 'The Pale Tundra', '#c0e0d0', ['icebeast', 'zombie', 'skeleton', 'reaper', 'bat'], 'frozen', 'No snow falls here, only a cold so deep it stops the heart. The wind remembers names.',
    ['White Silence', 'Frozen Herd', 'Antler Cairns', 'Lost Caravan', 'Wind Hollow', 'Grey Lake', 'Ice Totems', 'Hunter\'s Grave', 'The Endless White', 'The Frost Cairn']),
  L('basalt', 'basalt', 'The Basalt Steps', '#ff7030', ['firedemon', 'exploder', 'darkknight', 'imp', 'whelp'], 'burning', 'Stairs of black stone climb a mountain of fire. Dragons nest in the vents.',
    ['Obsidian Stair', 'Vent Fields', 'Whelp Nests', 'Forge Ruins', 'Magma Falls', 'Black Bridge', 'Cinder Cloister', 'Dragon\'s Breath', 'The Molten Gate', 'The Caldera']),
  L('orchard', 'orchard', 'The Moonlit Orchard', '#d0c0ff', ['reaper', 'darkmage', 'stalker', 'necro', 'bat'], 'vampiric', 'A garden that only exists at night. Its fruit grants dreams, and its keepers never wake.',
    ['Silver Gate', 'Dreaming Rows', 'Moon Well', 'Lantern Walk', 'Sleeping Gardener', 'Mist Arbor', 'Pale Blossoms', 'Night Market', 'The Dream Tree', 'The Moon Garden']),
  L('marble', 'marble', 'The Sky Gardens', '#80c0ff', ['darkknight', 'whelp', 'darkmage', 'skeleton', 'voidm'], 'enlarged', 'Terraces float above the clouds, built for a king who wanted to look down on the gods.',
    ['Cloud Terrace', 'Hanging Fountains', 'Statue Walk', 'Wind Harps', 'Royal Aviary', 'Marble Bridge', 'Sun Court', 'Fallen Colonnade', 'The High Balcony', 'The Sky Throne']),
  L('bone', 'bone', 'The Ossuary Fields', '#f0ecd8', ['skeleton', 'necro', 'zombie', 'reaper', 'darkknight'], 'shielded', 'Every soldier who ever fell in the tower is buried here, and every one of them is restless.',
    ['Skull Road', 'Charnel House', 'Bone Orchard', 'Gravedigger\'s Camp', 'Rib Arches', 'Tomb Rows', 'Weeping Chapel', 'Catacomb Mouth', 'The Bone Choir', 'The Ossuary']),
  L('coral', 'coral', 'The Drowned Reef', '#80fff0', ['venom', 'slime', 'voidm', 'darkmage', 'icebeast'], 'frozen', 'An ocean once filled this floor of the tower. It drained, but the reef kept growing.',
    ['Tide Pools', 'Shipwreck Ridge', 'Coral Arches', 'Pearl Beds', 'Kelp Forest', 'Siren Rocks', 'Sunken Lighthouse', 'Abyss Edge', 'The Leviathan\'s Bones', 'The Coral Throne']),
  L('storm', 'storm', 'The Thunder Heights', '#a0c0ff', ['whelp', 'bat', 'darkmage', 'darkknight', 'exploder'], 'swift', 'Mountains where storms are born. The lightning here strikes the same place twice, on purpose.',
    ['Storm Road', 'Rod Fields', 'Thunder Shrine', 'Eagle Cliffs', 'Static Plains', 'Broken Tower', 'Cloud Pass', 'Conductor Peak', 'The Eye of the Storm', 'The Thunder Crown']),
  L('gold', 'gold', 'The Gilded Halls', '#ffe080', ['darkknight', 'goblin', 'exploder', 'orc', 'darkmage'], 'enlarged', 'A vault of every treasure the tower ever stole. Its guards were paid in gold and never left.',
    ['Coin Steps', 'Counting House', 'Guard Barracks', 'Jewel Gallery', 'Golden Fountain', 'Tax Office', 'Throne Antechamber', 'Treasury Doors', 'The Hoard', 'The Golden Vault']),
  L('fungal', 'fungal', 'The Spore Hollows', '#c0ff60', ['venom', 'slime', 'exploder', 'icebeast', 'imp'], 'toxic', 'Giant mushrooms breathe glowing spores. Whatever breathes them in becomes part of the colony.',
    ['Glowcap Path', 'Spore Fields', 'Mycelium Web', 'Sporeling Nursery', 'Rot Garden', 'Puffball Hill', 'Infected Camp', 'Hive Mind', 'The Mother Cap', 'The Spore Heart']),
  L('rift', 'rift', 'The Shattered Rift', '#ff60a0', ['voidm', 'stalker', 'darkmage', 'reaper', 'imp'], 'vampiric', 'Here the tower cracked and other worlds leak through. Gravity is a suggestion.',
    ['Broken Horizon', 'Falling Rocks', 'Mirror Shards', 'Upside Lake', 'Torn Sky', 'Echo Fields', 'Fracture Bridge', 'The Seam', 'The Wound', 'The Rift Heart']),
  // the last lands rebuild old ground with new palettes
  L('deepforest', 'jungle', 'The Elder Wilds', '#a0ff80', ['stalker', 'venom', 'whelp', 'darkmage', 'orc'], 'swift', 'The oldest forest in the world grew here first, then the tower grew around it.',
    ['Elder Gate', 'Root Cathedral', 'Antler Grove', 'Druid Ring', 'Giant\'s Stump', 'Amber Hollow', 'Wolf Trail', 'Mossheart', 'The World Tree', 'The Elder Throne']),
  L('ashfall', 'crimson', 'The Ashfall Front', '#ff8060', ['darkknight', 'firedemon', 'orc', 'exploder', 'reaper'], 'burning', 'The Hollow King\'s armies muster here. Every floor is a fortified camp.',
    ['Picket Line', 'Siege Engines', 'Ash Barricade', 'Officers\' Tents', 'Burning Depot', 'Watch Towers', 'Trench Maze', 'War Banner Hill', 'The Command Post', 'The Warlord\'s Keep']),
  L('glacier', 'tundra', 'The Last Glacier', '#a0e0ff', ['icebeast', 'reaper', 'whelp', 'darkmage', 'skeleton'], 'frozen', 'A river of ice crawling up the tower, carrying the frozen armies of a hundred kings.',
    ['Ice Fall', 'Frozen Armies', 'Crevasse Run', 'Blue Halls', 'Rime Bridge', 'Glacier Mouth', 'Frozen Kings', 'Shiver Peak', 'The Ice Heart', 'The Glacier Crown']),
  L('starfall', 'crystal', 'The Starfall Basin', '#ffe0ff', ['voidm', 'darkmage', 'reaper', 'whelp', 'icebeast'], 'shielded', 'Stars fell into this basin and kept burning. Their light draws things from the void.',
    ['Crater Rim', 'Star Glass', 'Comet Trail', 'Meteor Garden', 'Astral Pools', 'Fallen Star', 'Night Forge', 'Constellation Road', 'The Burning Star', 'The Star Well']),
  L('necropolis', 'bone', 'The Necropolis', '#80ff90', ['necro', 'reaper', 'skeleton', 'darkknight', 'darkmage'], 'vampiric', 'A city built for the dead, ruled by the dead, defended by the dead.',
    ['Mourners\' Gate', 'Crypt Streets', 'Embalmers\' Row', 'Mausoleum Square', 'Death Bell Tower', 'Undying Market', 'Lich Academy', 'Soul Furnace', 'The Grave Palace', 'The Necrarch\'s Seat']),
  L('celestial', 'marble', 'The Celestial Stair', '#fff0a0', ['darkknight', 'whelp', 'voidm', 'darkmage', 'reaper'], 'enlarged', 'Golden stairs into the sky. The tower\'s fallen angels guard the way to its crown.',
    ['Golden Stair', 'Angel Graves', 'Halo Court', 'Choir Hall', 'Feather Fields', 'Sunken Halo', 'Gate of Light', 'Judgement Steps', 'The Fallen Choir', 'The Celestial Gate']),
  L('abyss', 'rift', 'The Abyssal Approach', '#c060ff', ['voidm', 'stalker', 'reaper', 'darkknight', 'necro'], 'shielded', 'The last land before the Hollow Throne. The King\'s hunger has eaten even the light.',
    ['Lightless Road', 'Hungry Stones', 'Void Wells', 'Eaten Village', 'Shadow Bridge', 'The Gnawing', 'Last Lantern', 'Edge of the Throne', 'The Hollow Gate', 'The King\'s Doorstep']),
];
const REGION_PLACES_UPPER = {};
for (const R of UPPER_LANDS) REGION_PLACES_UPPER[R.id] = R.places;
Object.assign(REGION_PLACES, REGION_PLACES_UPPER);
