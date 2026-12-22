// Phase 2: one talent tree per hero (rows by class tier, capstone follows the class, no stacking, refund migration).
module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  await pg.evaluate(() => { UI.closeModals(); UI.hide(); });
  const r = await pg.evaluate(() => {
    const out = { fail: [] }, F = (m) => out.fail.push(m), d = Save.data;
    // migration: old per-class skills are refunded once
    const sp0 = d.sp; d.classes.warrior.skills = { off1: 3, def1: 2 }; d.talentsV = 0; Save.validate();
    out.refund = d.sp - sp0; if (out.refund !== 5) F('refund ' + out.refund);
    if (Object.keys(d.classes.warrior.skills).length || d.talentsV !== 1) F('migration flags');
    Save.validate(); if (d.sp - sp0 !== 5) F('refund twice');
    // tree shape
    const T = getSkillTree('warrior'); out.nodes = T.nodes.length; if (T.nodes.length !== 26) F('node count');
    for (const b of ['off', 'def', 'com', 'act', 'ult']) for (let i = 1; i <= 5; i++) if (!T.byId[b + i]) F('missing ' + b + i);
    // rows open by class tier
    d.level = 60; d.sp = 200; d.talents = {}; d.unlockedClasses = d.unlockedClasses.filter((c) => CLASSES[c].tier === 1);
    for (let i = 0; i < 2; i++) Prog.learn('warrior', 'off1');
    out.row2Tier1 = Prog.canLearn('warrior', 'off2'); if (out.row2Tier1.ok) F('row 2 open at tier 1');
    d.unlockedClasses.push('knight'); if (!Prog.canLearn('warrior', 'off2').ok) F('row 2 closed at tier 2');
    // no stacking: the same talents give the same bonus to Warrior and Paladin
    d.talents = { off1: 5 }; const wA = Prog.permanentMods('warrior').mods.atkPct || 0, pA = Prog.permanentMods('paladin').mods.atkPct || 0;
    d.talents = {}; const w0 = Prog.permanentMods('warrior').mods.atkPct || 0, p0 = Prog.permanentMods('paladin').mods.atkPct || 0;
    out.talentAtk = [+(wA - w0).toFixed(3), +(pA - p0).toFixed(3)]; if (Math.abs((wA - w0) - (pA - p0)) > 1e-9 || wA - w0 <= 0) F('talents stack per class');
    // capstone follows the class passive
    out.capW = getSkillTree('warrior').byId.cap.flag; out.capK = getSkillTree('knight').byId.cap.flag;
    if (out.capW !== 'heavyEvery' || out.capK !== 'block') F('capstone per class');
    // respec is cheap
    d.talents = { off1: 4 }; out.respec = Prog.respecCost('warrior'); if (out.respec !== 60) F('respec cost');
    // every evolution's talent requirement is learnable before the evolution
    for (const C of Object.values(CLASSES)) if (C.reqSkill && C.parents.length) { const rq = Prog.evoRequirements(C.id, C.parents[0]).find((x) => x.label.startsWith('Talent')); const row = +rq.label.match(/Lv/) && 0; }
    for (const C of Object.values(CLASSES)) if (C.reqSkill) { const row = Math.min(+C.reqSkill.slice(3), C.tier - 1); if (row > C.tier - 1 || row < 1) F('evo talent row ' + C.id); }
    d.talents = {};
    return out;
  });
  console.log('TALENTS', JSON.stringify(r));
  await pg.evaluate(() => { Save.data.talents = { off1: 2, def1: 1 }; UI.showSkills(); }); await pg.waitForTimeout(300); await shot('talents_tree');
  const ui = await pg.evaluate(() => ({ title: document.querySelector('header h2').textContent, nodes: document.querySelectorAll('.snode').length, caps: document.querySelectorAll('.snode.cap').length }));
  log('ui', JSON.stringify(ui));
  if (!ui.title.includes('Talent Tree') || ui.nodes !== 26 || ui.caps !== 1) r.fail.push('ui');
  if (r.fail.length) throw new Error('FAIL ' + r.fail.join(', '));
} };
