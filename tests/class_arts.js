// Build 32: Class Arts: two unique signature mechanics per class, offered only to that class, and all of them fire.
module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  const r = await pg.evaluate(() => {
    UI.closeModals(); const out = { fail: [] }, F = (m) => out.fail.push(m);
    const seen = {};
    for (const id in CLASSES) { const a = ARTS_BY_CLASS[id] || []; if (a.length !== 2) F('arts of ' + id + ': ' + a.length); }
    for (const c of CLASS_ARTS) {
      const k = c.on + '|' + c.fx + '|' + c.el; if (seen[k]) F('same art ' + c.id + ' = ' + seen[k]); seen[k] = c.id;
      const t = artText(c, 1) + artText(c, 2); if (/undefined|NaN/.test(t)) F('text ' + c.id + ': ' + t);
      if (c.fx === 'summon' && !ALLY_TYPES[c.ally]) F('ally ' + c.id);
    }
    out.arts = CLASS_ARTS.length;
    // every art fires cleanly in a live run
    App.startRun({ mode: 'endless', classId: 'warrior', arena: 'grassland' }); const g = App.game, p = g.player;
    g.updateWaves = () => {};
    for (let i = 0; i < 8; i++) { const e = g.spawnEnemy('orc', p.x + 120 + i * 20, p.y + (i % 3) * 30, { force: true }); e.hp = e.maxHp = 1e7; }
    let dealt = 0; const dd = g.dealDamage.bind(g); g.dealDamage = (e, b, o) => { const v = dd(e, b, o); if (o && o.art) dealt += v || 0; return v; };
    const noDmg = new Set(['heal', 'shield', 'summon', 'buff', 'mark']);
    for (const c of CLASS_ARTS) {
      const hp0 = g.enemies.reduce((a, e) => a + (e.dead ? 0 : e.hp), 0), n0 = g.enemies.filter((e) => !e.dead).length;
      try { g.artFire(c, 1, g.enemies[0]); for (let i = 0; i < 40; i++) { g.addBuff('invuln', 5, null, { invuln: true }); if (UI.cur) UI.closeModals(); g.paused = false; g.update(1 / 60); } }
      catch (err) { F('fire ' + c.id + ': ' + err.message); }
      const hp1 = g.enemies.reduce((a, e) => a + (e.dead ? 0 : e.hp), 0);
      if (!noDmg.has(c.fx) && hp1 >= hp0) F('no damage ' + c.id);
      for (const e of g.enemies) { e.hp = e.maxHp; e.burn.t = 0; e.poison.t = 0; } g.zones.length = 0;
    }
    // offers: a knight sees knight arts and no other class's
    g.over = true; App.startRun({ mode: 'endless', classId: 'knight', arena: 'grassland' }); const h = App.game; let mine = 0, other = 0;
    for (let i = 0; i < 300; i++) for (const ch of h.rollChoices('level')) if (ch.type === 'card' && CARD_BY_ID[ch.id].tier === 'art') { if (CARD_BY_ID[ch.id].cls === 'knight') mine++; else other++; }
    out.offers = { mine, other }; if (!mine || other) F('offers ' + JSON.stringify(out.offers));
    // picking one shows it and it triggers: Bulwark Pulse shields when hit
    h.applyChoice({ type: 'card', id: 'art_bulwark', rarity: 'epic' });
    const q = h.player; q.shield = 0; q.iframes = 0; h.hurtPlayer(5, 'physical', null); out.shield = Math.round(q.shield); if (!(q.shield > 0)) F('bulwark did not shield');
    UI.showLevelUp(h, 'level'); out.card = !!document.querySelector('.card'); UI.closeModals();
    UI.showClassInfo('knight'); if (!/Class Art/.test(document.body.innerText)) F('class info lists no arts'); UI.closeModals();
    h.over = true;
    return out;
  });
  log('class arts:', JSON.stringify(r));
  if (r.fail.length) throw new Error('class arts: ' + r.fail.slice(0, 8).join(', '));
} };
