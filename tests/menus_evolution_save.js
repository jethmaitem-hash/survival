module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  await pg.evaluate(() => { UI.closeModals();
    const d = Save.data; d.level = 8; d.coins = 5000; d.sp = 6; d.mats.shard = 12;
    const r = Prog.classRec('warrior'); r.rank = 4; r.bestWave = 11; r.bosses = 1; r.killsBy = { zombie: 100, skeleton: 100, orc: 100, goblin: 100, slime: 100 };
    const knight = CLASSES[CLASSES.warrior.children[0]]; d.talents[knight.reqSkill.slice(0, 3) + '1'] = 3;
    for (let i = 0; i < 6; i++) d.equipment.inv.push(genItem(10, 1));
    Save.save(); UI.showMenu(); });
  const scr = ['character','classes','skills','armory','equipment','achievements','settings'];
  for (const s of scr) { await pg.evaluate((s) => UI.acts.go.call(UI, s), s); await pg.waitForTimeout(250); await shot('ms_' + s); }
  await pg.evaluate(() => UI.acts.go.call(UI, 'classes'));
  await pg.waitForTimeout(200);
  const child = await pg.evaluate(() => CLASSES.warrior.children[0]);
  await pg.evaluate((c) => UI.showClassInfo(c), child); await pg.waitForTimeout(200); await shot('ms_classinfo');
  const can = await pg.evaluate((c) => Prog.canEvolve(c, 'warrior') + ' ' + JSON.stringify(Prog.evoRequirements(c,'warrior').filter(r=>!r.ok)), child); log('canEvolve', can);
  await pg.evaluate((c) => UI.acts.doEvolve.call(UI, c + '|warrior'), child);
  await pg.waitForTimeout(1500); await shot('ms_evo1'); await pg.waitForTimeout(2300); await shot('ms_evo2');
  await pg.click('.evo-cine button'); await pg.waitForTimeout(300); await shot('ms_after');
  await pg.evaluate(() => UI.showNode(getSkillTree(Save.data.currentClass).nodes[0].id));
  await pg.evaluate(() => UI.acts.go.call(UI, 'skills')); await pg.waitForTimeout(200);
  await pg.evaluate(() => UI.showNode(getSkillTree(Save.data.currentClass).nodes[0].id)); await pg.waitForTimeout(200); await shot('ms_node');
  // run & die -> game over
  await pg.evaluate(() => { UI.closeModals(); UI.hide(); App.startRun({ mode: 'endless', classId: Save.data.currentClass, arena: 'grassland' }); });
  await pg.waitForTimeout(3000);
  await pg.evaluate(() => { const g = App.game; g.kills = 77; g.player.flags.block = 0; g.player.iframes = 0; g.player.revives = 0; g.hurtPlayer(1e9, 'physical'); });
  await pg.waitForTimeout(2500); await shot('ms_gameover');
  log(await pg.evaluate(() => JSON.stringify({ cur: UI.cur, cls: Save.data.currentClass, unlocked: Save.data.unlockedClasses, stored: !!localStorage.getItem('laststand_save') })));
  await pg.reload(); await pg.waitForFunction(() => typeof UI !== 'undefined' && UI.cur === 'title'); await pg.evaluate(() => UI.showMenu());
  log('after reload', await pg.evaluate(() => JSON.stringify({ cls: Save.data.currentClass, runs: Save.data.stats.runs, kills: Save.data.stats.totalKills })));
}};
