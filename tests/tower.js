// The Hollow Tower: floor clearing, stairway travel, sections, guardians,
// checkpoints, starting from a checkpoint, story cards, the floor-300 king,
// adaptive threat and the no-XP-loss pickup cap.
module.exports = { viewport: { width: 400, height: 800 }, clear: true, story: true, async run(pg, shot, log) {
  await pg.evaluate(() => { UI.closeModals(); UI.hide(); });
  const free = () => pg.evaluate(() => { if (UI.cur && UI.cur !== 'menu') { if (UI.cur === 'levelup') UI.pickChoice(0); else if (UI.cur === 'story') UI.acts.storyClose.call(UI); else if (UI.cur === 'ascend') UI.acts.ascend.call(UI, 'stay'); } });
  // ---- start: prologue shows once, floor 1 ----
  const s0 = await pg.evaluate(() => {
    App.startRun({ mode: 'endless', classId: 'warrior' }); const g = App.game;
    for (let i = 0; i < 30; i++) g.update(1 / 60);
    return { cur: UI.cur, wave: g.wave, arena: g.arenaId, info: g.waveInfo() };
  });
  log('start', JSON.stringify(s0));
  await shot('t_prologue');
  await free();
  // ---- clear floor 1 by kills, stairway, travel ----
  const s1 = await pg.evaluate(() => {
    const g = App.game, p = g.player; g.addBuff('invuln', 1e5, null, { invuln: true });
    g.floorKills = floorNeed(1); g.captain = { dead: true }; g.captainDown = true; // captain covered in heroes.js
    for (let i = 0; i < 5; i++) g.update(1 / 60);
    const gate = !!g.gate, info = g.waveInfo();
    g.render(App.ctx, App.W, App.H, App.dpr);
    return { gate, info, gx: g.gate && Math.round(g.gate.x) };
  });
  log('floor1 cleared', JSON.stringify(s1));
  await shot('t_stairway');
  const s2 = await pg.evaluate(() => {
    const g = App.game, p = g.player; p.x = g.gate.x; p.y = g.gate.y;
    for (let i = 0; i < 120; i++) { g.update(1 / 60); if (UI.cur === 'levelup') UI.pickChoice(0); }
    return { wave: g.wave, kills: g.floorKills, gate: !!g.gate, fade: +g.fade.toFixed(2), best: towerData().best };
  });
  log('floor2', JSON.stringify(s2));
  // ---- walk floors 2..9 and reach the guardian on 10 ----
  const s3 = await pg.evaluate(() => {
    const g = App.game, p = g.player, out = [];
    for (let f = 2; f < 10; f++) {
      g.floorKills = floorNeed(g.wave); g.captain = { dead: true }; g.captainDown = true; for (let i = 0; i < 3; i++) g.update(1 / 60);
      g.gate.t = 99; for (let i = 0; i < 80; i++) { g.update(1 / 60); if (UI.cur === 'levelup') UI.pickChoice(0); if (UI.cur === 'ascend') UI.acts.ascend.call(UI, 'stay'); }
      out.push(g.wave);
    }
    for (let i = 0; i < 60 * 5; i++) { g.update(1 / 60); if (UI.cur === 'levelup') UI.pickChoice(0); if (UI.cur === 'ascend') UI.acts.ascend.call(UI, 'stay'); }
    return { floors: out, boss: g.boss && g.boss.bdef.id, card: g.bossCard && g.bossCard.title, hp: g.boss && Math.round(g.boss.maxHp) };
  });
  log('to guardian', JSON.stringify(s3));
  await pg.evaluate(() => { const g = App.game; g.bossCard = { name: g.boss.name, title: 'Guardian of the Stone Shard', taunt: STORY.shards.golem.taunt, color: '#c0b090', t: 2, dur: 4.2 }; g.render(App.ctx, App.W, App.H, App.dpr); });
  await shot('t_guardian_card');
  // ---- kill the guardian: shard, checkpoint, stairs into the forest ----
  const s4 = await pg.evaluate(() => {
    const g = App.game; g.boss.stance = 0; g.boss.entering = 0; g.dealDamage(g.boss, g.boss.hp * 10 + 1, { raw: true, noCrit: true });
    for (let i = 0; i < 60 * 8; i++) { g.update(1 / 60); if (UI.cur === 'levelup') UI.pickChoice(0); if (UI.cur === 'ascend') UI.acts.ascend.call(UI, 'stay'); }
    const gate = !!g.gate; if (g.gate) g.gate.t = 99;
    for (let i = 0; i < 80; i++) { g.update(1 / 60); if (UI.cur === 'levelup') UI.pickChoice(0); }
    g.render(App.ctx, App.W, App.H, App.dpr);
    return { gate, wave: g.wave, arena: g.arenaId, theme: g.theme && g.theme.name, shards: shardCount(), checkpoint: towerData().checkpoint };
  });
  log('after guardian', JSON.stringify(s4));
  await shot('t_forest');
  // ---- XP never lost at the pickup cap ----
  const s5 = await pg.evaluate(() => {
    const g = App.game; let before = 0;
    for (let i = 0; i < 700; i++) g.spawnPickup('coin', 100 + i, 100, 1);
    const tot = () => g.pickups.filter((k) => k.type === 'xp').reduce((a, k) => a + k.val, 0) + g.player.xp + g.player.level * 1e6;
    before = tot(); const lv = g.player.level;
    for (let i = 0; i < 50; i++) g.spawnXp(3000, 3000, 2);
    return { pickups: g.pickups.length, gainedOrBanked: tot() - before > 0 || g.player.level > lv };
  });
  log('xp cap', JSON.stringify(s5));
  // ---- threat adapts to a huge DPS ----
  const s6 = await pg.evaluate(() => {
    const g = App.game; const th0 = g.threat.hp;
    for (let i = 0; i < 20; i++) { g.totalDamage = (g.totalDamage || 0) + 1e6; g.threat.t = 1; g.updateThreat(0); }
    const e = g.spawnEnemy('orc', g.player.x + 400, g.player.y, { force: true });
    return { th0, th: +g.threat.hp.toFixed(1), orcHp: Math.round(e.maxHp), hud: g.waveInfo().label };
  });
  log('threat', JSON.stringify(s6));
  // ---- start from the checkpoint ----
  const s7 = await pg.evaluate(() => {
    const cp = towerData().checkpoint; let err = null; const ce = console.error; console.error = (e) => { err = String(e && e.stack || e); ce(e); };
    App.game.over = true; App.startRun({ mode: 'endless', classId: 'warrior', startFloor: 11 }); const g = App.game; console.error = ce;
    for (let i = 0; i < 60; i++) g.update(1 / 60);
    return { cp, err, wave: g.wave, arena: g.arenaId, level: g.player.level, queue: g.levelUpQueue + (UI.cur === 'levelup' ? 1 : 0), armory: g.player.armory.length };
  });
  log('checkpoint start', JSON.stringify(s7));
  await free();
  // ---- the summit: floor 300 is the Hollow King ----
  const s8 = await pg.evaluate(() => {
    const g = App.game; g.addBuff('invuln', 1e5, null, { invuln: true });
    const G = floorGuardian(TOWER_FLOORS), G6 = floorGuardian(60), r = regionOf(TOWER_FLOORS - 5);
    g.wave = TOWER_FLOORS; g.queueGuardian(TOWER_FLOORS);
    for (let i = 0; i < 60 * 5; i++) { g.update(1 / 60); if (UI.cur === 'levelup') UI.pickChoice(0); }
    const b = g.boss; const card = g.bossCard && g.bossCard.title;
    for (const a of b.bdef.attacks) { g.bossAttack(b, a, 0, 200); for (let i = 0; i < 100; i++) { g.update(1 / 60); if (UI.cur === 'levelup') UI.pickChoice(0); } b.state = 'move'; }
    g.render(App.ctx, App.W, App.H, App.dpr);
    return { G, G6, land995: r.R.id, boss: b.bdef.id, card };
  });
  log('summit', JSON.stringify(s8));
  await shot('t_king');
  const s9 = await pg.evaluate(() => {
    const g = App.game; g.boss.stance = 0; g.boss.entering = 0; g.dealDamage(g.boss, g.boss.hp * 10 + 1, { raw: true, noCrit: true });
    for (let i = 0; i < 60 * 10; i++) { g.update(1 / 60); if (UI.cur === 'levelup') UI.pickChoice(0); }
    return { cur: UI.cur, king: storyData().kingDefeated };
  });
  log('king defeated', JSON.stringify(s9));
  await shot('t_epilogue');
  await free();
  // ---- unique guardians: every guardian floor 60..990 is different ----
  const u = await pg.evaluate(() => {
    const names = new Set(), sets = new Set(), looks = {}, els = {}; let summons = 0, n = 0;
    for (let f = 60; f < TOWER_FLOORS; f += 10) { const G = floorGuardian(f), B = BOSSES[G.id]; n++; names.add(B.name); sets.add(B.attacks.slice().sort().join() + '|' + B.evoAttacks.slice().sort().join()); looks[ENEMY_LOOKS[G.id].p.name] = (looks[ENEMY_LOOKS[G.id].p.name] || 0) + 1; els[B.element] = (els[B.element] || 0) + 1; if (B.attacks.concat(B.evoAttacks).some((a) => SUMMON_ATTACKS.has(a)) || B.affixes.includes('summoner')) summons++; }
    return { n, names: names.size, sets: sets.size, looks, els, summons, sample: [60, 70, 80, 90].map((f) => BOSSES[floorGuardian(f).id].name) };
  });
  log('unique guardians', JSON.stringify(u));
  // ---- duel: no adds, ring, every generated attack runs ----
  for (const f of [60, 70, 80]) {
    const d = await pg.evaluate((f) => {
      App.game.over = true; App.startRun({ mode: 'endless', classId: 'mage' }); const g = App.game; UI.hide(); g.paused = false;
      g.addBuff('invuln', 1e5, null, { invuln: true });
      for (let i = 0; i < 120; i++) g.update(1 / 60);
      const before = g.enemies.length;
      g.wave = f; g.queueGuardian(f);
      const fr = () => { if (UI.cur === 'levelup') UI.pickChoice(0); else if (UI.cur === 'ascend') UI.acts.ascend.call(UI, 'stay'); else if (UI.cur === 'story') UI.acts.storyClose.call(UI); };
      for (let i = 0; i < 60 * 5; i++) { g.update(1 / 60); fr(); }
      const b = g.boss; if (!b) return { f, err: 'no boss', cur: UI.cur, warn: !!g.bossWarn };
      for (const a of b.bdef.attacks.concat(b.bdef.evoAttacks)) { g.bossAttack(b, a, 0, 200); for (let i = 0; i < 90; i++) { g.update(1 / 60); fr(); } b.state = 'move'; }
      for (let i = 0; i < 60 * 4; i++) { g.update(1 / 60); fr(); }
      const oth = g.enemies.filter((e) => e !== b && !e.dead && !e.wardOf), others = oth.length + ':' + [...new Set(oth.map((e) => e.type + (e.summoned ? 's' : '')))].join('/');
      g.player.x = g.duelRing.x + 2000; g.update(1 / 60); const inRing = Math.hypot(g.player.x - g.duelRing.x, g.player.y - g.duelRing.y) <= g.duelRing.r;
      g.render(App.ctx, App.W, App.H, App.dpr);
      return { f, name: b.name, before, others, ring: !!g.duelRing, inRing, atk: b.bdef.attacks.concat(b.bdef.evoAttacks) };
    }, f);
    log('duel', JSON.stringify(d));
    await shot('t_duel_' + f);
  }
  // ---- menus ----
  await pg.evaluate(() => { App.game.over = true; App.toMenu && App.toMenu(); UI.showMenu(); UI.acts.go.call(UI, 'story'); });
  await shot('t_story_screen');
  await pg.evaluate(() => { Save.data.lastMode = 'endless'; UI.showPlay(); });
  await shot('t_play_floors');
}};
