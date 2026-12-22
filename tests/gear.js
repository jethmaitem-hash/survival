// Gear advice (build 21): Combat Power change per item, BEST picks, auto-equip, side-by-side compare.
module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  const r = await pg.evaluate(() => {
    UI.closeModals(); const out = { fail: [] }, F = (m) => out.fail.push(m), d = Save.data, arch = CLASSES[d.currentClass].arch;
    d.equipment.slots = {}; d.equipment.inv = [];
    d.equipment.slots.helmet = genItem(5, 0, 'common', 'helmet', arch);
    for (const s of SLOTS) for (const r of ['common', 'epic']) d.equipment.inv.push(genItem(r === 'epic' ? 30 : 3, 0, r, s, arch));
    d.equipment.inv.push(genItem(30, 0, 'legendary', 'ring', arch === 'warrior' ? 'mage' : 'warrior'));
    Save.save(); UI.eqFilter = 'all'; UI.eqSort = 'best'; UI.showEquipment();
    const q = (s) => document.querySelector(s), qa = (s) => [...document.querySelectorAll(s)];
    out.btn = (q('.eq-best') || {}).textContent; if (!q('.eq-best')) F('auto-equip button');
    out.best = qa('.inv .item.best').length; if (out.best < 6) F('BEST tags ' + out.best);
    out.ups = qa('.eslot .slot-up').length; if (out.ups < 6) F('slot upgrade marks ' + out.ups);
    // sorted best-first: deltas never increase down the list
    const ds = qa('.inv .item').map((b) => UI.itemDelta(UI.findItem(b.dataset.arg)) ?? -1e9);
    if (ds.some((v, i) => i && v > ds[i - 1])) F('sort by best');
    // the plan's gain matches what equipping does
    const { gain } = UI.bestPlan(), before = Prog.power(d.currentClass);
    UI.acts.equipBest.call(UI);
    out.gain = gain; out.realGain = Prog.power(d.currentClass) - before;
    if (out.realGain !== gain || gain <= 0) F('auto-equip gain');
    if (!q('.eq-ok')) F('best-gear message');
    if (UI.bestPlan().gain > 0) F('still improvable');
    if (SLOTS.some((s) => !d.equipment.slots[s])) F('slot left empty');
    // item details: verdict and side-by-side
    const worse = d.equipment.inv.find((it) => it.slot === 'chest'); UI.showItem(worse.id);
    out.verdict = (q('.cp-verdict') || {}).textContent; if (!q('.cp-verdict.down')) F('worse verdict');
    if (!q('.cmp-head')) F('compare heading');
    UI.closeModals();
    return out;
  });
  console.log('GEAR', JSON.stringify(r));
  // screenshots: before auto-equip and an item comparison
  await pg.evaluate(() => { const d = Save.data, arch = CLASSES[d.currentClass].arch; d.equipment.slots = { weapon: genItem(4, 0, 'rare', 'weapon', arch), helmet: genItem(4, 0, 'common', 'helmet', arch) }; d.equipment.inv = []; for (const s of SLOTS) d.equipment.inv.push(genItem(25, 0, 'epic', s, arch), genItem(2, 0, 'common', s, arch)); UI.showEquipment(); });
  await pg.waitForTimeout(300); await shot('gear_screen');
  await pg.evaluate(() => { const it = Save.data.equipment.inv.find((x) => x.slot === 'weapon' && x.rarity === 'epic'); UI.showItem(it.id); });
  await pg.waitForTimeout(300); await shot('gear_compare');
  if (r.fail.length) throw new Error('FAIL ' + r.fail.join(', '));
} };
