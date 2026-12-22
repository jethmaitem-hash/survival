// Build 25: each tower battle floor sends one finite army in squads (js/game/army.js).
module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  const r = await pg.evaluate(() => {
    UI.closeModals(); const out = { fail: [] }, F = (m) => out.fail.push(m);
    const T = towerData(); T.best = Math.max(T.best, 6); T.checkpoint = Math.max(T.checkpoint, 6);
    App.startRun({ mode: 'endless', classId: 'archmage', arena: 'grassland', startFloor: 6 }); const g = App.game, p = g.player;
    const free = () => { if (UI.cur === 'levelup') UI.pickChoice(0); if (UI.cur === 'ascend') UI.acts.ascend.call(UI, 'stay'); if (UI.cur === 'story') UI.acts.storyClose.call(UI); };
    let t = 0, spawnedAfter = 0, roles = {}, rally = false, maxAlive = 0;
    const step = (n) => { for (let i = 0; i < n; i++) { g.addBuff('invuln', 5); g.update(1 / 30); t += 1 / 30; free(); if (p.abilityCd <= 0) g.castAbility(false); if (p.ult >= 100) g.castAbility(true); } };
    step(30);
    const A = g.army; if (!A) { F('no army'); return out; }
    out.squads = A.total; out.need = A.need; out.soldiers = g.armyLeft();
    if (A.total < 3) F('squads ' + A.total);
    // formation: a squad starts marching; members hold slots
    const s0 = A.squads[0]; if (!s0 || s0.state !== 'march' && s0.t < 1) F('march');
    while (t < 160 && !g.floorCleared) {
      step(15);
      for (const e of g.enemies) if (e.sq) { roles[e.role] = 1; if (e.rallyT > 0) rally = true; }
      maxAlive = Math.max(maxAlive, g.enemies.filter((e) => e.sq).length);
      if (!A.queue.length) { const ids = new Set(A.squads.flatMap((s) => s.members.map((e) => e.id))); spawnedAfter = Math.max(spawnedAfter, g.enemies.filter((e) => !ids.has(e.id) && !e.summoned && !e.champion && !e.objective && e !== g.captain && !e.boss).length); }
    }
    out.t = Math.round(t); out.roles = Object.keys(roles).join(','); out.rally = rally; out.maxAlive = maxAlive; out.extra = spawnedAfter;
    if (!g.floorCleared) F('floor not cleared in 160s');
    if (spawnedAfter > 0) F('foes spawned outside the army: ' + spawnedAfter);
    for (const k of ['front', 'ranged', 'bearer']) if (!roles[k]) F('role ' + k);
    if (!rally) F('no rally');
    if (A.sent !== A.total) F('squads sent ' + A.sent + '/' + A.total);
    out.hud = g.waveInfo().step;
    return out;
  });
  log('army:', JSON.stringify(r));
  if (r.fail.length) throw new Error('army: ' + r.fail.join(', '));
  // a Feat card on the level-up screen (it once crashed the path line)
  const ok = await pg.evaluate(() => { const g = App.game; g.rollChoices = () => [{ type: 'card', id: 'ft_giant', rarity: 'epic' }, { type: 'card', id: 'aw_echo', rarity: 'legendary' }, { type: 'heal' }]; try { UI.showLevelUp(g, 'level'); return /Feat/.test(document.body.innerText) && /Awakening/.test(document.body.innerText); } catch (e) { return String(e); } });
  log('feat level-up card:', ok);
  await shot('army_levelup_feat');
  if (ok !== true) throw new Error('feat card: ' + ok);
} };
