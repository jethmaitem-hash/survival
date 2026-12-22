// Build 28: Combo Arts (js/game/combos.js): each art fires from its move order; a full chain gives OVERDRIVE.
module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  const r = await pg.evaluate(() => {
    UI.closeModals(); const out = { fail: [] }, F = (m) => out.fail.push(m);
    App.startRun({ mode: 'endless', classId: 'warrior', arena: 'grassland' }); const g = App.game, p = g.player;
    g.updateWaves = () => {}; g.enemies = [];
    const fired = []; const cf = g.comboFire.bind(g); g.comboFire = (a) => { fired.push(a); cf(a); };
    const tick = (n) => { for (let i = 0; i < n; i++) { g.addBuff('invuln', 5, null, { invuln: true }); if (UI.cur) UI.closeModals(); g.paused = false; g.update(1 / 60); } };
    const foe = (x, y) => { const e = g.spawnEnemy('orc', x, y, { force: true }); e.hp = e.maxHp = 1e7; return e; };
    tick(30); foe(p.x + 60, p.y);
    const art = (name, fn) => { const n = fired.length; fn(); if (!fired.slice(n).includes(name)) F(name); tick(130); };
    art('phantom', () => { p.abilityCd = 0; g.castAbility(false); tick(5); p.dashCd = 0; g.playerDash({ x: 1, y: 0 }); tick(20); });
    art('blitz', () => { p.dashCd = 0; g.playerDash({ x: -1, y: 0 }); tick(5); p.abilityCd = 0; g.castAbility(false); tick(5); });
    art('lunge', () => { p.dashCd = 0; g.playerDash({ x: 1, y: 0 }); tick(3); p.atkCd = 0; g.playerAttack(); tick(5); });
    art('finisher', () => { p.abilityCd = 0; g.castAbility(false); tick(10); p.ult = 100; g.castAbility(true); tick(5); });
    art('aftershock', () => { p.ult = 100; g.castAbility(true); tick(10); p.dashCd = 0; g.playerDash({ x: 0, y: 1 }); tick(20); });
    art('breaker', () => { const e = foe(p.x + 50, p.y); e.stunT = 2; g.dealDamage(e, 10, {}); });
    // a full chain unleashes Overdrive
    const C = g.comboState(); C.chain = 4; C.chainT = 5; g.comboFire('breaker');
    if (!g.hasBuff('overdrive') || C.chain !== 0) F('overdrive');
    out.fired = fired.join(',');
    UI.closeModals(); UI.showSkills(); if (document.querySelectorAll('.combo-arts .lo-card').length !== 6) F('combo arts list'); UI.closeModals();
    return out;
  });
  log('combos:', JSON.stringify(r));
  if (r.fail.length) throw new Error('combos: ' + r.fail.join(', '));
} };
