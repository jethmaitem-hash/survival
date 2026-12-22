# Last Stand: Endless Fantasy Survival

A top-down fantasy survival RPG for **phones first** and desktop too. It is built with HTML5 Canvas and plain JavaScript (ES6+), with no frameworks, no build step and no external assets. All art (heroes, enemies, bosses, props, icons, effects) is painted procedurally on Canvas with gradient shading and outlines. All sound effects and music are synthesized with the Web Audio API.

## Run locally

The game uses classic `<script>` tags, so it also works when you open `index.html` directly. A local server is still recommended:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. On a phone on the same Wi-Fi network, open `http://<your-computer-ip>:8000`.

## Deploy

Any static host works. Upload the repository as it is.

- **GitHub Pages:** Settings → Pages → Deploy from branch → choose the branch and `/ (root)`.
- **Netlify / Vercel / Cloudflare Pages:** create a new site from the repo with no build command and `/` as the publish directory.
- On phones, use "Add to Home Screen" to play fullscreen (a web manifest is included).

## Controls

| Action | Phone / tablet | Keyboard & mouse |
|---|---|---|
| Move | Floating joystick (drag anywhere on the left half) | WASD / arrow keys (diagonals normalized) |
| Aim | Automatic (nearest enemy) | Mouse (or the Auto aim setting) |
| Attack | Automatic (Auto attack setting) or hold ATTACK | Left mouse button (Auto attack on by default) |
| Dash | DASH button | Space |
| Ability | SKILL button | E (or right click) |
| Ultimate | ULT button (charges in combat) | Q |
| Pause | ❚❚ button | Esc / P |

## Features (implemented)

