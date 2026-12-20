module.exports = { async run(pg, shot, log) {
  await pg.evaluate(() => { UI.closeModals(); UI.hide(); });
  const ids = await pg.evaluate(() => Object.keys(CLASSES));
  for (const id of ids) {
    const r = await pg.evaluate(async (id) => {
      try {
        App.startRun({ mode: 'endless', classId: id, arena: 'grassland' });
        const g = App.game; g.wave = 12; g.player.iframes = 99;
        for (let i = 0; i < 25; i++) g.spawnEnemy(pick(['zombie','orc','darkknight','venom']), g.player.x + rand(-250,250), g.player.y + rand(-250,250));
        for (let i = 0; i < 60; i++) { g.update(1/60); }
        g.castAbility(false); g.player.ult = 100; g.castAbility(true);
        for (let i = 0; i < 300; i++) { g.update(1/60); if (UI.cur === 'levelup') { UI.pickChoice(0); } }
        g.render(App.ctx, App.W, App.H, App.dpr);
        return { id, kills: g.kills, allies: g.allies.length, ok: true };
      } catch (e) { return { id, err: e.message + ' ' + (e.stack||'').split('\n')[1] }; }
    }, id);
    if (r.err) log(JSON.stringify(r));
  }
  log('classes done');
  for (const [w, label] of [[10,'b10'],[20,'b20'],[30,'b30'],[40,'b40']]) {
    const r = await pg.evaluate(async (w) => {
      try {
        App.startRun({ mode: 'endless', classId: 'warrior', arena: 'ruins' });
        const g = App.game; g.wave = w - 1; g.nextWave(); g.addBuff('invuln', 99999, null, { invuln: true });
        const fr = () => { if (UI.cur === 'levelup') UI.pickChoice(0); else if (UI.cur === 'ascend') UI.acts.ascend.call(UI, 'stay'); };
        for (let i = 0; i < 60 * 8; i++) { g.update(1/60); fr(); }
        const b = g.boss; if (!b) return { err: 'no boss' };
        const name = b.name;
        // damage boss in steps through phases while simulating
        for (let s = 0; s < 14 && !b.dead; s++) { b.stance = 0; b.untargetable = false; b.warded = false; g.dealDamage(b, b.maxHp * 0.11, { raw: true, noCrit: true }); for (let i = 0; i < 120; i++) { g.update(1/60); fr(); } }
        return { over: g.over, name, phase: b.phase, dead: b.dead, bossKills: g.bossKills, pickups: g.pickups.filter(k=>k.type==='bosschest').length };
      } catch (e) { return { err: e.message + ' ' + (e.stack||'').split('\n').slice(1,3).join('|') }; }
    }, w);
    log(label, JSON.stringify(r));
  }
}};
