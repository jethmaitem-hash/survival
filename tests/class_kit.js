// Class-unique progression: cards, skill tree, gear all belong to one class line; plus touch skill controls.
module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  await pg.evaluate(() => { UI.closeModals(); UI.hide(); });
  const r = await pg.evaluate(() => {
    const out = { fail: [] }, F = (m) => out.fail.push(m);
    // ---- data integrity ----
    const ids = new Set();
    for (const a of BASE_CLASSES) for (const c of RUN_CARDS[a]) { if (ids.has(c.id)) F('dup card ' + c.id); ids.add(c.id); if (c.arch !== a) F('card arch ' + c.id); }
    for (const a of BASE_CLASSES) for (const p of PATH_IDS) {
      const cs = RUN_CARDS[a].filter((c) => c.path === p);
      if (cs.filter((c) => c.tier === 1).length < 3 || !cs.some((c) => c.tier === 2) || !cs.some((c) => c.tier === 3)) F('path tiers ' + a + p);
      if (!UNIQUE_IDS.some((u) => UNIQUES[u].arch === a && UNIQUES[u].path === p)) F('no unique ' + a + p);
      if (!setFor(a, p)) F('no set ' + a + p);
    }
    for (const C of Object.values(CLASSES)) { const T = getSkillTree(C.id); if (T.branches[0].name !== CLASS_PATHS[C.arch].off.name) F('tree branch ' + C.id); if (!T.nodes.some((n) => n.capstone)) F('no capstone ' + C.id); }
    out.cards = ids.size; out.uniques = UNIQUE_IDS.length; out.sets = Object.keys(EQ_SETS).length;
    // ---- gear is class-bound ----
    for (const a of BASE_CLASSES) for (let i = 0; i < 200; i++) {
      const it = genItem(60, 3, i % 2 ? 'legendary' : 'epic', null, a);
      if (it.arch !== a) F('item arch'); if (it.unique && UNIQUES[it.unique].arch !== a) F('unique arch ' + it.unique); if (it.set && EQ_SETS[it.set].arch !== a) F('set arch ' + it.set);
      if (it.stats[it.implicit] === undefined) F('implicit');
      for (const k in it.stats) if (!EQ_AFFIX[a].concat(SPOIL_AFFIX).some((x) => x[0] === k) && k !== it.implicit) F('foreign stat ' + a + k);
    }
    out.sample = genItem(30, 2, 'legendary', 'weapon', 'mage');
    // wrong-class gear does nothing
    App.startRun({ mode: 'endless', classId: 'warrior', arena: 'grassland' }); let g = App.game;
    const atk0 = g.player.stats.atk; const bow = genItem(80, 0, 'legendary', 'weapon', 'archer'); Save.data.equipment.slots.weapon = bow; g.refreshPermanent();
    if (g.player.stats.atk !== atk0) F('foreign weapon applied'); if (g.itemUsable(bow)) F('foreign usable');
    // unique "min" power: Titan's Edge -> Heavy Strike every 3rd
    Save.data.equipment.slots.weapon = Object.assign(genItem(10, 0, 'legendary', 'weapon', 'warrior'), { unique: 'titanedge', set: null }); g.refreshPermanent();
    out.titanHeavy = g.player.flags.heavyEvery; if (g.player.flags.heavyEvery !== 3) F('titanedge min');
    Save.data.equipment.slots.weapon = null; g.refreshPermanent();
    // drops always own line
    for (let i = 0; i < 50; i++) if (g.lootArch() !== 'warrior') F('loot arch');
    // ---- cards: only own line; specs only for own branch ----
    for (const cls of ['mage', 'necromancer', 'shadowblade', 'beastmaster']) {
      App.startRun({ mode: 'endless', classId: cls, arena: 'grassland' }); g = App.game;
      for (let i = 0; i < 200; i++) for (const c of g.rollChoices('level')) if (c.type === 'card') { const C = CARD_BY_ID[c.id]; if (C.arch !== g.player.cls.arch) F('foreign card ' + cls + c.id); if (C.tier === 'spec' && !Prog.lineage(cls).includes(C.branch)) F('foreign spec ' + cls + c.id); }
    }
    // weapon evolution needs the class's key card
    App.startRun({ mode: 'endless', classId: 'archer', arena: 'grassland' }); g = App.game;
    const wid = weaponsForArch('archer').find((id) => WEAPONS[id].evo); g.addArmoryWeapon(wid, 'rare'); const w = g.player.armory[0]; w.level = MAX_WEAPON_LEVEL;
    Prog.addMastery && 0; const need = WEAPONS[wid].evo.need, kc = cardForKey('archer', need);
    out.evo = { wid, need, card: kc && kc.name, before: g.canEvolveWeapon(w) };
    g.applyChoice({ type: 'card', id: kc.id, rarity: 'common' }); out.evo.hasKey = g.hasUpgradeKey(need);
    if (!out.evo.hasKey) F('evo key');
    // skill tree capstone (ninja passive) applies through permanentMods
    const T = getSkillTree('warrior'), cap = T.nodes.find((n) => n.capstone);
    Save.data.classes.warrior.skills[cap.id] = cap.max; const pm = Prog.permanentMods('warrior');
    out.capstone = { name: cap.name, flag: cap.flag || cap.stat, heavy: pm.flags.heavyEvery }; delete Save.data.classes.warrior.skills[cap.id];
    // ---- run flags survive class ascension ----
    App.startRun({ mode: 'endless', classId: 'knight', arena: 'grassland' }); g = App.game;
    for (const id of ['w_edge', 'w_tempo', 'w_crush', 'w_shatter']) g.applyChoice({ type: 'card', id, rarity: 'common' });
    const hv = g.player.flags.heavyEvery; g.refreshPermanent(); if (g.player.flags.heavyEvery !== hv) F('runflags lost on refresh');
    out.knightHeavy = hv;
    return out;
  });
  log('kit', JSON.stringify({ ...r, sample: undefined })); log('sample item', JSON.stringify(r.sample));
  // ---- Path Guide screen ----
  await pg.evaluate(() => { App.endRun && App.game && (App.game.over = true); UI.showKit('assassin'); });
  await pg.waitForTimeout(200); await shot('kit_guide');
  log('guide', await pg.evaluate(() => document.querySelectorAll('.kitpath').length + ' paths · ' + document.querySelector('.kitpath h4').textContent));
  await pg.evaluate(() => UI.showSkills()); await pg.waitForTimeout(200); await shot('kit_tree');
  // ---- touch controls: name tags, deny on cooldown, drag-to-aim ----
  await pg.evaluate(() => { document.body.classList.add('touch'); Input.st.touch = true; UI.hide(); App.startRun({ mode: 'endless', classId: 'archer', arena: 'grassland' }); const g = App.game; g.addBuff('invuln', 1e5, null, { invuln: true }); for (let i = 0; i < 12; i++) g.spawnEnemy('zombie', g.player.x - 250 + i * 10, g.player.y - 60); });
  await pg.waitForTimeout(400);
  const cdp = await pg.context().newCDPSession(pg);
  const box = await pg.evaluate(() => { const r = document.getElementById('tb-ability').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x, y: box.y, id: 7 }] });
  for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x - 15 * i, y: box.y - 6 * i, id: 7 }] }); await pg.waitForTimeout(30); }
  await pg.waitForTimeout(150); await shot('ctl_aim');
  const mid = await pg.evaluate(() => ({ drag: Input.st.aimDrag, name: document.querySelector('#tb-ability .nm').textContent, ult: document.querySelector('#tb-ult .nm').textContent, aimable: Input.st.aimable }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await pg.waitForTimeout(150);
  const after = await pg.evaluate(() => ({ cd: +App.game.player.abilityCd.toFixed(2), aim: +App.game.player.aim.toFixed(2) }));
  // pressing again while on cooldown -> deny animation, no cast
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x, y: box.y, id: 8 }] });
  const deny = await pg.evaluate(() => document.getElementById('tb-ability').classList.contains('deny'));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  // cancel: drag out then back onto the button
  await pg.evaluate(() => { App.game.player.abilityCd = 0; });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x, y: box.y, id: 9 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x - 90, y: box.y, id: 9 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x - 4, y: box.y, id: 9 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await pg.waitForTimeout(100);
  const cancelled = await pg.evaluate(() => App.game.player.abilityCd < 1);
  // left-handed + large buttons
  await pg.evaluate(() => { Save.data.settings.leftHanded = true; Save.data.settings.btnSize = 1.15; UI.applySettings(); });
  await pg.waitForTimeout(150); await shot('ctl_lefty');
  const lefty = await pg.evaluate(() => { const r = document.getElementById('tb-attack').getBoundingClientRect(); return r.left < innerWidth / 2; });
  await pg.evaluate(() => { Save.data.settings.leftHanded = false; Save.data.settings.btnSize = 1; UI.applySettings(); });
  log('controls', JSON.stringify({ mid, after, deny, cancelled, lefty }));
  if (!mid.drag || !mid.drag.active || !(after.cd > 0) || !deny || !cancelled || !lefty) log('CONTROLS FAIL');
  if (r.fail.length) log('KIT FAIL', r.fail.slice(0, 10).join(' | '));
}};