- **Heroes (character creation and selection):** the first launch opens hero creation: type a name and choose a basic class (Warrior, Archer, Mage, Assassin), with a preview of its role, abilities and evolution line. Up to 6 heroes; the menu's **Heroes** screen switches, creates or deletes them. Every hero keeps its own record: level, XP, coins, materials, skill points, class line and ranks, skills, armory, equipment, stats, story shards and tower floors. A hero can only play and evolve its own class line. Settings are shared. Saves from older builds become a first hero ("Warden") that keeps everything it had.
- **Choose Your Hero on launch:** the game opens on a hero-select screen (level, class, rank, CP, best floor, coins per hero). The main menu is that hero's hub: "<Name>'s development" groups Class Development, Skill Tree, Equipment, Armory, Stats & Records, Story and Achievements, and each of those screens shows the hero's name in its header. **Build 10 wipes all older saves once** (a requested fresh start); later builds keep heroes.
- **Equipment QoL:** Gear Score and Combat Power on the Equipment screen, lock 🔒 items, bulk salvage up to Common / Rare / Epic (locked, unique and set items are kept).
- **Death screen:** shows what killed you ("Slain by"), with **Continue from floor N** (your best floor) and **Retry floor N** buttons.
- **Continue where you stopped:** the Play screen offers the last floor your hero reached (marked "continue") as well as the checkpoints above each beaten guardian. Starting higher auto-levels your hero to catch up, but only floors climbed in that run give account and class XP.
- **Floor Captains:** at 70% of a floor's quota a named Floor Captain spawns (an elite with 1 to 3 extra affixes, growing with the floor). The stairway only opens once it falls. It hunts you down if you keep away, an arrow points to it, and it drops a gold chest (a legendary chest every 5th floor) plus a Soul Shard.
- **Harder climb:** denser floors, elites and affixes from floor 3, steeper early enemy damage, the adaptive horde reacts sooner, and no free heals between floors (6% after a floor clear, 3% from floor 20).
- **Class rank to 30:** each rank gives +3% HP and attack to that class plus 1 skill point, with titles from Novice to Legend. **Combat Power (CP)** sums up a hero's strength on the menu and hero list.
- **Gear grows with the floor:** item level is the floor it dropped on. Flat stats (HP, armor, attack, regen) grow steadily; percentage stats grow slowly so crit, dodge and cooldowns stay sane. From floor 40, legendaries can awaken into **Mythic** items (5 stats, higher multiplier).
- **The Hollow Tower** (main mode): a 300-floor climb. Each floor is a stage: slay enough foes (the HUD counts them) and a stairway appears; step into it (or it pulls you up after 30 s) and the next floor loads with a fresh map. The tower is built in 10-floor sections themed after six lands that repeat, stronger each time: Verdant Fields, Whispering Forest, Ashen Wastes, Frozen Peaks, Fallen Citadel and the Hollow Throne. Each land has its own map, props, lighting and enemy families. Every 10th floor is a guardian duel, and the Hollow King waits on floor 300. Beating a guardian unlocks the floor above it as a checkpoint: later climbs can start there, and the hero is caught up with an automatic build plus 3 picks of your own.
- **Story: The Shattered Crown.** A prologue plays on the first climb. The first five guardians hold the shards of the Sun Crown; each has a taunt, a defeat line and lore unlocked in the menu's Story screen. Defeating the Hollow King plays the epilogue.
- **Guardian duels:** a guardian fight is one-on-one. The floor is cleared, a rune ring seals you in with the guardian, no adds spawn, and summon attacks are replaced with other attacks. Each guardian arrives with a cinematic title card (name, title, taunt), auto-aim focuses it, and it enrages if the fight drags past 90 s or more. Guardian HP is set so the fight lasts a real while however strong you are.
- **Unique guardians:** floors 10 to 50 hold the five story bosses and floor 300 the Hollow King. Every other guardian is generated from its floor number with its own name and title (for example "Vorthos, the Glacial Behemoth"), body (humanoid, golem, spider or dragon), colours, size, speed, element, attack set and affixes. All 94 generated guardians have different names and different attack sets.
- **Adaptive horde:** enemy HP grows with your measured damage (effective damage, not overkill), and enemy damage grows with your toughness, so late floors stay dangerous. Both use exponents below 1, so getting stronger still helps. The HUD shows "Horde adapts ×N".
- **One adventure:** the Hollow Tower is the whole game. Boss Rush and the Survival Challenge were retired so every run is a climb.
- **Adventure floors (build 11):** every floor is a named place on the road up (for example Old Farmstead, Bandit Camp, Burned Village, then Golem's Barrow). Each section shuffles map layouts: a **Road** (arrive in the west, stairway at the east end, torch-lined), **Open ground**, **Thickets**, **Ruins** (walled rooms) and a **Clearing**. Guardians fight in an open **Arena**. A section runs from dawn on its first floor to night at its guardian. Floor types: **Battle**, **Elite Hunt** (60% of the kills, many elites, elites count ×3) and **Horde** (140% of the kills, weaker foes). The stairway is placed (sealed) when you arrive, is always marked on the minimap and by a dim arrow, and opens where you saw it. The HUD shows the place and one step at a time: ① slay N more → ② Floor Captain → ③ stairway. When no foe is on screen, an arrow points to the nearest one.
- **Kill quota:** 26 on floor 1, about 40 on floor 10 and 60 on floor 50, capped at 80; elites count 3 and champions 5.
- **Pacing (build 11):** about run level 13 by floor 10 and 32 by floor 30. Ascension needs only the run level (12 / 28 / 38 / 44, build 12; the floor requirement was dropped). Chests, item drops and epic/legendary card odds were cut, and luck at most doubles drop chances. Floors 1–14 ease in, and the first guardians are tuned for base classes.
- **Melee balance:** Warrior and the melee Assassin classes get more damage and reach (+18%, +18 range), more HP, some life steal and damage reduction, since they must stand in the fight.
- **Hero-only hub:** the Armory, Path Guide and bag show only the hero's own class line; old gear from other lines is hidden, with a one-tap salvage.
- **Schools and specialties (build 12):** each path is a school with an element. The Mage paths are now **Pyromancy** (fire: burns that spread when a burning foe dies; Inferno keystone), **Cryomancy** (frost: freezes, Shatter makes chilled/frozen foes take +15%/+30%; Absolute Zero) and **Storm** (lightning: cast speed, chains and strikes; Overload adds 2 chain jumps). Other schools: Warrior Bulwark = holy (hits sometimes heal), Fury = blood (hits heal 2%); Archer Wild = venom; Assassin Shadow = shadow (hits mark foes for +10% damage taken), Venom = poison. With 3+ ranks in a school during a run, the most-ranked one **attunes** your attacks: they change colour and gain that element's effect. Classes with their own element keep it (Stormcaller stays lightning; Elementalist keeps cycling). Every **Advanced class picks a specialty** that its descendants keep: Knight → Holy Guardian, Berserker → Bloodlust, Ranger → Precision, Beastmaster → Wild Hunt, Elementalist → Elemental Mastery, Necromancer → Death Magic, Shadowblade → Shadow Arts, Ninja → Venom Arts. Each gives a signature bonus and a default element, and its school's cards come up 1.5× more often. The Path Guide and class screens show them.
- **Power budget (build 12):** class tier, gear and cards are the power engine. Hero level is a progress marker (+1% ATK, +1.5% HP per level) and so is class rank (+1.5% per rank). Situational damage bonuses (rage, execute, elite hunter, marks, shatter) **add together** and multiply once. Limit Break is capped at 3 extra ranks at half value. The adaptive horde is a light safety net (it catches up slowly), so getting stronger is felt. `tests/balance_gate.js` fails the build if level, rank, base growth or in-run growth leave the designed range.
- **One Talent Tree per hero (build 12):** the per-class skill trees, which stacked across the whole class line, are replaced by one tree per hero that carries through every class change. 5 columns (the line's three paths, Active, Ultimate) × 5 rows; each row opens when the hero first reaches that class tier (Basic → Mythical) and a hero level (1 / 5 / 12 / 22 / 35). Row 5 is each column's Mastery/Apex; the ♛ capstone follows the passive of the class you play. Respec costs 15 coins per point. Old saves get every spent point refunded once (with a notice). Evolution talent requirements always sit in a row the parent class can open.
- **Cleaner level-up pool (build 13):** at most 3 extra weapons per run (then only their level-ups); weapon evolution needs only the weapon at max level plus its key card, all inside the run, and the Upgrade Tree shows each weapon's evolution progress. Weapon mastery and refinement are one **Armory level** per weapon: +5% damage per level, -15% cooldown at Lv 6, and it joins runs as Rare / Epic / Legendary at Lv 3 / 6 / 9. Old refinement costs are refunded once.
- **Identity for higher classes (build 13):** every Elite class has 2 signature cards and every Legendary and Mythic class has 1 keystone card (legendary, one rank), all tied to its specialty and element. In-run ascension only offers next classes from your own line; classes of another line (e.g. Wind Archer → Storm Emperor) are unlocked from the menu. Every class now has a next class in its own line (Blood Reaver → Dragon Knight, Wind Archer → Demon Slayer), and the Archer line gets its own Mythic, the **Star Sovereign** (Starfall Bow, Starsight passive, Starfall Volley and Heaven's Hunt).
- **Two materials (build 13):** Soul Shards (elites and champions, spent on gear) and Guardian Cores (guardians, spent on class evolution). Dragon Scales and Mythic Essence are gone: old stocks become cores (×2 and ×3), and the dragon, evolved guardians and the summit pay out extra cores.
- **Auto target (build 14):** on by default on phone and desktop. Your aim locks onto one enemy (a rotating reticle marks it) and keeps it until it dies or leaves range, so the aim no longer jumps between foes; a foe right on top of you takes over. Arrows and bolts lead moving targets. Four priorities, switched with the 🎯 button (or T): Smart (nearest; the guardian when nothing is on you), Nearest, Weakest, Strongest (guardian, then elites); Off aims by moving on touch and with the mouse on desktop. Skills go to a locked guardian or elite, else the densest pack.
- **Home pages (build 15):** the title screen and hero home sit on an animated scene of the Hollow Tower at dusk (moon, twinkling stars, shooting stars, mountains, flickering tower windows, a pulsing beacon, drifting fog, fireflies and bats). Your hero stands on a rune pedestal in their tier colour, with a tower progress bar and a next-goal chip (evolution ready, talent points, or the next guardian floor). New players see the four classes and three short steps instead of a wall of text.
- **Lobby (build 16):** the hero home is a game lobby: a top bar (hero, level, CP, currencies, settings), the hero on a rune pedestal with side buttons (Daily, Quests, Story, Trophies, Heroes, Help) that glow and show red badges when something is waiting, a mystery silhouette of the next class form with what unlocks it, tower progress with the next guardian floor, a big Play button and a bottom nav (Classes, Talents, Gear, Armory, Hero). **Daily reward:** a 7-day calendar (coins, shards, cores; day 7 gives 3000 coins, 6 cores and a talent point); a missed day restarts the week; it pops up on the first lobby visit of the day. **Daily quests:** 3 per day per hero (kills, floors, guardians, run level, coins, runs, ascension, time), goals scaled to the hero's best floor, progress counted when a run ends, plus a Daily Chest for finishing all three. The title screen shows a ribbon when a reward is waiting.
- **Online (build 17):** Google sign-in or guest play, a global leaderboard (top 50 by best floor or power, plus your own position) and cloud save of all heroes, with a choice when the device and the cloud both have new progress. Runs on Firebase (Auth + Firestore) through `js/online.js`; the Firebase SDK loads only when `js/firebase-config.js` is filled in, otherwise the game stays offline and hides these features. Setup steps: [FIREBASE_SETUP.md](FIREBASE_SETUP.md); security rules: [firestore.rules](firestore.rules).
- **Gear advice (build 21):** every item shows how much it would raise ▲ or lower ▼ the hero's Combat Power (stats, upgrades, unique and set bonuses all counted), the best item for each slot is tagged BEST, slots with something better to wear get a ▲, the inventory sorts by "Best for me", rarity or newest, and **⚡ Auto-equip best gear** fills every slot in one tap. Item details compare stat by stat with the worn item.
- **Class balance (build 23):** `tests/balance_classes.js` makes every tier 3–5 class fight identical enemies: damage in 20s against a horde and against a single target (abilities used when ready), and toughness in a crowd that grows from every side, with a bot that kites with ranged classes and closes in with melee ones. Findings and changes: life steal now heals at most 6% of max HP per second (before, sweeping a dense crowd out-healed anything); each class has attack and HP balance multipliers (`CLASS_BAL`, kept within 0.8–1.25 so roles stay); Myriad Blade lost the invulnerability on its quick skill; Dragon Sovereign, Verdant Sovereign and Star Sovereign got some sustain. The test is a guard against big regressions (fails outside ×0.4–×2.5 of the tier median); its crowd can't be killed, which favours tanks, so melee classes still score above ranged ones.
- **Ranged boost (build 24):** a fourth fight, waves of foes that *can* be killed, now counts in the score, so ranged classes get credit for killing foes before they arrive. Every ranged class gets the **Steady Aim** trait (+15% max HP, +18% damage reduction, shown in class details), the weakest ranged classes (Sniper, Storm Caller, Spirit Keeper, Death Summoner, Demon Slayer, Storm Emperor) got more HP, and the top armored warriors lost a little damage (`CLASS_BAL` now 0.8–1.35). Melee median vs ranged median went from 1.82× to 1.56× in tier 3, from 1.46× to 1.16× in tier 4, and is about even in tier 5.
- **Skill Loadout (build 24):** every class line unlocks 2 alternative skills (hero level 30 and 55) and 3 alternative ultimates (40, 65 and 85), chosen in Talents › Skill Loadout. Any class of the line can equip them, and they scale with the class's attack like its own. The class's own skill and ultimate stay available.
- **Late-run upgrades (build 24):** a run used to show only 21–32 different level-up offers and almost nothing new after run level 25. From run level 30, **Feats** (14 strong one-time upgrades for any class: Phoenix Feather, Giant Slayer, Glass Cannon…) join the offers; from run level 44, **Awakenings** (6) change how your skill and ultimate work (Ultimate Echo, Aftershock, Skill Surge…). Offers per run went to 41–51, with 22–26 new ones after level 30.
- **Title screen (build 12):** the game opens on a title screen that explains the game in one line. New players get **▶ Start your adventure** and three steps; returning players see their hero with **▶ Continue** and **Switch or create hero**. Hero creation is two numbered steps (class, then an optional name).
- **One chest per floor (build 12):** no random chests from kills, champions, trials or guardian affixes (these give coins, shards, items or buffs instead). The Floor Captain drops the **Stage Chest** (a **Legendary Stage Chest** every 5th floor), and guardians drop the Boss Chest.
- **Upgrade hierarchy on screen:** every upgrade card shows its path and tier steps (I › II › III, with locks) and what the pick moves you toward ("Tier II: 2/3 ranks", "Unlocks the Keystone!", "attunes Fire"). **🌳 Upgrade Tree** on the level-up screen opens the full tree: three path columns from Tier I up to the Keystone, ranks owned, locked tiers with their requirements, specializations, and the cards offered right now highlighted.
- **Class-unique progression (build 11):** each class line (Warrior, Archer, Mage, Assassin) has three paths. Warrior: Steel / Bulwark / Fury. Archer: Marksman / Wild / Volley. Mage: Arcane / Ether / Elements. Assassin: Lethality / Shadow / Venom. The same paths shape all three progression systems, and nothing is shared between lines (the in-game **Path Guide** shows it all):
  - **In-run upgrades:** Tier I basics are always offered. Tier II techniques open at an Advanced class with 3 Tier I ranks in that path. Tier III keystones (for example Heavy Strike every 2nd swing) open at an Elite class with 2 Tier II ranks. Advanced branches add their own specialization cards. Weapon evolutions need the class's key card.
  - **Skill tree:** the Offense, Defense and Utility branches are the class's three paths. Each class has a ♛ capstone built from its own passive.
  - **Gear:** every item belongs to one class line (its own base names per slot and tier), with a guaranteed main stat (◆) and affixes rolled only from that line's pool. Each item leans toward one path. There are 7 uniques and 3 sets per line (one set per path). Gear always drops for your own line.
- **Touch controls:** skill buttons show the class's own ability icon and name. Tap a skill to auto-target the densest group, drag from it to aim (an aim guide is drawn), and drag back onto the button to cancel. Buttons shake when pressed on cooldown, flash and buzz when ready, and settings cover button size, left-handed layout, drag-to-aim and vibration.
- **52 classes in 5 tiers:** 4 basic, 8 advanced, 16 elite, 16 legendary, 8 mythical. Each class line is a clean tree: every elite class has two legendary paths, each legendary leads to one of the line's two Mythics, and every link stays within the line (build 22 added Iron Colossus, Sanguine Lord, Tempest Ranger, Primal Alpha, Grave Lord, Night Reaper, Blade Saint, Shadow Shogun, and the Mythics Verdant Sovereign, Undying King and Myriad Blade). Each has its own look, attack, passive, active ability (E) and ultimate (Q). Evolution is always the player's choice, never automatic. There are two ways to evolve:
  - **In the menu (instant evolution):** meet the requirements (character level, class rank, tower guardians defeated, kills of a specific enemy, a skill level, materials, coins). No floor requirement.
  - **In a run (Ascension):** at run level 12 / 28 / 38 / 44 (about floor 10 / 26 / 60 / 110 when climbing normally; level is the only requirement, and the HUD shows when) you pick one of your class's next branches on the spot, or stay and take a legendary reward. The new class (look, attack, passive, abilities) applies for the rest of the run. If it is still locked, an Ascension Trial starts: clear 3 + tier more floors (2 rounds in Boss Rush) and the class is unlocked for good, at no cost. Class Development explains both paths for every locked class, shows your best trial attempt and has a "Play as …" button. The Play screen shows which branches the selected hero can ascend into, and when. Any class can be inspected before it is unlocked. Evolving plays a short animated cutscene.
- **Talent tree:** one per hero (see build 12 below): 5 columns × 5 rows plus the class capstone; prerequisites are drawn as connecting lines.
- **Separate progression systems:** character level, class rank, skill points, weapon mastery, equipment (7 slots, 4 rarities, 9 to 12 possible stats per slot weighted toward your class's stats, 33 uniques (12 of them class-specific), 4 class sets with 2- and 4-piece bonuses, +10 upgrades, salvage, class-restricted weapons; 85% of drops are rolled for your class), armory weapon unlocks and refinement, and materials (Soul Shard, Boss Core, Dragon Scale, Mythic Essence).
- **16 enemy types** with distinct AI (splitting, lunging, dodging, blocking, charging, swarming, ranged and teleporting casters, exploders, ambushers, poison trails, homing souls, revivers, void bursts), plus minions.
- **Enemy modifiers:** Burning, Frozen, Toxic, Enlarged, Elite, Swift, Shielded (a barrier absorbs damage) and Vampiric (heals when it hits you), which combine at higher waves. Evolved enemy variants appear from wave 20.
- **Enemy families:** in the tower each land favours its own families and signature modifier. In the other modes, waves from 21 on are themed (Undead Legion, Beast Stampede, Inferno Tide, Frozen March, Shadow Court, Iron Vanguard, Plague Swarm).
- **Trials (from wave 3):** optional timed goals with their own rewards. Bounty Hunt (kill a marked elite), Hold the Shrine (stand in the circle), Cursed Totems (destroy the totems that make enemies faster), Treasure Goblin (catch it before it vanishes) and Bloodbath (a kill rush). They show a HUD tracker, a minimap dot and an off-screen arrow.
- **5 bosses** (Demon Lord, Stone Golem, Spider Queen, Lich King, Ancient Dragon), each with 3 phases, telegraphed attacks, a warning, boss music, a cinematic death and special rewards. Evolved versions with extra attacks appear from wave 30. The boss order is shuffled every run (the Dragon always ends a cycle), and HP is set by the boss's slot, so the first boss is always the weakest. The HUD shows the next boss and how many waves away it is.
- **Boss affixes:** from the second boss on, each boss gets 1 random affix (2 from wave 40): Warded (immune until you destroy its Ward Crystals at each phase), Summoner, Volcanic, Frenzied, Vengeful or Frostbound. Each affix adds an extra gold chest to the boss's rewards.
- **Wave system:** follows the requested schedule. Champion mini-bosses appear on waves 5/15/25…, bosses every 10 waves, and a new difficulty modifier every 10 waves. Surround "horde" events occur, enemies spawn outside the camera, and the enemy cap adapts to device quality.
- **16 class-specific armory weapons, 4 per class line.** They auto-fire alongside your class attack, have rarities and 8 levels, and each one evolves:
  - **Warrior:** Throwing Axes, Orbiting Blades, Earthshaker (ground slam), Wind Slash
  - **Archer:** Repeating Crossbow, Scatter Bow, Ballista Longbow, Storm Quiver
  - **Mage:** Arcane Ray, Dragonfire Tome, Fireball Staff, Frost Bomb Orb
  - **Assassin:** Shuriken Fan, Throwing Kunai, Venom Flask, Shadow Ring
  A class is only offered its own line's weapons. The original spec's 8 firearms were re-themed as these bows and spells with the same mechanics (Assault Rifle → Repeating Crossbow, Shotgun → Scatter Bow, Sniper Rifle → Ballista Longbow, Machine Gun → Storm Quiver, Laser → Arcane Ray, Flamethrower → Dragonfire Tome, Rocket Launcher → Fireball Staff, Grenade Launcher → Frost Bomb Orb).
- **Level-up choices:** 3 options per level drawn from 29 upgrades with rarities and stack limits, Ability and Ultimate Mastery (5 ranks each: damage, cooldown, area, charge), Limit Break (damage, crit damage, HP, regen and a few others keep stacking past their cap with diminishing strength; attack speed, armor and shield never break their caps), new weapons, weapon levels and evolutions, with 2 rerolls per run. Offers fit your class: each archetype favours its own stats (Warrior: HP, armor, regen; Archer: attack speed, multishot, range; Mage: cooldowns, ultimate, elements; Assassin: crit, dodge, dash). Upgrades that would do nothing for your build (for example Multishot with only a sword) are never offered. Gold and legendary chests give better choices.
- **Pickups:** Health Potion, Shield Orb, Damage Boost, Speed Boost, Magnet, Bomb, Invincibility, Ability Crystal (resets your ability cooldown and adds 25% ultimate charge; dropped by elites, champions and bosses), Gold Chest, Legendary Chest, Boss Chest, equipment and materials.
- **Gear during a run:** equipment you find can be equipped right away from the pause menu (Loot) and takes effect immediately. Better gear is flagged when it drops. Inventory holds 100 items.
- **XP is never lost:** when the ground is full, new XP and coins fold into the nearest orb, and stray orbs drift to you after 14 s. Leaving a floor collects everything left on it. Past level 35 each level costs 7% more, so levels soft-cap instead of running away.
- **Progress is saved every wave:** character XP, class XP, coins, materials, kills, mastery and gear are banked at the start of each wave and when the page is hidden or closed. Character level-ups happen during the run, with a banner, and make you stronger at once.
- **6 lands** (Grassland, Forest, Ashen Wastes, Frozen Peaks, Ruins, Hollow Throne; the last three have new ground, dead and snowy trees, lava stains and their own lighting) with trees, rocks, ruins, statues, torches, walls and crystals that block movement. Day/night lighting follows the waves.
- **HUD:** portrait, HP, shield and level (top left); wave, timer and boss warning (top center); kills, coins and score (top right); XP bar, weapons and cooldowns (bottom). Also a minimap, boss bar with phase marks, enemy HP bars, damage numbers, combo counter and notifications.
- **25 achievements** that reward coins and skill points.
- **Saving:** versioned LocalStorage save with migrations and validation, plus a backup slot. Export, import and reset are in Settings. The game saves after every run and every purchase.
- **Settings:** separate master, music and SFX volume; auto attack; auto aim; screen shake; damage numbers; graphics quality (Auto/Low/Medium/High); enemy cap; FPS display.
- **Performance:** delta-time loop on `requestAnimationFrame`, a spatial hash grid for enemies and obstacles, pre-rendered sprite sheets, capped particles and projectiles, a resolution cap on phones, and automatic quality step-down when FPS stays low.

## Project structure

```
index.html            entry point, touch controls, script order
css/style.css         mobile-first UI styles
js/util.js            math helpers, spatial grid, object pool
js/audio.js           synthesized SFX and music
js/input.js           keyboard, mouse, touch joystick and buttons
js/art/               procedural painters (heroes, enemies, bosses, world, icons)
js/data/              data-driven content: classes, abilities, skill trees, weapons,
                      enemies and bosses, upgrades, equipment, achievements
js/storage.js         versioned save system
js/progression.js     permanent progression and stat compilation
js/game/              runtime: game loop, world, player, combat, weapons,
                      abilities and allies, enemy AI, bosses, waves, level-ups
js/ui/hud.js          canvas HUD
js/ui/screens.js      menus and overlays
js/main.js            boot, loading, main loop, end-of-run rewards
tests/                Playwright scenario scripts
```

## Testing

Automated Playwright scenarios are in `tests/`. Serve the game on port 8765, then run any scenario:

```bash
python3 -m http.server 8765
```

```bash
node tests/run.js tests/all_classes_bosses.js
```

Screenshots are written to `tests/shots/`. Results from the latest run in headless Chromium, with **0 console errors in every scenario**:

| Scenario | What it checks | Result |
|---|---|---|
| `play_desktop.js` | Start a run, WASD movement, auto attack, kills, XP, level-up cards | Pass |
| `mobile_touch.js` (iPhone 13 emulation) | Floating joystick moves the hero, touch buttons, level-up and pause layout | Pass |
| `all_classes_bosses.js` | Starts a run with all 52 classes and fires each ability and ultimate; forces bosses at waves 10/20/30/40 (evolved from 30) | Pass: all bosses reach phase 3 |
| `menus_evolution_save.js` (phone) | Every menu screen, class inspection, Tier 2 evolution and cutscene, skill learning, game over, save persists after reload | Pass |
| `class_rewards.js` | 3,200 rolled offers per class (8 classes): no off-class weapons, class-weighted upgrades; every new weapon fires, kills and evolves | Pass |
| `variety_progress.js` | Wave themes, all 5 trials (success and failure), all bosses with affixes (Warded crystals, Lich attacks), Ability Mastery and Limit Break offers, equipping loot mid-run, per-wave banking (idempotent), in-run Ascension, trial unlock, game over, Boss Rush with shuffled order | Pass |
| `ascension_mobile.js` (iPhone 13) | Ascension hint on screen, wave-4 fallback, choosing a branch by tapping, trial tracker | Pass |
| `items_menu.js` (iPhone 13) | 3,000 items per class: stat variety, class focus, own-class uniques only, set drops; 4-piece set bonus applied; Class Development ascension path, Play-as button and Play-screen note; equipping a set piece mid-run | Pass |
| `tower.js` (phone) | Prologue, floor clear by kills, stairway travel, floors 1–10, guardian card, shard and checkpoint, forest section, XP never lost at the pickup cap, adaptive threat, checkpoint start with catch-up build, floor-1000 Hollow King and epilogue, 94 unique guardians (names, attack sets, no summons), duels on floors 60/70/80 (no adds, ring holds, every attack runs), Story and Play screens | Pass |
| `heroes.js` (phone) | Hero creation (name + class), only the chosen class line unlocked, second hero gets a fresh record, switching restores each record, roster survives reload, Play screen offers checkpoints and the last floor reached, run starts on that floor, Floor Captain spawns at 70% and gates the stairway, hero deletion, old-save migration to a legacy hero, Mythic rate and floor-scaled item stats, rank-XP table, Choose Your Hero on reload, hero hub panel, hero name in screen headers, Gear Score, item lock + bulk salvage, Slain by + continue/retry buttons on death | Pass |
| `stress_modes.js` | 350 enemies at wave 45 with 4 weapons; retired modes route into the Tower | Pass: game logic about 1.2 ms/frame |
| `class_kit.js` (iPhone 13) | Cards, uniques and sets per path; gear and cards never cross class lines; Tier II/III gating; unique "min" powers; capstones; evolution key cards; run flags survive refresh; Path Guide; drag-to-aim, cooldown shake, cancel, left-handed layout | Pass, 0 errors |
| `structure.js` (iPhone 13) | Weapon cap, in-run evolution, Armory level and refine refund; 52 classes, no dead ends, no links across lines, two legendary paths per elite class, two Mythics per line, Elite signatures and Legendary/Mythic keystones, a Mythic per line, same-line ascension; material migration |
| `balance_classes.js` (iPhone 13, about 30 min; `BAL_TIER=5` for one tier) | Simulated fights for every tier 3–5 class: horde and single-target damage, toughness in a growing crowd, survival against killable waves; prints melee vs ranged medians; prints each class against its tier median | Pass: every class within ×0.4–×2.5 of its tier median |
| `class_tree.js` (iPhone 13) | Class tree shows the new classes, with four classes per row fitting a phone; class details screen |
| `gear.js` (iPhone 13) | Combat Power change per item, BEST tags and slot marks, best-first sort, auto-equip gain matches the real Combat Power change and fills every slot, worse-item verdict and comparison |
| `online.js` (iPhone 13) | Offline without config; with an in-memory stand-in for Firebase: sign-in states, first upload, score posting, leaderboard order, own rank, escaped names, debounced cloud push, loading newer cloud progress, the keep/replace choice, account window, sign-out, guest rank and link button |
| `lobby.js` (iPhone 13) | Lobby layout, daily popup, day 1 and day 7 rewards, streak continue / wrap / reset, 3 distinct quests, run progress, claims, Daily Chest, new-day roll, no hard quests for new heroes, Play button |
| `auto_target.js` (iPhone 13) | Auto target on by default, sticky lock, adjacent-threat switch, Weakest/Strongest priority, weapons follow the lock, aim lead, 🎯 cycle and the one-time settings migration |
| `talents.js` (iPhone 13) | One hero talent tree: refund migration (once), 26 nodes, rows open by class tier, no stacking across classes, capstone follows the class, respec cost, evolution talent rows, Talent Tree screen |
| `loadout.js` (iPhone 13) | Skill Loadout: 2 skills + 3 ultimates per line, locked by hero level, equipped one is cast in a run; Feats from run level 30, Awakenings from 44, Ultimate Echo flag | Pass: no failures |
| `balance_gate.js` (iPhone 13) | Power budget: hero level ≤ ×2.4, rank ≤ ×1.6, Mythic base ≤ ×40, 45 in-run picks ≤ ×4, Limit Break cap, additive situational bonuses |
| `specialty.js` (iPhone 13) | Element schools and attunement, burn spread, shatter, classes keeping their own element, a specialty for every Advanced+ class (inherited), favoured school, Path Guide |

## Known limitations

- Rendering speed was measured only in headless Chromium without a GPU (about 59 ms per frame with 350 enemies on screen at once). It has not been measured on real phones. Auto quality lowers resolution, lighting and the enemy cap when FPS stays low.
- Art is drawn procedurally in code, not hand-painted sprite sheets. Animations use 2 to 6 posed frames per state (idle, walk, run, attack, hurt, death).
- Music is a simple synthesized step sequencer, and sound starts only after the first tap or keypress (a browser rule).
- The Spider Queen's legs are drawn as short stylized strokes.
- Saves live in the browser's LocalStorage. Clearing site data deletes them, so use Export in Settings to back up.
- Some skill-tree nodes and late-tier abilities are numerical variations on shared templates rather than fully unique mechanics.
