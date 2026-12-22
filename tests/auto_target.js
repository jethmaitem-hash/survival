// Auto target (build 14): sticky lock, priority modes, aim lead, toggle button, migration.
module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  await pg.evaluate(() => { UI.closeModals(); UI.hide(); App.startRun({ mode: 'endless', classId: 'archer', arena: 'grassland' }); });
  await pg.waitForTimeout(600);
  const r = await pg.evaluate(() => {
    const out = { fail: [] }, F = (m) => out.fail.push(m), g = App.game, p = g.player, s = g.settings;
    g.addBuff('invuln', 1e6, null, { invuln: true });
    for (const e of g.enemies.slice()) e.dead = true; g.enemies = g.enemies.filter((e) => !e.dead);
    const mk = (type, dx, dy) => { const e = g.spawnEnemy(type, p.x + dx, p.y + dy, { force: true }); e.speed = 0; return e; };
    out.default = s.autoAim + '/' + s.targetPri; if (s.autoAim !== true) F('auto target off by default');
    const a = mk('zombie', 200, 0), b = mk('zombie', 0, 260), weak = mk('zombie', -300, 0), big = mk('zombie', 0, -320);
    weak.hp = 1; big.elite = true; big.hp = big.maxHp = 5000;
    s.targetPri = 'smart'; p.lock = null; g.updatePlayer ? 0 : 0;
    const U = () => { g.rebuildGrid(); return g.updateLock(520 * p.stats.range); };
    const L1 = U(); if (L1 !== a) F('smart picks nearest');
    // sticky: a slightly closer foe does not steal the lock
    b.x = p.x; b.y = p.y + 190; if (U() !== a) F('lock flickers');
    // something right on top of you takes priority
    b.y = p.y + 40; if (U() !== b) F('adjacent threat ignored');
    b.y = p.y + 260;
    s.targetPri = 'weakest'; p.lock = null; if (U() !== weak) F('weakest');
    s.targetPri = 'strongest'; p.lock = null; if (U() !== big) F('strongest');
    // weapons follow the lock
    g.rebuildGrid(); if (g.focusTarget(520 * p.stats.range) !== big) F('weapons ignore lock');
    // lock released when the target dies
    big.dead = true; g.enemies = g.enemies.filter((e) => !e.dead); const L2 = U(); if (!L2 || L2 === big) F('dead lock kept');
    // lead on a moving target
    a.vx = 0; a.vy = 300; const q = g.aimPoint(a); out.lead = Math.round(q.y - (a.y - 12)); if (out.lead <= 0) F('no aim lead');
    // cycle through all modes back to smart, button label follows
    s.autoAim = true; s.targetPri = 'smart'; const seen = [];
    for (let i = 0; i < 5; i++) { g.cycleTargetMode(); seen.push(document.querySelector('#tb-target .tg-m').textContent); }
    out.cycle = seen.join(','); if (out.cycle !== 'NEAR,LOW,BIG,OFF,AUTO') F('cycle ' + out.cycle);
    // migration: an old save with desktop auto aim off gets auto target on once
    const d = Save.data; d.settings.autoAim = false; delete d.settings.aimV; Save.validate(); if (d.settings.autoAim !== true) F('aim migration');
    d.settings.autoAim = false; Save.validate(); if (d.settings.autoAim !== false) F('migration repeats');
    d.settings.autoAim = true; s.targetPri = 'smart'; p.lock = null;
    return out;
  });
  console.log('AIM', JSON.stringify(r));
  // live: archer fires at a moving pack with auto target
  await pg.evaluate(() => { const g = App.game, p = g.player; for (let i = 0; i < 6; i++) { const e = g.spawnEnemy('zombie', p.x + 160 + i * 25, p.y - 60 + (i % 3) * 50, { force: true }); } if (typeof HUD !== 'undefined') HUD.updateTargetBtn(); });
  await pg.waitForTimeout(1500); await shot('auto_target');
  const hit = await pg.evaluate(() => ({ lock: !!App.game.player.lock, kills: App.game.kills }));
  console.log('AIMLIVE', JSON.stringify(hit));
  if (r.fail.length || !hit.lock) throw new Error('FAIL ' + r.fail.join(', ') + (hit.lock ? '' : ' no live lock'));
} };
