// New systems: wave themes, trials, boss affixes + Lich, ability/limit-break
// upgrades, in-run gear equipping, per-wave banking, in-run ascension.
module.exports = { viewport: { width: 1280, height: 800 }, clear: true, async run(pg, shot, log) {
  await pg.evaluate(() => { UI.closeModals(); UI.hide(); });
  const step = (n) => pg.evaluate((n) => { const g = App.game; for (let i = 0; i < n; i++) { g.update(1 / 60); if (UI.cur === 'levelup') UI.pickChoice(0); } }, n);
  // ---- themes ----
  log('themes', JSON.stringify(await pg.evaluate(() => {
    App.startRun({ mode: 'endless', classId: 'warrior', arena: 'grassland' }); const g = App.game;
    g.player.iframes = 1e9; g.wave = 20; const seen = {};
    for (let i = 0; i < 12; i++) { g.nextWave(); if (g.theme) { seen[g.theme.id] = (seen[g.theme.id] || 0) + 1; const pool = g.wavePool(g.wave); const top = Object.entries(pool).sort((a, b) => b[1] - a[1])[0][0]; if (!g.theme.ids.includes(top)) return { err: 'theme not dominant', t: g.theme.id, top }; } if (g.bossWarn) { g.bossWarn = null; } }
    return { seen, bossOrder: g.bossOrder, goal: g.waveInfo().goal };
  })));
  // ---- trials ----
  log('trials', JSON.stringify(await pg.evaluate(() => {
    App.startRun({ mode: 'endless', classId: 'archer', arena: 'grassland' }); const g = App.game, p = g.player;
    g.addBuff('invuln', 1e5, null, { invuln: true }); g.wave = 12; const out = {};
    for (const t of TRIAL_IDS) {
      g.startTrial(t); const tr = g.trial; if (!tr) { out[t] = 'nostart'; continue; }
      for (let i = 0; i < 30; i++) g.update(1 / 60);
      if (t === 'shrine') { for (let i = 0; i < 60 * 11; i++) { p.x = tr.x; p.y = tr.y; g.update(1 / 60); if (UI.cur) { UI.hide(); g.paused = false; } } }
      else if (t === 'slaughter') g.kills += tr.need;
      else for (const e of tr.targets) g.dealDamage(e, e.hp + 10, { raw: true, noCrit: true });
      for (let i = 0; i < 10; i++) { g.update(1 / 60); if (UI.cur) { UI.hide(); g.paused = false; } }
      out[t] = g.trial ? 'still running' : 'ok';
    }
    // failure path
    g.startTrial('bounty'); g.trial.t = 0.01; g.update(1 / 60);
    return { out, done: g.trialsDone, failed: g.trialsFailed, empower: g.totemEmpower };
  })));
  await pg.evaluate(() => { const g = App.game; UI.hide(); g.paused = false; g.startTrial('totems'); for (let i = 0; i < 40; i++) g.update(1 / 60); g.render(App.ctx, App.W, App.H, App.dpr); });
  await shot('v_trial_totems');
  // ---- bosses: lich + every affix ----
  for (const id of ['lich', 'demonlord', 'golem', 'spiderqueen', 'dragon']) {
    const r = await pg.evaluate((id) => {
      try {
        App.startRun({ mode: 'endless', classId: 'mage', arena: 'ruins' }); const g = App.game;
        g.addBuff('invuln', 1e5, null, { invuln: true }); g.wave = 30;
        const b = g.spawnBoss(id, id === 'lich', 0, 1, id === 'lich' ? ['warded', 'summoner'] : [pick(BOSS_AFFIX_IDS), pick(BOSS_AFFIX_IDS)]);
        for (let i = 0; i < 90; i++) g.update(1 / 60);
        for (const a of b.bdef.attacks.concat(b.bdef.evoAttacks)) { g.bossAttack(b, a, 0, 200); for (let i = 0; i < 120; i++) { g.update(1 / 60); if (UI.cur) { UI.hide(); g.paused = false; } } b.state = 'move'; }
        let wardSeen = false;
        for (let s = 0; s < 14 && !b.dead; s++) {
          g.dealDamage(b, b.maxHp * 0.1, { raw: true, noCrit: true });
          if (b.warded) { wardSeen = true; for (const c of b.wardCrystals) g.dealDamage(c, c.hp + 1, { raw: true, noCrit: true }); }
          for (let i = 0; i < 90; i++) { g.update(1 / 60); if (UI.cur) { UI.hide(); g.paused = false; } }
        }
        return { id, name: b.name, phase: b.phase, dead: b.dead, wardSeen, affixes: b.affixes };
      } catch (e) { return { id, err: e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join('|') }; }
    }, id);
    log('boss', JSON.stringify(r));
  }
  await pg.evaluate(() => { App.startRun({ mode: 'endless', classId: 'mage', arena: 'ruins' }); const g = App.game; g.addBuff('invuln', 1e5, null, { invuln: true }); g.wave = 20; const b = g.spawnBoss('lich', false, 0, 0, ['warded']); for (let i = 0; i < 100; i++) g.update(1 / 60); g.dealDamage(b, b.maxHp * 0.45, { raw: true }); for (let i = 0; i < 40; i++) g.update(1 / 60); g.render(App.ctx, App.W, App.H, App.dpr); });
  await shot('v_lich_warded');
  // ---- level-up: class card hierarchy + limit break ----
  log('levelup', JSON.stringify(await pg.evaluate(() => {
    const tiersSeen = (g) => { const t = {}; for (let i = 0; i < 300; i++) for (const c of g.rollChoices('level')) if (c.type === 'card') { const C = CARD_BY_ID[c.id]; const k = c.lb ? 'limitbreak' : String(C.tier); t[k] = (t[k] || 0) + 1; } return t; };
    App.startRun({ mode: 'endless', classId: 'warrior', arena: 'grassland' }); let g = App.game, p = g.player;
    const basic = tiersSeen(g);
    for (const c of RUN_CARDS.warrior) if (c.tier === 1) p.upgrades[c.id] = c.max;
    const maxed = tiersSeen(g); // tier-1 warrior: still no Tier II (needs an Advanced class)
    App.startRun({ mode: 'endless', classId: 'knight', arena: 'grassland' }); g = App.game; p = g.player;
    const hv0 = p.flags.heavyEvery || 0;
    for (const id of ['w_edge', 'w_tempo', 'w_crush']) g.applyChoice({ type: 'card', id, rarity: 'common' });
    const knight = tiersSeen(g);
    const dm = p.stats.dmgMult; g.applyChoice({ type: 'card', id: 'w_shatter', rarity: 'epic' });
    const hv1 = p.flags.heavyEvery;
    g.applyChoice({ type: 'card', id: 'w_execute', rarity: 'epic' }); g.applyChoice({ type: 'card', id: 'w_execute', rarity: 'epic' });
    const knightT3 = tiersSeen(g); // knight is tier 2: keystones stay closed
    App.startRun({ mode: 'endless', classId: 'paladin', arena: 'grassland' }); g = App.game; p = g.player;
    for (const id of ['w_edge', 'w_tempo', 'w_crush', 'w_shatter', 'w_execute']) g.applyChoice({ type: 'card', id, rarity: 'common' });
    const pal = tiersSeen(g); g.applyChoice({ type: 'card', id: 'w_titan', rarity: 'legendary' });
    return { basic, maxed, knight, heavy: [hv0, hv1], knightT3, paladin: pal, paladinHeavy: p.flags.heavyEvery, info: g.choiceInfo({ type: 'card', id: 'w_titan', rarity: 'legendary' }), dmgMult: [dm, p.stats.dmgMult] };
  })));
  // ---- loot equip mid-run ----
  log('equip', JSON.stringify(await pg.evaluate(() => {
    App.startRun({ mode: 'endless', classId: 'warrior', arena: 'grassland' }); const g = App.game, p = g.player;
    const it = genItem(20, 0, 'epic', 'chest', 'warrior'); g.addItem(it);
    const hp0 = p.stats.maxHp, a0 = p.stats.armor;
    const ok = g.equipFound(it.id);
    UI.showPause(g);
    return { ok, equipped: Save.data.equipment.slots.chest && Save.data.equipment.slots.chest.id === it.id, stats: [hp0, p.stats.maxHp, a0, p.stats.armor], pending: g.itemsPending.length, lootUi: !!document.querySelector('.loot') };
  })));
  await pg.evaluate(() => { const g = App.game; for (let i = 0; i < 3; i++) g.addItem(genItem(10, 0, pick(['rare', 'epic']), null, 'warrior')); UI.hide(); g.paused = false; UI.showPause(g); });
  await shot('v_pause_loot');
  await pg.evaluate(() => UI.resumeGame());
  // ---- banking each wave ----
  log('bank', JSON.stringify(await pg.evaluate(() => {
    const d = Save.data; d.level = 1; d.xp = 0; const c0 = d.coins, k0 = d.stats.totalKills;
    App.startRun({ mode: 'endless', classId: 'warrior', arena: 'grassland' }); const g = App.game; g.addBuff('invuln', 1e5, null, { invuln: true });
    g.kills = 400; g.coins = 300; g.time = 300;
    const lv = []; for (let i = 0; i < 6; i++) { g.nextWave(); lv.push(d.level); }
    const xpMid = d.xp, lvMid = d.level, coinsMid = d.coins - c0;
    App.bankProgress(g); // idempotent
    const same = d.level === lvMid && d.xp === xpMid && d.coins - c0 === coinsMid;
    return { levels: lv, coinsBanked: coinsMid, killsBanked: d.stats.totalKills - k0, idempotent: same };
  })));
  // ---- in-run ascension ----
  log('ascend', JSON.stringify(await pg.evaluate(() => {
    const d = Save.data;
    App.startRun({ mode: 'endless', classId: 'warrior', arena: 'grassland' }); const g = App.game, p = g.player; g.addBuff('invuln', 1e5, null, { invuln: true });
    const lowBlocked = !g.canAscend(); g.addXp(5000); g.levelUpQueue = 0; const onFloor1 = g.canAscend(); if (!lowBlocked || !onFloor1) throw new Error('FAIL ascension should depend on run level only');
    g.update(1 / 60);
    const shown = UI.cur;
    return { lvl: p.level, lowBlocked, onFloor1, shown, opts: g.ascendOptions() };
  })));
  await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(300);
  await pg.evaluate(() => UI.showAscension(App.game)); await pg.waitForTimeout(600);
  await shot('v_ascend_mobile');
  await pg.setViewportSize({ width: 1280, height: 800 }); await pg.waitForTimeout(200);
  await pg.evaluate(() => UI.showAscension(App.game)); await pg.waitForTimeout(600);
  await shot('v_ascend_desktop');
  log('ascend2', JSON.stringify(await pg.evaluate(() => {
    const g = App.game, p = g.player, d = Save.data;
    const child = g.ascendOptions().find((o) => !o.unlocked) || g.ascendOptions()[0];
    UI.acts.ascend.call(UI, child.id);
    const after = { cls: g.classId, name: p.cls.name, attack: p.attack.name, trial: g.ascTrial && g.ascTrial.need, hp: Math.round(p.stats.maxHp) };
    for (let i = 0; i < 120; i++) { g.update(1 / 60); if (UI.cur === 'levelup') UI.pickChoice(0); }
    g.castAbility(false); p.ult = 100; g.castAbility(true);
    for (let i = 0; i < 60; i++) { g.update(1 / 60); if (UI.cur === 'levelup') UI.pickChoice(0); }
    const need = g.ascTrial ? g.ascTrial.need : 0;
    for (let i = 0; i < need; i++) { g.nextWave(); g.bossWarn = null; }
    return { child: child.id, after, unlocked: d.unlockedClasses.includes(child.id), current: d.currentClass, rec: d.classes[child.id] && d.classes[child.id].from, offerAgain: g.canAscend() };
  })));
  await pg.evaluate(() => { const g = App.game; for (let i = 0; i < 30; i++) g.update(1 / 60); g.render(App.ctx, App.W, App.H, App.dpr); });
  await shot('v_after_ascend');
  // ---- end of run: game over screen with totals ----
  log('end', JSON.stringify(await pg.evaluate(async () => {
    const g = App.game; g.player.dead = true; g.endRun(false);
    await new Promise((r) => setTimeout(r, 1700));
    return { cur: UI.cur, text: document.querySelector('.gameover') ? document.querySelector('.gameover').innerText.slice(0, 400).replace(/\n+/g, ' | ') : null };
  })));
  await shot('v_gameover');
}};
