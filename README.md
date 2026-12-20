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

- **Endless Survival** (main mode), **Boss Rush** (unlocks at wave 10) and **Survival Challenge** (10 minutes, unlocks at wave 5).
- **40 classes in 5 tiers:** 4 basic, 8 advanced, 16 elite, 8 legendary, 4 mythical. Each has its own look, attack, passive, active ability (E) and ultimate (Q). Evolution is always the player's choice, never automatic. Every evolution has requirements (level, class rank, wave reached, kills of a specific enemy, a skill level, materials, coins). Any class can be inspected before it is unlocked. Evolving plays a short animated cutscene.
- **Skill trees:** each class has 5 branches (Offensive, Defensive, Combat, Active, Ultimate) with 20 multi-level skills. Prerequisites are drawn as connecting lines, skills have level unlocks, and the trees of every class in your evolution line add together. Trees can be reset for coins.
- **Separate progression systems:** character level, class rank, skill points, weapon mastery, equipment (7 slots, 4 rarities, unique bonuses, +10 upgrades, salvage, class-restricted weapons; 85% of weapon drops match your class), armory weapon unlocks and refinement, and materials (Soul Shard, Boss Core, Dragon Scale, Mythic Essence).
- **16 enemy types** with distinct AI (splitting, lunging, dodging, blocking, charging, swarming, ranged and teleporting casters, exploders, ambushers, poison trails, homing souls, revivers, void bursts), plus minions.
- **Enemy modifiers:** Burning, Frozen, Toxic, Enlarged and Elite, which combine at higher waves. Evolved enemy variants appear from wave 20.
- **4 bosses** (Demon Lord, Stone Golem, Spider Queen, Ancient Dragon), each with 3 phases, telegraphed attacks, a warning, boss music, a cinematic death and special rewards. Evolved versions with extra attacks appear from wave 30.
- **Wave system:** follows the requested schedule. Champion mini-bosses appear on waves 5/15/25…, bosses every 10 waves, and a new difficulty modifier every 10 waves. Surround "horde" events occur, enemies spawn outside the camera, and the enemy cap adapts to device quality.
- **16 class-specific armory weapons, 4 per class line.** They auto-fire alongside your class attack, have rarities and 8 levels, and each one evolves:
  - **Warrior:** Throwing Axes, Orbiting Blades, Earthshaker (ground slam), Wind Slash
  - **Archer:** Repeating Crossbow, Scatter Bow, Ballista Longbow, Storm Quiver
  - **Mage:** Arcane Ray, Dragonfire Tome, Fireball Staff, Frost Bomb Orb
  - **Assassin:** Shuriken Fan, Throwing Kunai, Venom Flask, Shadow Ring
  A class is only offered its own line's weapons. The original spec's 8 firearms were re-themed as these bows and spells with the same mechanics (Assault Rifle → Repeating Crossbow, Shotgun → Scatter Bow, Sniper Rifle → Ballista Longbow, Machine Gun → Storm Quiver, Laser → Arcane Ray, Flamethrower → Dragonfire Tome, Rocket Launcher → Fireball Staff, Grenade Launcher → Frost Bomb Orb).
- **Level-up choices:** 3 options per level drawn from 29 upgrades with rarities and stack limits, new weapons, weapon levels and evolutions, with 2 rerolls per run. Offers fit your class: each archetype favours its own stats (Warrior: HP, armor, regen; Archer: attack speed, multishot, range; Mage: cooldowns, ultimate, elements; Assassin: crit, dodge, dash). Upgrades that would do nothing for your build (for example Multishot with only a sword) are never offered. Gold and legendary chests give better choices.
- **Pickups:** Health Potion, Shield Orb, Damage Boost, Speed Boost, Magnet, Bomb, Invincibility, Gold Chest, Legendary Chest, Boss Chest, equipment and materials.
- **3 arenas** (Grassland, Forest at wave 12, Ruins at wave 25) with trees, rocks, ruins, statues, torches, walls and crystals that block movement. Day/night lighting follows the waves.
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
| `all_classes_bosses.js` | Starts a run with all 40 classes and fires each ability and ultimate; forces bosses at waves 10/20/30/40 (evolved from 30) | Pass: all bosses reach phase 3 |
| `menus_evolution_save.js` (phone) | Every menu screen, class inspection, Tier 2 evolution and cutscene, skill learning, game over, save persists after reload | Pass |
| `class_rewards.js` | 3,200 rolled offers per class (8 classes): no off-class weapons, class-weighted upgrades; every new weapon fires, kills and evolves | Pass |
| `stress_modes.js` | 350 enemies at wave 45 with 4 weapons; Boss Rush and Challenge smoke test | Pass: game logic about 1.2 ms/frame |

## Known limitations

- Rendering speed was measured only in headless Chromium without a GPU (about 59 ms per frame with 350 enemies on screen at once). It has not been measured on real phones. Auto quality lowers resolution, lighting and the enemy cap when FPS stays low.
- Art is drawn procedurally in code, not hand-painted sprite sheets. Animations use 2 to 6 posed frames per state (idle, walk, run, attack, hurt, death).
- Music is a simple synthesized step sequencer, and sound starts only after the first tap or keypress (a browser rule).
- The Spider Queen's legs are drawn as short stylized strokes.
- Saves live in the browser's LocalStorage. Clearing site data deletes them, so use Export in Settings to back up.
- Some skill-tree nodes and late-tier abilities are numerical variations on shared templates rather than fully unique mechanics.
