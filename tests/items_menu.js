// Item variety (stat pools, class focus, uniques, sets), set bonuses, and the
// Class Development / Play screens explaining in-run Ascension.
module.exports = { device: 'iPhone 13', clear: true, async run(pg, shot, log) {
  log('items', JSON.stringify(await pg.evaluate(() => {
    const out = {};
    for (const arch of BASE_CLASSES) {
      const statCount = {}, uniq = {}, sets = {}, names = new Set(); let fav = 0, tot = 0;
      for (let i = 0; i < 3000; i++) {
        const it = genItem(25, 1, null, null, arch);
        names.add(it.name);
        for (const k in it.stats) { statCount[k] = (statCount[k] || 0) + 1; tot++; if (k === it.implicit || EQ_AFFIX[arch].concat(SPOIL_AFFIX).some((x) => x[0] === k)) fav++; }
        if (it.unique) uniq[it.unique] = (uniq[it.unique] || 0) + 1;
        if (it.set) sets[it.set] = (sets[it.set] || 0) + 1;
      }
      const ownU = Object.keys(uniq).filter((u) => UNIQUES[u].arch === arch).length, foreignU = Object.keys(uniq).filter((u) => UNIQUES[u].arch && UNIQUES[u].arch !== arch).length;
      out[arch] = { distinctStats: Object.keys(statCount).length, favShare: +(fav / tot).toFixed(2), uniques: Object.keys(uniq).length, ownUniques: ownU, foreignUniques: foreignU, sets, distinctNames: names.size };
    }
    return { totalUniques: UNIQUE_IDS.length, out };
  })));
  log('setbonus', JSON.stringify(await pg.evaluate(() => {
    const d = Save.data; d.currentClass = 'warrior';
    const before = Prog.finalStats('warrior', Prog.permanentMods('warrior').mods);
    for (const s of ['helmet', 'chest', 'gloves', 'boots']) { const it = genItem(20, 0, 'epic', s, 'warrior'); it.set = 'juggernaut'; it.unique = null; d.equipment.slots[s] = it; }
    const pm = Prog.permanentMods('warrior'), after = Prog.finalStats('warrior', pm.mods);
    return { pieces: setPieces(d.equipment.slots, 'juggernaut'), hp: [Math.round(before.maxHp), Math.round(after.maxHp)], dr: [before.dr, after.dr], block: pm.flags.block };
  })));
  await pg.evaluate(() => { UI.closeModals(); UI.showEquipment(); const it = genItem(30, 0, 'legendary', 'ring', 'warrior'); Save.data.equipment.inv.push(it); UI.showEquipment(); });
  await pg.waitForTimeout(300); await shot('im_equipment');
  // class development: ascension path explained, play button
  log('menu', JSON.stringify(await pg.evaluate(() => {
    UI.showClasses(); UI.showClassInfo('knight');
    const m = document.querySelector('.asc-path'); const txt = m ? m.innerText.replace(/\n+/g, ' | ') : null;
    const btn = document.querySelector('[data-act="ascendFrom"]');
    return { asc: txt, hasBtn: !!btn, instant: !!Array.from(document.querySelectorAll('h4')).find((h) => /Instant evolution/.test(h.textContent)) };
  })));
  await pg.waitForTimeout(300); await shot('im_classinfo');
  await pg.tap('[data-act="ascendFrom"]'); await pg.waitForTimeout(400);
  log('play', JSON.stringify(await pg.evaluate(() => ({ cur: UI.cur, note: document.querySelector('.asc-note') && document.querySelector('.asc-note').innerText }))));
  await shot('im_play');
  // run: pick up a set piece and equip it from pause
  log('run', JSON.stringify(await pg.evaluate(() => {
    App.startRun({ mode: 'endless', classId: 'warrior', arena: 'grassland' }); const g = App.game;
    const it = genItem(10, 0, 'legendary', 'amulet', 'warrior'); it.set = 'juggernaut'; g.addItem(it); const ok = g.equipFound(it.id);
    g.update(1 / 60); return { ok, block: g.player.flags.block, maxHp: Math.round(g.player.stats.maxHp) };
  })));
}};
