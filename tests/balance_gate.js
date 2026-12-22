// Power budget gate (build 12): permanent and in-run power stay inside a designed range.
module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  await pg.evaluate(() => { UI.closeModals(); UI.hide(); });
  const r = await pg.evaluate(() => {
    const out = { fail: [] }, F = (m) => out.fail.push(m), d = Save.data;
    const keepSlots = { ...d.equipment.slots }; for (const k in d.equipment.slots) d.equipment.slots[k] = null;
    const keep = { level: d.level, classes: JSON.parse(JSON.stringify(d.classes)) };
    const cp = (cls, lvl, rank) => { d.level = lvl; const rec = Prog.classRec(cls); rec.rank = rank; rec.skills = {}; return Prog.power(cls); };
    // 1) permanent base growth: hero level 100 + rank 30 + Mythic tier vs a new Warrior (no gear, no skills)
    out.cpStart = cp('warrior', 1, 1); out.cpL100 = cp('warrior', 100, 1); out.cpR30 = cp('warrior', 1, 30); out.cpMythic = cp('godemperor', 100, 30);
    out.baseGrowth = +(out.cpMythic / out.cpStart).toFixed(1);
    if (out.cpL100 / out.cpStart > 2.4) F('hero level too strong ' + (out.cpL100 / out.cpStart).toFixed(2));
    if (out.cpR30 / out.cpStart > 1.6) F('class rank too strong ' + (out.cpR30 / out.cpStart).toFixed(2));
    if (out.baseGrowth > 40) F('base growth ' + out.baseGrowth);
    d.level = keep.level; d.classes = keep.classes;
    // 2) in-run growth: 45 level-ups taking the first card offered
    App.startRun({ mode: 'endless', classId: 'warrior', arena: 'grassland' }); const g = App.game, p = g.player;
    const runPow = () => { const s = p.stats; return Math.sqrt(s.atk * s.dmgMult * s.atkSpd * (1 + s.crit * (s.critDmg - 1)) * s.maxHp * (1 + s.armor / 100) / Math.max(0.2, 1 - s.dr)); };
    const p0 = runPow();
    for (let i = 0; i < 45; i++) { const cs = g.rollChoices('level'); const c = cs.find((x) => x.type === 'card') || cs[0]; g.applyChoice(c); }
    out.runGrowth = +(runPow() / p0).toFixed(2);
    if (out.runGrowth > 4) F('run growth ' + out.runGrowth);
    // 3) Limit Break is capped
    const C = CARD_BY_ID.w_edge; p.upgrades.w_edge = C.max + LB_MAX;
    for (let i = 0; i < 300; i++) for (const c of g.rollChoices('level')) if (c.type === 'card' && c.id === 'w_edge') { F('limit break past cap'); i = 999; break; }
    // 4) situational bonuses add, not multiply
    const e = g.spawnEnemy('zombie', p.x + 300, p.y, { force: true }); e.hp = 0.2 * (e.maxHp = 1e9); e.elite = true;
    p.stats.execute = 0.5; p.flags.eliteBonus = 0.5; p.stats.rage = 0; p.flags.shatter = 0; e.markT = 0;
    const mr = Math.random; Math.random = () => 0.99;
    const dd = g.dealDamage(e, 100, { noCrit: true, raw: true }); Math.random = mr;
    out.sitDamage = Math.round(dd); if (Math.abs(dd - 200) > 1) F('situational not additive ' + dd);
    Object.assign(d.equipment.slots, keepSlots);
    return out;
  });
  console.log('GATE', JSON.stringify(r));
  log(JSON.stringify(r));
  if (r.fail.length) throw new Error('FAIL ' + r.fail.join(', '));
} };
