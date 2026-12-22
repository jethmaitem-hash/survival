// usage: node h.js <script.js>  ; script exports async (pg, shot, log)
const { chromium, devices } = require('playwright');
(async () => {
  const spec = require(require('path').resolve(process.argv[2]));
  const b = await chromium.launch();
  const ctx = await b.newContext(spec.device ? devices[spec.device] : { viewport: spec.viewport || { width: 1280, height: 800 } });
  const pg = await ctx.newPage();
  // tests never talk to the real Firebase project: its SDK is blocked, so the game runs offline
  await ctx.route(/gstatic\.com|googleapis\.com|firebaseapp\.com|google\.com/, (r) => r.abort());
  const errs = [];
  pg.on('pageerror', e => errs.push('PAGEERR ' + e.message + ' @ ' + (e.stack||'').split('\n').slice(1,3).join(' | ')));
  pg.on('console', m => { if (m.type() === 'error' || m.type()==='warning') errs.push(m.type()+': ' + m.text()); });
  await pg.goto((process.env.GAME_URL || 'http://localhost:8765/index.html') + (spec.query || ''));
  if (spec.clear) { await pg.evaluate(() => localStorage.clear()); await pg.reload(); }
  // the game opens on the title screen; older specs get a ready-made hero that owns all basic classes
  await pg.waitForFunction(() => typeof UI !== 'undefined' && (UI.cur === 'menu' || UI.cur === 'create' || UI.cur === 'heroes' || UI.cur === 'title'), null, { timeout: 15000 });
  if (!spec.heroes) await pg.evaluate(() => { if (!Save.data.hero) { Save.createHero('Tester', 'warrior'); Save.data.hero.legacy = true; Save.validate(); Save.save(); } if (UI.cur !== 'menu') UI.showMenu(); });
  // the one-time story prologue would block tap-driven tests; tests that want it set spec.story
  if (!spec.story) await pg.evaluate(() => { storyData().seenIntro = true; Save.save(); });
  const dir = require('path').join(__dirname, 'shots') + '/'; require('fs').mkdirSync(dir, { recursive: true });
  const shot = (n) => pg.screenshot({ path: dir + n + '.png' });
  try { await spec.run(pg, shot, console.log); } catch (e) { console.log('TEST ERROR', e.message); }
  console.log('--- errors (' + errs.length + ')'); console.log([...new Set(errs)].slice(0, 25).join('\n'));
  await b.close();
})();
