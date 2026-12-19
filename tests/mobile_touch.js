module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  await pg.waitForTimeout(500);
  await shot('m_menu');
  await pg.tap('.modal button');
  await pg.tap('[data-act=go][data-arg=play]'); await pg.waitForTimeout(300); await shot('m_play');
  await pg.tap('[data-act=start]'); await pg.waitForTimeout(500);
  // joystick drag
  const box = await pg.evaluate(() => { const r = document.getElementById('joy').getBoundingClientRect(); return { x: r.left + 80, y: r.bottom - 120 }; });
  const cdp = await pg.context().newCDPSession(pg);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x, y: box.y, id: 1 }] });
  for (let i = 0; i < 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + 5 * i, y: box.y - 4 * i, id: 1 }] }); await pg.waitForTimeout(50); }
  await pg.waitForTimeout(1500);
  log(await pg.evaluate(() => JSON.stringify({ joy: Input.st.joy, touch: Input.st.touch, p: [Math.round(App.game.player.x), Math.round(App.game.player.y)], q: App.game.quality, dpr: App.dpr, z: App.game.cam.zoom })));
  await shot('m_run');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await pg.tap('#tb-ability'); await pg.waitForTimeout(300); await shot('m_ability');
  await pg.evaluate(() => App.game.addXp(App.game.player.xpNext)); await pg.waitForTimeout(400); await shot('m_lvl');
  await pg.tap('.card'); await pg.tap('#tb-pause'); await pg.waitForTimeout(200); await shot('m_pause');
}};
