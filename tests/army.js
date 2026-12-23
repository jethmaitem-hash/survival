// Build 25: each tower battle floor sends one finite army in squads (js/game/army.js).
module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  const r = await pg.evaluate(() => {
    UI.closeModals(); const out = { fail: [] }, F = (m) => out.fail.push(m);
    const T = towerData(); T.best = Math.max(T.best, 6); T.checkpoint = Math.max(T.checkpoint, 6);
    App.startRun({ mode: 'endless', classId: 'archmage', arena: 'grassland', startFloor: 6 }); const g = App.game, p = g.player;
    const free = () => { if (UI.cur === 'levelup') UI.pickChoice(0); if (UI.cur === 'ascend') UI.acts.ascend.call(UI, 'stay'); if (UI.cur === 'story') UI.acts.storyClose.call(UI); };
    let t = 0, spawnedAfter = 0, roles = {}, rally = false, maxAlive = 0;
    const step = (n) => { for (let i = 0; i < n; i++) { g.addBuff('invuln', 5, null, { invuln: true }); g.update(1 / 30); t += 1 / 30; free(); if (p.abilityCd <= 0) g.castAbility(false); if (p.ult >= 100) g.castAbility(true); } };
    step(30);
    const A = g.army; if (!A) { F('no army'); return out; }
    out.squads = A.total; out.need = A.need; out.soldiers = g.armyLeft();
    if (A.total < 3) F('squads ' + A.total);
    // formation: a squad starts marching; members hold slots
    const s0 = A.squads[0]; if (!s0 || (s0.state !== 'march' && s0.t < 1 && s0.members.every((e) => e.hp >= e.maxHp))) F('march');
    while (t < 160 && !g.floorCleared) {
      step(15);
      for (const e of g.enemies) if (e.sq) { roles[e.role] = 1; if (e.rallyT > 0) rally = true; }
      maxAlive = Math.max(maxAlive, g.enemies.filter((e) => e.sq).length);
      if (!A.queue.length) { const ids = new Set(A.squads.flatMap((s) => s.members.map((e) => e.id))); spawnedAfter = Math.max(spawnedAfter, g.enemies.filter((e) => !ids.has(e.id) && !e.summoned && !e.champion && !e.objective && e !== g.captain && !e.boss).length); }
    }
    out.t = Math.round(t); out.roles = Object.keys(roles).join(','); out.rally = rally; out.maxAlive = maxAlive; out.extra = spawnedAfter;
    if (!g.floorCleared) F('floor not cleared in 160s: kills ' + g.floorKills + '/' + A.need + ' captain ' + (g.captain ? (g.captain.dead ? 'dead' : Math.round(g.captain.hp) + '/' + Math.round(g.captain.maxHp) + ' d=' + Math.round(Math.hypot(g.captain.x - p.x, g.captain.y - p.y))) : 'none') + ' alive ' + g.enemies.filter((e) => !e.dead).length + ' reinf ' + A.reinf);
    if (spawnedAfter < 1) F('no endless stream beside the army'); // build 31: the endless stream runs beside the army
    for (const k of ['front', 'bearer']) if (!roles[k]) F('role ' + k);
    if (!roles.ranged && !roles.catch) F('no back line');
    if (!rally) F('no rally');
    if (A.sent < A.total) F('squads sent ' + A.sent + '/' + A.total);
    out.hud = g.waveInfo().step;
    return out;
  });
  log('army:', JSON.stringify(r));
  if (r.fail.length) throw new Error('army: ' + r.fail.join(', '));
  // build 28: 29 distinct lands (no repeat from floor 61), unique enemy sets and doctrine sets, doctrines work
  const d = await pg.evaluate(() => {
    const out = { fail: [] }, F = (m) => out.fail.push(m), L = allLands();
    if (L.length !== 29) F('lands ' + L.length);
    const secs = []; for (let w = 1; w <= 290; w += 10) secs.push(regionOf(w).R.id);
    if (new Set(secs).size !== 29) F('sections repeat: ' + secs.join(','));
    if (regionOf(295).R.id !== 'throne') F('finale');
    const sets = new Set(L.map((R) => R.ids.slice().sort().join(','))); if (sets.size !== L.length) F('enemy sets repeat');
    const ds = new Set(L.map((R) => (LAND_DOCTRINES[R.id] || []).slice().sort().join(','))); if (ds.size !== L.length) F('doctrine sets repeat');
    for (const R of L) { if (!ARENAS[R.arena]) F('arena ' + R.id); if ((REGION_PLACES[R.id] || []).length !== 10) F('places ' + R.id); for (const id of R.ids) if (!ENEMIES[id] || !(ENEMIES[id].w > 0 || ENEMIES[id].xp >= 1)) F('enemy ' + R.id + ':' + id); }
    const used = new Set(Object.values(LAND_DOCTRINES).flat()); for (const k in DOCTRINES) if (!used.has(k)) F('unused doctrine ' + k);
    // a hunting party binds; dash breaks free; bound hits deal +50%
    const T = towerData(); T.best = Math.max(T.best, 64); T.checkpoint = Math.max(T.checkpoint, 64);
    App.startRun({ mode: 'endless', classId: 'warrior', arena: 'grassland', startFloor: 64 }); const g = App.game, p = g.player;
    if (g.arenaId !== 'mire') F('floor 64 land ' + g.arenaId);
    const A = g.buildArmy(64); out.docs = A.queue.map((q) => q.doc).join(',');
    if (!A.queue.some((q) => q.some((u) => u.type === 'hooker'))) F('chain gang hookers');
    p.bindImmune = 0; p.iframes = 0; if (!g.bindPlayer(1.5) || !(p.rootT > 0)) F('bind');
    const x0 = p.x; for (let i = 0; i < 10; i++) { Input.moveVec = () => ({ x: 1, y: 0 }); g.updatePlayer(1 / 30); }
    if (Math.abs(p.x - x0) > 2) F('moved while bound');
    p.dashCd = 0; g.playerDash({ x: 1, y: 0 }); if (p.rootT > 0) F('dash did not break free');
    const sq = { members: [] }, src = { sq, def: ENEMIES.netter }; p.rootT = 1; p.iframes = 0; p.dashT = 0; const h0 = p.hp; g.hurtPlayer(10, 'physical', src); out.boundHit = +(h0 - p.hp).toFixed(1);
    // build 29: endless reinforcements once the host is on the field; Tower's Mercy for an under-powered hero
    g.over = true;
    const T2 = towerData(); T2.best = Math.max(T2.best, 124); T2.checkpoint = Math.max(T2.checkpoint, 124);
    App.startRun({ mode: 'endless', classId: 'archmage', arena: 'grassland', startFloor: 124 }); const h = App.game, q = h.player;
    for (let i = 0; i < 60 * 150 && !(h.army && h.army.reinf > 0); i++) { h.addBuff('invuln', 5, null, { invuln: true }); if (UI.cur) UI.closeModals(); h.paused = false; h.update(1 / 60); if (h.captain && !h.captain.dead) h.captain.hp = 1e9; if (i % 120 === 0) for (const e of h.enemies.slice()) if (!e.dead && e !== h.captain) h.dealDamage(e, 1e13, { raw: true, noCrit: true }); }
    out.reinf = h.army && h.army.reinf; out.q = h.army && h.army.queue.length; out.kills = h.floorKills; out.alive = h.enemies.filter((e) => !e.dead).length; if (!(out.reinf > 0)) F('no reinforcements ' + JSON.stringify({ q: out.q, kills: out.kills, alive: out.alive, cleared: h.floorCleared, wave: h.wave, kind: floorPlan(h.wave).kind, md: h.army && h.army.mainDone, t: h.army && Math.round(h.army.t), boss: !!h.boss }));
    out.mercy = +h.threatDmg().toFixed(3); if (!(out.mercy < 0.5)) F('no mercy for a gear-less hero on floor 124');
    out.cap = h.mercyCap; if (!h.mercyCap) F('no blow cap');
    h.over = true;
    App.startRun({ mode: 'endless', classId: 'archmage', arena: 'grassland' }); if (App.game.threatDmg() < 1) F('mercy on floor 1'); App.game.over = true;
    return out;
  });
  log('lands & doctrines:', JSON.stringify(d));
  if (d.fail.length) throw new Error('lands/doctrines: ' + d.fail.join(', '));
  // a Feat card on the level-up screen (it once crashed the path line)
  const ok = await pg.evaluate(() => { const g = App.game; g.rollChoices = () => [{ type: 'card', id: 'ft_giant', rarity: 'epic' }, { type: 'card', id: 'aw_echo', rarity: 'legendary' }, { type: 'heal' }]; try { UI.showLevelUp(g, 'level'); return /Feat/.test(document.body.innerText) && /Awakening/.test(document.body.innerText); } catch (e) { return String(e); } });
  log('feat level-up card:', ok);
  await shot('army_levelup_feat');
  if (ok !== true) throw new Error('feat card: ' + ok);
} };
