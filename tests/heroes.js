// Hero creation, per-hero records, switching, deletion, migration and "continue from last floor".
module.exports = {
  viewport: { width: 412, height: 860 }, clear: true, heroes: true,
  async run(pg, shot, log) {
    const cur = () => pg.evaluate(() => UI.cur);
    log('first screen:', await cur());
    await shot('heroes_create');
    // pick mage, type a name, create
    await pg.click('[data-act="pickBase"][data-arg="mage"]');
    await pg.fill('#hero-name', 'Ilyra');
    await shot('heroes_create_mage');
    await pg.click('[data-act="createHero"]');
    let s = await pg.evaluate(() => ({ cur: UI.cur, hero: Save.data.hero && Save.data.hero.name, cls: Save.data.currentClass, un: Save.data.unlockedClasses.slice() }));
    log('after create:', JSON.stringify(s));
    await pg.evaluate(() => { storyData().seenIntro = true; Save.data.coins = 777; Save.data.level = 9; towerData().best = 37; towerData().checkpoint = 31; Save.save(); });
    await shot('heroes_menu');
    // a second hero: warrior
    await pg.evaluate(() => UI.acts.go.call(UI, 'heroes'));
    await pg.click('[data-act="newHero"]');
    await pg.click('[data-act="pickBase"][data-arg="warrior"]');
    await pg.fill('#hero-name', 'Brannoc');
    await pg.click('[data-act="createHero"]');
    s = await pg.evaluate(() => ({ hero: Save.data.hero.name, cls: Save.data.currentClass, coins: Save.data.coins, lvl: Save.data.level, best: towerData().best, un: Save.data.unlockedClasses.slice(), n: Save.heroes().length }));
    log('second hero (fresh record):', JSON.stringify(s));
    await pg.evaluate(() => UI.acts.go.call(UI, 'heroes'));
    await shot('heroes_list');
    // switch back to the mage: its record returns
    const mageId = await pg.evaluate(() => Save.heroes().find((h) => h.name === 'Ilyra').id);
    await pg.click(`[data-act="selectHero"][data-arg="${mageId}"]`);
    s = await pg.evaluate(() => ({ hero: Save.data.hero.name, cls: Save.data.currentClass, coins: Save.data.coins, lvl: Save.data.level, best: towerData().best }));
    log('switched back:', JSON.stringify(s));
    // persist across reload
    await pg.reload(); await pg.waitForFunction(() => typeof UI !== 'undefined' && UI.cur === 'menu');
    s = await pg.evaluate(() => ({ hero: Save.data.hero.name, coins: Save.data.coins, heroes: Save.heroes().map((h) => h.name + ':' + h.rec.level) }));
    log('after reload:', JSON.stringify(s));
    // play screen: continue from last floor reached
    await pg.evaluate(() => { Save.data.lastMode = 'endless'; UI.showPlay(); });
    const floors = await pg.$$eval('[data-act="startFloor"]', (els) => els.map((e) => e.dataset.arg + (e.classList.contains('cont') ? '*' : '')));
    log('start floors:', floors.join(','));
    const classesOffered = await pg.$$eval('[data-act="pickClass"]', (els) => els.map((e) => e.dataset.arg));
    log('classes offered:', classesOffered.join(','));
    await pg.click('[data-act="startFloor"][data-arg="37"]');
    await shot('heroes_play');
    await pg.click('[data-act="start"]');
    await pg.waitForFunction(() => App.game && App.game.player);
    await pg.waitForTimeout(1500);
    s = await pg.evaluate(() => ({ wave: App.game.wave, lvl: App.game.player.level, cls: App.game.classId }));
    log('run started at:', JSON.stringify(s));
    // captain appears at 70% quota; floor needs it dead
    const cap = await pg.evaluate(async () => {
      const g = App.game; g.player.invuln = 999; g.floorKills = Math.ceil(floorNeed(g.wave) * 0.7);
      g.updateJourney(0.016);
      const c = g.captain; const r = { spawned: !!c, name: c && c.name, mods: c && c.mods.join('+') };
      g.floorKills = floorNeed(g.wave); g.updateJourney(0.016); r.clearedBefore = g.floorCleared;
      if (c) { c.hp = 0; g.killEnemy(c); }
      await new Promise((res) => setTimeout(res, 300));
      g.updateJourney(0.016); r.clearedAfter = g.floorCleared; r.goal = g.waveInfo().goal;
      return r;
    });
    log('captain:', JSON.stringify(cap));
    await shot('heroes_run');
    await pg.evaluate(() => { App.game.paused = true; });
    // delete the warrior
    await pg.evaluate(() => { UI.closeModals(); UI.showHeroes(); });
    const wid = await pg.evaluate(() => Save.heroes().find((h) => h.name === 'Brannoc').id);
    await pg.click(`[data-act="deleteHero"][data-arg="${wid}"]`);
    await pg.click(`[data-act="doDeleteHero"][data-arg="${wid}"]`);
    log('after delete:', JSON.stringify(await pg.evaluate(() => Save.heroes().map((h) => h.name))));
    // migration of an old v4 save -> a legacy hero keeping its progress
    const mig = await pg.evaluate(() => {
      const old = defaultSave(); delete old.hero; delete old.roster; delete old.activeChar; old.version = 4; old.level = 22; old.coins = 5000; old.currentClass = 'mage';
      localStorage.setItem(SAVE_KEY, JSON.stringify(old)); Save.load();
      return { v: Save.data.version, hero: Save.data.hero, lvl: Save.data.level, coins: Save.data.coins, un: Save.data.unlockedClasses.length, cls: Save.data.currentClass };
    });
    log('migration:', JSON.stringify(mig));
    // items: mythic and floor-scaled stats
    const items = await pg.evaluate(() => {
      const out = {}; let my = 0;
      for (let i = 0; i < 400; i++) if (genItem(200, 0, 'legendary').rarity === 'mythic') my++;
      out.mythicRate200 = my / 400;
      const a = genItem(5, 0, 'epic', 'ring'), b = genItem(300, 0, 'epic', 'ring');
      out.ring5 = a.stats; out.ring300 = b.stats;
      out.helm300 = genItem(300, 0, 'rare', 'helmet').stats;
      out.rankXp = [CLASS_RANK_XP[10], CLASS_RANK_XP[20], CLASS_RANK_XP[30]];
      return out;
    });
    log('items:', JSON.stringify(items));
  },
};
