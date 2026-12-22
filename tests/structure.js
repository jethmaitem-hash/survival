// Structure phases 3-5: weapon pool cap, in-run evolutions, Armory level; class identity; resources.
module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  await pg.evaluate(() => { UI.closeModals(); UI.hide(); });
  const r = await pg.evaluate(() => {
    const out = { fail: [] }, F = (m) => out.fail.push(m), d = Save.data;
    // ---- phase 3 ----
    // refine refund migration
    const c0 = d.coins; d.refine = { rifle: 'epic' }; d.armoryV = 0; Save.validate();
    out.refineRefund = d.coins - c0; if (out.refineRefund !== 7500 || Object.keys(d.refine).length) F('refine refund ' + out.refineRefund);
    // starting rarity follows the Armory level
    out.rar = [0, 3, 6, 9].map(armoryStartRarity).join(','); if (out.rar !== 'common,rare,epic,legendary') F('armory rarity');
    // at most MAX_RUN_WEAPONS extra weapons
    App.startRun({ mode: 'endless', classId: 'warrior', arena: 'grassland' }); let g = App.game; const p = g.player;
    for (const id of weaponsForArch('warrior')) if (!d.unlockedWeapons.includes(id)) d.unlockedWeapons.push(id);
    for (let i = 0; i < 60; i++) { const w = g.rollChoices('level').find((c) => c.type === 'weapon'); if (w) g.applyChoice(w); }
    out.runWeapons = p.armory.length; if (p.armory.length > MAX_RUN_WEAPONS) F('weapon cap');
    if (p.armory.length === MAX_RUN_WEAPONS) for (let i = 0; i < 200; i++) if (g.rollChoices('level').some((c) => c.type === 'weapon')) { F('weapon offered past cap'); break; }
    // evolution needs no mastery from past runs
    const w = p.armory.find((x) => WEAPONS[x.id].evo); if (w) { d.mastery[w.id] = 0; w.level = MAX_WEAPON_LEVEL; const C = cardForKey('warrior', WEAPONS[w.id].evo.need); p.upgrades[C.id] = 1; out.evoReady = g.canEvolveWeapon(w); if (!out.evoReady) F('evolution needs meta mastery'); }
    // upgrade tree lists the weapons
    UI.lvTreeOpen = true; UI.lvChoices = g.rollChoices('level'); UI.lvKind = 'level'; UI.renderLevelUp(); out.wrows = document.querySelectorAll('.wtree .wrow').length; UI.lvTreeOpen = false; UI.hide();
    if (out.wrows !== p.armory.length) F('tree weapons');
    // ---- phase 4: class identity ----
    out.classes = Object.keys(CLASSES).length; if (out.classes !== 52) F('class count');
    // build 22: parents always come from the same line and the tier just below; two Mythics per line; every tier-3 class has 2 tier-4 paths
    for (const C of Object.values(CLASSES)) for (const pid of C.parents) if (CLASSES[pid].arch !== C.arch || CLASSES[pid].tier !== C.tier - 1) F('cross link ' + C.id + '<' + pid);
    for (const C of Object.values(CLASSES)) if (C.tier === 3 && C.children.length < 2) F('one path ' + C.id);
    for (const C of Object.values(CLASSES)) for (const a of [C.active, C.ult]) if (!ABILITIES[a]) F('ability ' + a);
    for (const C of Object.values(CLASSES)) {
      if (C.tier < 5 && !C.children.some((k) => CLASSES[k].arch === C.arch)) F('dead end ' + C.id);
      const mine = BRANCH_CARDS.filter((c) => c.branch === C.id);
      if (C.tier === 3 && mine.length !== 2) F('elite signatures ' + C.id);
      if (C.tier >= 4 && mine.filter((c) => c.keystone).length !== 1) F('keystone ' + C.id);
    }
    const lines = BASE_CLASSES.map((a) => Object.values(CLASSES).filter((c) => c.arch === a && c.tier === 5).length);
    out.mythicsPerLine = lines.join(','); if (lines.some((n) => n !== 2)) F('two mythics per line');
    App.startRun({ mode: 'endless', classId: 'windarcher', arena: 'grassland' }); g = App.game;
    out.windOpts = g.ascendOptions().map((o) => o.id).join(','); if (g.ascendOptions().some((o) => CLASSES[o.id].arch !== 'archer')) F('cross-line ascension');
    App.startRun({ mode: 'endless', classId: 'starsovereign', arena: 'grassland' }); g = App.game;
    let ks = null; for (let i = 0; i < 400 && !ks; i++) ks = g.rollChoices('level').find((c) => c.id === 'ss_heaven');
    out.keystoneOffer = ks && ks.rarity; if (!ks || ks.rarity !== 'legendary') F('mythic keystone offer');
    if (!ABILITIES.starfall_volley || !ABILITIES.heavens_hunt) F('star abilities');
    // ---- phase 5: two materials ----
    d.mats = { shard: 1, core: 2, scale: 2, essence: 1 }; d.matsV = 0; Save.validate();
    out.mats = JSON.stringify(d.mats); if (d.mats.core !== 9 || 'scale' in d.mats || 'essence' in d.mats) F('mats migration');
    out.matNames = Object.keys(MAT_NAMES).join(','); if (out.matNames !== 'shard,core') F('mat names');
    for (const t in EVO_REQ) for (const m in EVO_REQ[t].mats) if (!MAT_NAMES[m]) F('evo mat ' + m);
    return out;
  });
  console.log('STRUCT', JSON.stringify(r));
  if (r.fail.length) throw new Error('FAIL ' + r.fail.join(', '));
} };
