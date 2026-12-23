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
  // build 33: tapping a path previews it (no ascension yet); the confirm button ascends into it
  const second = await pg.evaluate(() => document.querySelectorAll('.card.asc')[1].dataset.arg);
  const CLASSES_NAME = await pg.evaluate(() => Object.fromEntries(Object.entries(CLASSES).map(([k, v]) => [k, v.name])));
  await pg.tap('.card.asc:nth-child(2)'); await pg.waitForTimeout(400);
  const pv = await pg.evaluate(() => ({ cur: UI.cur, cls: App.game.classId, name: (document.querySelector('.asc-preview b') || {}).textContent, sel: (document.querySelector('.card.asc.sel') || { dataset: {} }).dataset.arg }));
  if (pv.cur !== 'ascend' || pv.sel !== second || pv.name !== CLASSES_NAME[second]) throw new Error('ascension preview ' + JSON.stringify(pv));
  await pg.tap('.asc-go'); await pg.waitForTimeout(2500);
  const after = await pg.evaluate(() => ({ cls: App.game.classId, wave: App.game.wave, trial: App.game.ascTrialHud(), cur: UI.cur }));
  log(JSON.stringify(after));
  if (after.cls !== second) throw new Error('did not ascend into the previewed class: ' + after.cls);
  await shot('asc_after_mobile');
}};
