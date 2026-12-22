// Class balance report (build 23): every class of tiers 3-5 fights the same fixed enemies.
// offense: total damage in 20s against a horde of 16 unkillable foes (abilities and ultimate used when ready),
//          and against one unkillable foe (boss-style single target)
// toughness: seconds survived (max 120) against 12 unkillable foes whose hits are set from the tier's median HP
// in a crowd that grows from every side, hits growing 4% a second (toughness = seconds survived); score = sqrt(offense × toughness), offense = sqrt(horde × single), compared with the tier median (a bot kites with ranged
// classes and closes in with melee ones). A guard against big regressions: fails if a class is outside ×0.4–×2.5 of its tier's median. The crowd test favours
// tanks (its foes can't be killed, which ranged classes normally do before they arrive), so read toughness with that in mind.
module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  await pg.evaluate(() => { UI.closeModals(); UI.hide(); });
  const sim = (id, mode, cfg, seed) => pg.evaluate(([id, mode, cfg, seed]) => {
    App.startRun({ mode: 'endless', classId: id, arena: 'grassland' });
    const g = App.game, p = g.player; g.updateWaves = () => {}; g.wave = 30;
    g.enemies.length = 0; Math.random = (() => { let s = 12345 + (seed || 0) * 7919; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    let dealt = 0; const dd = g.dealDamage.bind(g); g.dealDamage = (e, b, o) => { const r = dd(e, b, o); if (e && !e.ally) dealt += r || 0; return r; };
    const add = (type, a, r, hp, dmg) => { const e = g.spawnEnemy(type, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, { force: true }); if (e) { e.maxHp = e.hp = hp; if (dmg != null) e.dmg = dmg; e.elite = false; } return e; };
    // bot: melee closes to striking range, ranged keeps ~220px away and circles (like a player kiting)
    const melee = p.attack.kind === 'melee', reach = melee ? (p.attack.range || 100) * 0.75 : 220;
    Input.moveVec = () => {
      let n = null, nd = 1e9; for (const e of g.enemies) { if (e.dead || e.ally) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < nd) { nd = d; n = e; } }
      if (!n) return { x: 0, y: 0 };
      const ux = (n.x - p.x) / nd, uy = (n.y - p.y) / nd;
      if (melee) return nd > reach ? { x: ux, y: uy } : { x: 0, y: 0 };
      if (nd < reach) { const vx = -ux * 0.8 - uy * 0.6, vy = -uy * 0.8 + ux * 0.6, m = Math.hypot(vx, vy); return { x: vx / m, y: vy / m }; }
      return { x: 0, y: 0 };
    };
    const tick = (n) => { for (let i = 0; i < n; i++) { if (p.abilityCd <= 0) g.castAbility(false); if (p.ult >= 100) g.castAbility(true); g.update(1 / 60); if (UI.cur === 'levelup') UI.pickChoice(0); if (p.dead || g.over) return false; } return true; };
    if (mode === 'horde') { p.iframes = 1e9; for (let i = 0; i < 16; i++) add('orc', i * 0.39, 140 + (i % 4) * 60, 1e9, 0); tick(60 * 20); return { dealt }; }
    if (mode === 'waves') {
      // wave survival (build 24): killable foes arrive from every side in growing waves, getting tougher each second;
      // killing them before they reach you is what keeps you alive (ranged classes' real strength)
      let alive = true, secs = 0;
      for (let s = 0; s < 120 && alive; s++) {
        const n = 3 + Math.floor(s / 8);
        for (let i = 0; i < n; i++) add('orc', Math.random() * 6.283, 420 + Math.random() * 80, cfg.hp * Math.pow(1.035, s), cfg.dmg * Math.pow(1.02, s));
        alive = tick(60); secs = s + (alive ? 1 : 0.5);
      }
      return { secs };
    }
    if (mode === 'single') { p.iframes = 1e9; add('orc', 0, 220, 1e9, 0); tick(60 * 20); return { dealt }; }
    // toughness: 12 unkillable foes keep coming; seconds until death (max 120). Kill speed doesn't help here
    // (offense is measured above); armor, damage reduction, dodge, life steal, regen, shields and kiting do.
    // the crowd grows from every side (4 more each second, like the tower's hordes), so kiting buys time but not forever;
    // hits also grow 4% a second, so any extra toughness buys time
    let alive = true, secs = 0;
    for (let s = 0; s < 120 && alive; s++) {
      for (let i = 0; i < 4; i++) add('orc', Math.random() * 6.283, 320 + Math.random() * 80, 1e12, cfg.dmg);
      for (const e of g.enemies) if (!e.ally) e.dmg = cfg.dmg * Math.pow(1.04, s);
      alive = tick(60); secs = s + (alive ? 1 : 0.5);
    }
    return { secs, maxHp: Math.round(p.stats.maxHp) };
  }, [id, mode, cfg, seed]);
  const only = +(process.env.BAL_TIER || 0); // BAL_TIER=5 measures one tier only
  const ids = await pg.evaluate((only) => Object.keys(CLASSES).filter((k) => CLASSES[k].tier >= 3 && (!only || CLASSES[k].tier === only)), only);
  const R = {};
  for (const id of ids) R[id] = { horde: (await sim(id, 'horde')).dealt, single: (await sim(id, 'single')).dealt };
  const kinds = await pg.evaluate((ids) => Object.fromEntries(ids.map((k) => [k, CLASSES[k].attack.kind !== 'melee'])), ids);
  for (const id of ids) R[id].ranged = kinds[id];
  const tiers = await pg.evaluate((ids) => Object.fromEntries(ids.map((k) => [k, CLASSES[k].tier])), ids);
  const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const fail = [];
  for (const t of (only ? [only] : [3, 4, 5])) {
    const row = ids.filter((k) => tiers[k] === t);
    const mS = med(row.map((k) => R[k].single)) / 20;
    const hps = []; for (const k of row) hps.push(await pg.evaluate((k) => { App.startRun({ mode: 'endless', classId: k, arena: 'grassland' }); return App.game.player.stats.maxHp; }, k));
    // foes take 1.2s of median single-target damage to kill; their hits are set from the tier's median HP,
    // raised until the median class no longer survives the whole minute
    const cfg = { dmg: med(hps) * 0.04 };
    for (let tries = 0; tries < 5; tries++) {
      for (const k of row) Object.assign(R[k], await sim(k, 'defense', cfg));
      const m = med(row.map((k) => R[k].secs)); if (m > 15 && m < 45) break; cfg.dmg *= m >= 45 ? 2.5 : 0.4;
    }
    // survival depends on how the crowd closes in: average three different crowds
    for (const k of row) { let t = R[k].secs; for (const sd of [1, 2]) t += (await sim(k, 'defense', cfg, sd)).secs; R[k].secs = +(t / 3).toFixed(1); }
    for (const k of row) R[k].tough = R[k].secs;
    // wave survival: foe HP from the tier's median single-target damage, hits from its median HP
    const wcfg = { hp: mS * 0.5, dmg: med(hps) * 0.05 };
    for (let tries = 0; tries < 5; tries++) {
      for (const k of row) R[k].wave = (await sim(k, 'waves', wcfg)).secs;
      const m = med(row.map((k) => R[k].wave)); if (m > 20 && m < 70) break; if (m >= 70) { wcfg.hp *= 2; wcfg.dmg *= 1.6; } else { wcfg.hp *= 0.5; wcfg.dmg *= 0.7; }
    }
    for (const k of row) { let t = R[k].wave; for (const sd of [1, 2]) t += (await sim(k, 'waves', wcfg, sd)).secs; R[k].wave = +(t / 3).toFixed(1); }
    for (const k of row) R[k].score = Math.cbrt(Math.sqrt(R[k].horde * R[k].single) * R[k].tough * R[k].wave);
    const mScore = med(row.map((k) => R[k].score)), mH = med(row.map((k) => R[k].horde)), mSi = med(row.map((k) => R[k].single)), mD = med(row.map((k) => R[k].tough)), mW = med(row.map((k) => R[k].wave));
    log(`--- tier ${t} (foe hit ${Math.round(cfg.dmg)})`);
    for (const k of row.sort((a, b) => R[b].score - R[a].score)) {
      const rel = R[k].score / mScore;
      log(`${k.padEnd(18)} score ${rel.toFixed(2)}  horde ${(R[k].horde / mH).toFixed(2)}  single ${(R[k].single / mSi).toFixed(2)}  tough ${(R[k].tough / mD).toFixed(2)}  waves ${(R[k].wave / mW).toFixed(2)} (${R[k].secs}s / ${R[k].wave}s)${R[k].ranged ? ' R' : ''}`);
      if (rel > 2.5 || rel < 0.4) fail.push(`${k} ${rel.toFixed(2)}`);
    }
  }
  for (const k in R) R[k].tier = tiers[k];
  for (const t of (only ? [only] : [3, 4, 5])) {
    const row = ids.filter((k) => tiers[k] === t), mAll = med(row.map((k) => R[k].score));
    const mr = med(row.filter((k) => R[k].ranged).map((k) => R[k].score)) / mAll, mm = med(row.filter((k) => !R[k].ranged).map((k) => R[k].score)) / mAll;
    log(`tier ${t}: melee median ${mm.toFixed(2)} · ranged median ${mr.toFixed(2)}`);
  }
  log('BALANCE ' + JSON.stringify(R));
  if (fail.length) throw new Error('FAIL outliers ' + fail.join(', '));
} };
