module.exports = { device: 'iPhone 13', clear: true, async run(pg, shot, log) {
  await pg.evaluate(() => { UI.closeModals(); UI.hide(); App.startRun({ mode: 'endless', classId: 'archer', arena: 'grassland' }); });
  await pg.waitForTimeout(3800); await shot('asc_hint_mobile');
  log(JSON.stringify(await pg.evaluate(() => ({ hint: App.game.ascendHint(), notes: App.game.notifications.map((n) => n.text) }))));
  // tap path: reach the ascension level and floor 11 (both needed), then tap the first card like a player would
  await pg.evaluate(() => { const g = App.game; g.addBuff('invuln', 1e6, null, { invuln: true }); g.addXp(1e4); g.wave = 10; g.boss = null; g.bossWarn = null; g.nextWave(); });
  await pg.waitForFunction(() => UI.cur === 'ascend' || UI.cur === 'levelup', null, { timeout: 15000 });
  while (await pg.evaluate(() => UI.cur === 'levelup')) { await pg.tap('.card'); await pg.waitForTimeout(200); }
  await pg.waitForFunction(() => UI.cur === 'ascend', null, { timeout: 15000 }); await pg.waitForTimeout(600);
  await shot('asc_modal_mobile');
  await pg.tap('.card.asc'); await pg.waitForTimeout(2500);
  log(JSON.stringify(await pg.evaluate(() => ({ cls: App.game.classId, wave: App.game.wave, trial: App.game.ascTrialHud(), cur: UI.cur }))));
  await shot('asc_after_mobile');
}};
