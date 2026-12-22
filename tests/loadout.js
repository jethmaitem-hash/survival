// Build 24: Skill Loadout (alternative skills / ultimates by hero level) and late-run Feats / Awakenings.
module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  const r = await pg.evaluate(() => {
    UI.closeModals(); const out = { fail: [] }, F = (m) => out.fail.push(m), d = Save.data, lvl0 = d.level, id = d.currentClass, arch = CLASSES[id].arch;
    // every line has 2 skills + 3 ultimates to unlock, all real abilities
    for (const a in LOADOUT) { const L = LOADOUT[a]; if (L.filter((o) => o.kind === 'active').length !== 2 || L.filter((o) => o.kind === 'ult').length !== 3) F('loadout size ' + a); for (const o of L) if (!ABILITIES[o.id]) F('missing ' + o.id); }
    // locked at low level: picking is refused and the class's own stays
    d.level = 10; d.loadout = {}; UI.treeClass = id; UI.showSkills();
    const nCards = document.querySelectorAll('.loadout:not(.combo-arts) .lo-card').length; if (nCards !== 7) F('loadout cards ' + nCards);
    if (document.querySelectorAll('.combo-arts .lo-card').length !== 6) F('combo arts list');
    UI.acts.pickAbility.call(UI, 'ult|' + LOADOUT[arch].find((o) => o.kind === 'ult').id);
    if (Loadout.ability(id, 'ult') !== CLASSES[id].ult) F('locked ult equipped');
    // unlocked: pick it; the run casts it
    d.level = 90; UI.showSkills();
    const alt = LOADOUT[arch].find((o) => o.kind === 'ult' && o.lvl === 40).id;
    UI.acts.pickAbility.call(UI, 'ult|' + alt);
    if (Loadout.ability(id, 'ult') !== alt) F('ult not equipped');
    if (!document.querySelector('.lo-card.on')) F('equipped mark');
    out.next = (document.querySelector('.loadout h4 small') || {}).textContent;
    UI.closeModals(); App.startRun({ mode: 'endless', classId: id, arena: 'grassland' }); const g = App.game, p = g.player;
    if (g.abilityId(true) !== alt) F('run ult');
    p.ult = 100; g.castAbility(true); if (p.ult !== 0) F('ult cast');
    // late-run pools appear only from their levels, and Awakening echo recasts the ultimate
    let feats = 0, awk = 0;
    for (let lv = 1; lv <= 70; lv++) { p.level = lv; for (const c of g.rollChoices('level')) { const C = c.type === 'card' && CARD_BY_ID[c.id]; if (C && C.feat) { feats++; if (lv < FEAT_LEVEL) F('feat early'); } if (C && C.awaken) { awk++; if (lv < AWAKEN_LEVEL) F('awakening early'); } } }
    out.feats = feats; out.awk = awk; if (!feats || !awk) F('late pools missing');
    g.applyChoice({ type: 'card', id: 'aw_echo', rarity: 'legendary' }); if (!p.flags.ultEcho) F('echo flag');
    const info = g.choiceInfo({ type: 'card', id: 'ft_giant', rarity: 'epic' }); out.featTag = info.tag; if (!/Feat/.test(info.tag)) F('feat label');
    // reset (the own ult returns)
    UI.closeModals(); UI.treeClass = id; UI.acts.pickAbility.call(UI, 'ult|'); if (Loadout.ability(id, 'ult') !== CLASSES[id].ult) F('reset to class ult');
    d.level = lvl0; d.loadout = {}; Save.save(); App.endRun && 0;
    return out;
  });
  log('loadout:', JSON.stringify(r));
  if (r.fail.length) throw new Error('loadout: ' + r.fail.join(', '));
} };
