module.exports = { async run(pg, shot, log) {
  await pg.evaluate(() => { UI.closeModals(); UI.hide(); App.startRun({ mode: 'endless', classId: 'warrior', arena: 'grassland' }); });
  await pg.keyboard.down('KeyD'); await pg.waitForTimeout(1500); await pg.keyboard.up('KeyD');
  await pg.waitForTimeout(4000);
  await shot('g1');
  for (let i = 0; i < 12; i++) {
    await pg.waitForTimeout(1500);
    const st = await pg.evaluate(() => { if (UI.cur === 'levelup') { document.querySelector('.card').click(); return 'lv'; } return ''; });
    if (st === 'lv' && i === 0) {}
  }
  await shot('g2');
  log(await pg.evaluate(() => { const g=App.game; return JSON.stringify({wave:g.wave, kills:g.kills, en:g.enemies.length, lvl:g.player.level, hp:Math.round(g.player.hp), ups:g.player.upgrades, arm:g.player.armory.map(w=>w.id), t:Math.round(g.time), fps:Math.round(App.fps)}); }));
  // trigger level-up to view overlay
  await pg.evaluate(() => { App.game.addXp(App.game.player.xpNext); });
  await pg.waitForTimeout(300);
  await shot('g3');
}};
