module.exports = { async run(pg, shot, log) {
  await pg.evaluate(() => { UI.closeModals(); UI.hide(); });
  const r = await pg.evaluate(() => {
    App.startRun({ mode: 'endless', classId: 'mage', arena: 'ruins' });
    const g = App.game; g.wave = 45; g.addBuff('invuln', 99999, null, { invuln: true }); g.addXp = () => {};
    g.addArmoryWeapon('rifle','legendary'); g.addArmoryWeapon('flame','epic'); g.addArmoryWeapon('laser','rare'); g.addArmoryWeapon('grenade','rare');
    for (let i = 0; i < 300; i++) { const pos = g.spawnPos(); if (pos) g.spawnEnemy(pick(NORMAL_ENEMY_IDS), pos.x, pos.y, { mods: g.rollMods(45), evo: true, force: true }); }
    let tu = 0, tr = 0; const N = 300;
    for (let i = 0; i < N; i++) { let t = performance.now(); g.update(1/60); tu += performance.now() - t; t = performance.now(); g.render(App.ctx, App.W, App.H, App.dpr); tr += performance.now() - t; }
    return { enemies: g.enemies.length, kills: g.kills, updateMs: (tu/N).toFixed(2), renderMs: (tr/N).toFixed(2), eproj: g.eprojectiles.length, parts: g.fx.parts ? g.fx.parts.length : '?' };
  });
  log(JSON.stringify(r)); await shot('perf');
  // boss rush & challenge mode smoke
  const m = await pg.evaluate(() => { const out = {}; for (const mode of ['bossrush','challenge']) { App.startRun({ mode, classId: 'archer', arena: 'grassland' }); const g = App.game; g.addBuff('invuln', 99999, null, { invuln: true }); g.addXp = () => {}; for (let i = 0; i < 60*12; i++) g.update(1/60); out[mode] = { boss: g.boss && g.boss.name, info: g.waveInfo() }; } return out; });
  log(JSON.stringify(m));
}};
