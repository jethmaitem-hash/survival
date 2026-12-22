// Schools (element attunement per path) and branch specialties.
module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  await pg.evaluate(() => { UI.closeModals(); UI.hide(); });
  const r = await pg.evaluate(() => {
    const out = { fail: [] }, F = (m) => out.fail.push(m);
    const start = (cls) => { App.startRun({ mode: 'endless', classId: cls, arena: 'grassland' }); const g = App.game; g.addBuff('invuln', 1e6, null, { invuln: true }); g.enemies.length = 0; return g; };
    const give = (g, id, n) => { for (let i = 0; i < n; i++) g.applyChoice({ type: 'card', id, rarity: 'common' }); };
    // mage: no attunement at first, Pyromancy ranks -> fire
    let g = start('mage');
    if (g.player.attuned) F('attuned at start');
    out.mageBase = g.attackElement(g.player.attack);
    give(g, 'm_ignite', 2); give(g, 'm_power', 1);
    out.mageFire = g.player.attuned; if (g.attackElement(g.player.attack) !== 'fire') F('mage fire attune');
    give(g, 'm_frost', 5); out.mageFrost = g.player.attuned; if (g.player.attuned !== 'ice') F('mage switches to frost');
    // projectiles carry the attuned element
    const e0 = g.spawnEnemy('zombie', g.player.x + 120, g.player.y, { force: true }); g.player.aim = 0; g.player.atkT = 0;
    g.performAttack ? g.performAttack() : null;
    // shatter: frozen foes take more
    g.applyRunFlags(); g.player.runFlags.add.shatter = 0.3; g.applyRunFlags();
    const a = g.spawnEnemy('zombie', g.player.x + 300, g.player.y, { force: true }); a.hp = a.maxHp = 1e9;
    const b = g.spawnEnemy('zombie', g.player.x + 300, g.player.y + 60, { force: true }); b.hp = b.maxHp = 1e9; b.frozenT = 5;
    const Math_r = Math.random; Math.random = () => 0.99;
    const da = g.dealDamage(a, 100, { noCrit: true }), db = g.dealDamage(b, 100, { noCrit: true });
    Math.random = Math_r;
    out.shatter = +(db / da).toFixed(2); if (db / da < 1.25) F('shatter');
    // burn spread on kill
    g = start("mage"); g.applyRunFlags(); g.player.runFlags.add.burnSpread = 2; g.applyRunFlags();
    const v = g.spawnEnemy('zombie', g.player.x + 300, g.player.y, { force: true });
    const n1 = g.spawnEnemy('zombie', g.player.x + 340, g.player.y, { force: true }), n2 = g.spawnEnemy('zombie', g.player.x + 300, g.player.y + 50, { force: true });
    g.applyBurn(v, 50); g.killEnemy(v);
    out.spread = [n1, n2].filter((e) => e.burn.t > 0).length; if (out.spread !== 2) F('burn spread');
    // classes with a true element keep it
    g = start('stormcaller'); give(g, 'm_ignite', 3); out.storm = g.attackElement(g.player.attack); if (out.storm !== 'lightning') F('stormcaller keeps lightning');
    g = start('elementalist'); out.elem = g.attackElement(g.player.attack); if (out.elem !== 'cycle') F('elementalist cycles');
    // warrior: Fury ranks -> blood; specialty knight -> holy default
    g = start('warrior'); out.warBase = g.attackElement(g.player.attack); if (out.warBase !== 'physical') F('warrior base physical');
    const fury = RUN_CARDS.warrior.filter((c) => c.path === 'com' && c.tier === 1).map((c) => c.id);
    give(g, fury[0], 2); give(g, fury[1], 1); out.warFury = g.player.attuned; if (out.warFury !== 'blood') F('warrior blood');
    g = start('knight'); out.knight = g.player.specialty && g.player.specialty.id; if (out.knight !== 'knight') F('knight specialty');
    if (g.attackElement(g.player.attack) !== 'holy') F('knight holy'); if (!(g.player.flags.holyHeal >= 0.03)) F('knight holyHeal');
    g = start('paladin'); if (!g.player.specialty || g.player.specialty.id !== 'knight') F('paladin inherits specialty');
    g = start('ninja'); out.ninja = g.attackElement(g.player.attack); if (out.ninja !== 'poison') F('ninja venom');
    // specialty favours its school
    g = start('knight'); let fav = 0, tot = 0;
    for (let i = 0; i < 300; i++) for (const c of g.rollChoices('level')) if (c.type === 'card') { tot++; if (CARD_BY_ID[c.id].path === 'def') fav++; }
    out.knightDefShare = +(fav / tot).toFixed(2); if (fav / tot < 0.36) F('specialty favour');
    // every Advanced class has a specialty
    for (const C of Object.values(CLASSES)) if (C.tier >= 2 && !specialtyOf(C.id)) F('no specialty ' + C.id);
    // one chest per floor: ordinary, elite and champion kills drop none; the Floor Captain drops the Stage Chest
    g = start('warrior');
    for (let i = 0; i < 600; i++) { const e = g.spawnEnemy('zombie', g.player.x + 200, g.player.y, { force: true }); e.elite = i % 5 === 0; if (i % 50 === 0) { e.champion = true; e.elite = true; } g.killEnemy(e); }
    out.randomChests = g.pickups.filter((k) => k.type.endsWith('chest')).length; if (out.randomChests) F('random chests');
    const cap = g.spawnEnemy('zombie', g.player.x + 200, g.player.y, { force: true }); cap.elite = true; cap.captain = true; g.killEnemy(cap);
    if (g.pickups.filter((k) => k.type.endsWith('chest')).length !== 1) F('captain stage chest');
    // level-up cards show their path line; the tree view lists every path
    g.pickups.length = 0; g.enemies.length = 0; g.levelUpQueue = 0; g.chestQueue.length = 0;
    UI.lvTreeOpen = false; UI.showLevelUp(g, 'level');
    out.pathLines = document.querySelectorAll('.levelup .card .pathline').length;
    UI.acts.lvTree.call(UI); out.treeCols = document.querySelectorAll('.utree .tcol').length; if (out.treeCols !== 3) F('tree cols');
    UI.acts.lvTree.call(UI); if (!document.querySelector('.levelup .card')) F('tree back'); UI.hide(); g.paused = false;
    return out;
  });
  log(JSON.stringify(r));
  if (r.fail.length) throw new Error('FAIL ' + r.fail.join(', '));
  await pg.evaluate(() => { App.toMenu(); UI.closeModals(); UI.showKit(); });
  await pg.waitForTimeout(300); await shot('spec_kit');
  const html = await pg.evaluate(() => document.body.innerHTML.includes('Specialties') && document.body.innerHTML.includes('School of'));
  log('kit shows specialties', html); if (!html) throw new Error('FAIL kit text');
} };
