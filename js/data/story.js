'use strict';
// =====================================================================
// STORY — "The Shattered Crown". The Hollow King's tower rises 300
// floors. The guardians on the way hold the five shards of the Sun Crown;
// the King waits on floor 300. Progress is saved in Save.data.story.
// =====================================================================
const STORY = {
  title: 'The Shattered Crown',
  prologue: [
    'For a thousand years the Sun Crown kept the realm of Aldren in light.',
    'Then the Hollow King shattered it, and gave each shard to a monster to guard.',
    'Night fell. Where the capital stood, his Hollow Tower rose: three hundred floors of monsters.',
    'You are the last Warden of the Last Stand. Climb. Reclaim the five shards from their guardians.',
    'And on the three-hundredth floor, end the Hollow King.',
  ],
  shards: {
    demonlord: { name: 'Ember Shard', color: '#ff7030', lore: 'The Demon Lord bathed the Ember Shard in hellfire and wore it as a heart. With it, the forges of Aldren may burn again.', taunt: 'Your little fire is nothing beside mine, Warden.', defeat: 'The Ember Shard cools in your hand, warm as a sunrise.' },
    golem: { name: 'Stone Shard', color: '#c0b090', lore: 'The ancient Golem sealed the Stone Shard inside its chest, and the mountains fell silent.', taunt: 'STONE... DOES NOT... YIELD.', defeat: 'The Stone Shard hums. Far away, the mountains answer.' },
    spiderqueen: { name: 'Veil Shard', color: '#ff60a0', lore: 'The Spider Queen spun the Veil Shard into her web, hiding the stars behind a shroud of silk.', taunt: 'Little fly... come closer to my web.', defeat: 'The webs burn away. For the first time in years, you see stars.' },
    lich: { name: 'Frost Shard', color: '#80e8ff', lore: 'The Lich King froze the Frost Shard in his phylactery and raised the dead of every war.', taunt: 'Every hero who stood here now serves me. You will too.', defeat: 'The Frost Shard melts free. The dead lie down to rest at last.' },
    dragon: { name: 'Sky Shard', color: '#ffb040', lore: 'The Ancient Dragon swallowed the Sky Shard and ruled the clouds alone.', taunt: 'I have burned kings, Warden. You are smaller than ash.', defeat: 'The Sky Shard blazes. The clouds part over the Last Stand.' },
  },
  king: {
    intro: 'The three-hundredth floor. The air itself bows... THE HOLLOW KING rises from his throne!',
    lore: 'Once the Sun\'s own champion, the Hollow King grew to hate its light. Now he is nothing but a crown-shaped hunger. Only the whole Crown can end him.',
    taunt: 'You gathered my shards for me. How thoughtful.',
    defeat: 'The Hollow King crumbles. The Sun Crown is whole, and dawn breaks over Aldren.',
  },
  epilogue: 'The tower crumbles into dawn. Light returns to Aldren, and every bard will sing of the Warden who climbed three hundred floors. The Last Stand endures.',
};
const SHARD_ORDER = ['golem', 'spiderqueen', 'demonlord', 'lich', 'dragon']; // in tower order
function storyData() {
  const d = Save.data; d.story = d.story || {};
  const s = d.story; s.shards = s.shards || {}; s.kingDefeated = !!s.kingDefeated; s.seenIntro = !!s.seenIntro;
  return s;
}
function shardCount() { const s = storyData(); return SHARD_ORDER.filter((k) => s.shards[k]).length; }
