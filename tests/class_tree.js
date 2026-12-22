// Class tree screens (build 22): each line's tree and path guide render the new classes.
module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  const r = await pg.evaluate(() => {
    UI.closeModals(); const out = { fail: [] }, F = (m) => out.fail.push(m);
    UI.showClasses(); out.cur = UI.cur;
    const names = document.body.innerText;
    for (const id of ['ironcolossus', 'sanguinelord', 'godemperor', 'dragonsovereign']) if (!names.includes(CLASSES[id].name)) F('tree missing ' + id);
    return out;
  });
  console.log('TREE', JSON.stringify(r));
  await pg.waitForTimeout(300); await shot('class_tree');
  await pg.evaluate(() => { const el = document.querySelector('.ctree, .tree, .class-tree'); if (el) el.scrollIntoView(); window.scrollTo(0, 99999); document.querySelectorAll('.screen, .scroll, main').forEach((e) => { e.scrollTop = e.scrollHeight; }); });
  await pg.waitForTimeout(300); await shot('class_tree_bottom');
  await pg.evaluate(() => { UI.closeModals(); UI.acts.classInfo.call(UI, 'sanguinelord'); });
  await pg.waitForTimeout(300); await shot('class_info');
  if (r.fail.length) throw new Error('FAIL ' + r.fail.join(', '));
} };
