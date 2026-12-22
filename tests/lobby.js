// Lobby (build 16): daily login calendar, streaks, daily quests, rewards, layout.
module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  await pg.evaluate(() => { UI.closeModals(); Save.data.seenIntro = true; UI.showMenu(); });
  await pg.waitForTimeout(900);
  const r = await pg.evaluate(() => {
    const out = { fail: [] }, F = (m) => out.fail.push(m), d = Save.data, D = Daily.state();
    // the daily reward pops up once on the first lobby visit of the day
    out.popup = !!document.querySelector('.daily-modal'); if (!out.popup) F('daily popup');
    for (const s of ['.lb-top', '.lb-stage', '.lb-next', '.lb-play [data-arg="play"]', '.lb-nav [data-arg="classes"]', '[data-act="quests"]']) if (!document.querySelector(s)) F('missing ' + s);
    // claim day 1, cannot claim twice
    const c0 = d.coins; UI.acts.claimDaily.call(UI); out.day1 = d.coins - c0; if (out.day1 !== 300) F('day1 ' + out.day1);
    if (Daily.claim()) F('claimed twice');
    // a streak continues from yesterday; day 7 is the big one
    D.last = Daily.dayKey(-1); D.streak = 6; const sp0 = d.sp, k0 = d.mats.core || 0; const c7 = Daily.claim();
    if (!c7 || c7.day !== 7 || d.sp !== sp0 + 1 || (d.mats.core || 0) !== k0 + 6) F('day 7');
    // after day 7 the week restarts at day 1; a missed day resets too
    D.last = Daily.dayKey(-1); if (Daily.nextDay() !== 1) F('week wrap');
    D.last = Daily.dayKey(-3); D.streak = 4; if (Daily.nextDay() !== 1) F('missed day reset');
    D.last = Daily.dayKey(-1); D.streak = 4; if (Daily.nextDay() !== 5) F('streak continue');
    // quests: three different ones, progress from a run, claim, bonus chest
    D.qDate = ''; Daily.state(); out.quests = D.quests.map((q) => q.id + ':' + q.goal).join(',');
    if (D.quests.length !== 3 || new Set(D.quests.map((q) => q.id)).size !== 3) F('3 quests');
    const fake = { kills: 5000, wave: 30, startFloor: 1, bossKills: 3, player: { level: 40 }, coins: 99999, ascPath: ['x'], time: 3600 };
    const done = Daily.record(fake).concat(Daily.record(fake)); out.done = done.length; if (done.length !== 3) F('record ' + done.length);
    if (Daily.questsReady() !== 3) F('ready count');
    const cq = d.coins; for (let i = 0; i < 3; i++) if (!Daily.claimQuest(i)) F('claim quest ' + i);
    if (Daily.claimQuest(0)) F('quest claimed twice');
    if (!Daily.bonusReady()) F('bonus not ready'); const cb = d.coins; Daily.claimBonus(); if (d.coins - cb !== QUEST_BONUS.coins) F('bonus');
    if (Daily.questsReady() !== 0) F('nothing left');
    // a new day rolls new quests
    D.qDate = '2000-01-01'; Daily.state(); if (D.quests.some((q) => q.claimed) || D.bonus) F('new day roll');
    // early heroes never get guardian / ascension quests
    d.tower = d.tower || {}; const b0 = d.tower.best; d.tower.best = 0;
    for (let k = 0; k < 30; k++) { D.qDate = ''; d.hero.name = 'H' + k; Daily.state(); if (D.quests.some((q) => q.id === 'guardian' || q.id === 'ascend')) { F('early hard quest'); break; } }
    d.tower.best = b0; d.hero.name = 'Tester';
    return out;
  });
  console.log('LOBBY', JSON.stringify(r));
  await pg.evaluate(() => { UI.closeModals(); UI.showMenu(); UI.closeModals(); UI.showQuests(); }); await pg.waitForTimeout(300); await shot('lobby_quests');
  await pg.evaluate(() => { UI.closeModals(); UI.acts.go.call(UI, 'play'); }); await pg.waitForTimeout(200);
  const cur = await pg.evaluate(() => UI.cur); if (cur !== 'play') r.fail.push('play button ' + cur);
  if (r.fail.length) throw new Error('FAIL ' + r.fail.join(', '));
} };
