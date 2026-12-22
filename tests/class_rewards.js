// Verifies level-up offers respect the hero's class line, then shows each class's weapons in action.
module.exports = { clear: true, async run(pg, shot, log) {
  await pg.evaluate(() => { UI.closeModals(); UI.hide(); Save.data.unlockedWeapons = ARMORY_IDS.slice(); });
  const r = await pg.evaluate(() => {
    const out = {};
    for (const cls of ['warrior', 'archer', 'mage', 'assassin', 'knight', 'ninja', 'elementalist', 'ranger']) {
      App.startRun({ mode: 'endless', classId: cls, arena: 'grassland' });
      const g = App.game, arch = g.player.cls.arch, seen = {}, wrong = [];
      for (let i = 0; i < 400; i++) for (const c of g.rollChoices('level')) {
        const key = c.type === 'card' ? c.id : c.type === 'weapon' ? 'W:' + c.id : c.type; seen[key] = (seen[key] || 0) + 1;
        if (c.type === 'weapon' && WEAPONS[c.id].arch !== arch) wrong.push(c.id);
        if (c.type === 'card' && CARD_BY_ID[c.id].arch !== arch) wrong.push(c.id);
        if (c.type === 'card' && CARD_BY_ID[c.id].tier === 'spec' && !Prog.lineage(cls).includes(CARD_BY_ID[c.id].branch)) wrong.push('spec:' + c.id);
      }
      const top = Object.entries(seen).filter(([k]) => !k.startsWith('W:')).sort((a, b) => b[1] - a[1]).slice(0, 5).map((x) => x[0]);
      out[cls] = { arch, weapons: Object.keys(seen).filter((k) => k.startsWith('W:')).map((k) => k.slice(2)), wrong: [...new Set(wrong)], cards: Object.keys(seen).filter((k) => CARD_BY_ID[k]).length, tiers: [...new Set(Object.keys(seen).filter((k) => CARD_BY_ID[k]).map((k) => CARD_BY_ID[k].tier))].join('/'), top };
    }
    return out;
  });
  for (const k in r) log(k, JSON.stringify(r[k]));
  for (const [cls, ws] of [['warrior', ['throwaxe', 'orbitblades', 'quake', 'windslash']], ['assassin', ['starfan', 'kunai', 'venomflask', 'shadoworbit']]]) {
    await pg.evaluate(([cls, ws]) => {
      App.startRun({ mode: 'endless', classId: cls, arena: 'grassland' });
      const g = App.game; g.wave = 6; g.addBuff('invuln', 99999, null, { invuln: true }); g.addXp = () => {};
      for (const id of ws) g.addArmoryWeapon(id, 'epic');
      for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, d = 140 + Math.random() * 200; g.spawnEnemy(pick(['zombie', 'goblin', 'skeleton', 'slime']), g.player.x + Math.cos(a) * d, g.player.y + Math.sin(a) * d); }
      g.notifications.length = 0; g.banners.length = 0;
    }, [cls, ws]);
    await pg.waitForTimeout(3500);
    log(cls, 'kills by weapon', await pg.evaluate(() => JSON.stringify(App.game.weaponKills)));
    await shot('weapons_' + cls);
  }
  // evolve every new weapon once to make sure evolved forms fire
  log('evolutions', await pg.evaluate(() => {
    const res = {};
    for (const cls of ['warrior', 'assassin']) {
      App.startRun({ mode: 'endless', classId: cls, arena: 'grassland' });
      const g = App.game; g.addBuff('invuln', 99999, null, { invuln: true }); g.addXp = () => {};
      for (const id of weaponsForArch(cls)) { g.addArmoryWeapon(id, 'rare'); }
      for (const w of g.player.armory) { w.level = MAX_WEAPON_LEVEL; g.evolveWeapon(w); }
      for (let i = 0; i < 30; i++) g.spawnEnemy('zombie', g.player.x + rand(-200, 200), g.player.y + rand(-200, 200));
      for (let i = 0; i < 400; i++) g.update(1 / 60);
      res[cls] = g.player.armory.map((w) => w.id).join(',') + ' kills=' + g.kills;
    }
    return JSON.stringify(res);
  }));
}};
