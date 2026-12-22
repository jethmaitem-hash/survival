// Online (build 17): login states, leaderboard, cloud save and sync choices, with an in-memory stand-in for Firebase.
module.exports = { device: 'iPhone 13', async run(pg, shot, log) {
  await pg.evaluate(() => { UI.closeModals(); Save.data.seenIntro = true; const D = Daily.state(); D.last = Daily.dayKey(); });
  const r = await pg.evaluate(async () => {
    const out = { fail: [] }, F = (m) => out.fail.push(m), wait = (ms) => new Promise((res) => setTimeout(res, ms));
    // Firebase can't be reached from the test browser: the game falls back to offline and shows no account UI
    for (let i = 0; i < 80 && Online.state === 'loading'; i++) await wait(200);
    out.offline = Online.state + '/' + Online.reason; if (Online.state !== 'off') F('offline fallback');
    UI.showMenu(); if (document.querySelector('.lb-acct')) F('account chip while not set up');
    // stand-in backend
    const db = { lb: {}, saves: {} }, writes = [];
    const api = {
      user: null, current() { return api.user; },
      async google() { api.user = { uid: 'g1', name: 'Jo', guest: false }; Online.authChanged(api.user); return 'signed-in'; },
      async guest() { api.user = { uid: 'a1', name: '', guest: true }; Online.authChanged(api.user); },
      async signOut() { api.user = null; Online.authChanged(null); },
      async getScore(uid) { return db.lb[uid] ? { ...db.lb[uid] } : null; },
      async setScore(uid, e) { writes.push('score'); db.lb[uid] = { ...e, id: uid }; },
      async top(f, n) { return Object.entries(db.lb).map(([id, v]) => ({ ...v, id })).sort((a, b) => b[f] - a[f]).slice(0, n); },
      async above(f, v) { return Object.values(db.lb).filter((x) => x[f] > v).length; },
      async getSave(uid) { return db.saves[uid] ? { ...db.saves[uid] } : null; },
      async setSave(uid, b) { writes.push('save'); db.saves[uid] = { ...b }; },
    };
    db.lb.r1 = { name: 'Aria', cls: 'archmage', tier: 3, floor: 120, cp: 90000, level: 80, guest: false };
    db.lb.r2 = { name: 'Brann', cls: 'warrior', tier: 1, floor: 4, cp: 600, level: 6, guest: true };
    Online.state = 'loading'; Online.reason = ''; Online.attach(api);
    if (Online.state !== 'out') F('attach -> out');
    UI.closeModals(); UI.showTitle(); out.titleLogin = !!document.querySelector('.title-login [data-act="signIn"]'); if (!out.titleLogin) F('title sign-in button');
    UI.showMenu(); out.chip = !!document.querySelector('.lb-acct .dot'); if (!out.chip) F('account chip');
    // sign in with Google: local heroes, empty cloud -> local is uploaded, score posted
    await UI.acts.signIn.call(UI); await wait(100);
    out.after = Online.state + ' synced=' + Online.synced; if (Online.state !== 'in' || !Online.synced) F('signed in + synced');
    if (!db.saves.g1 || typeof db.saves.g1.data !== 'string') F('first upload');
    if (!db.lb.g1 || db.lb.g1.name !== Save.data.hero.name) F('score posted');
    // leaderboard window: sorted, me highlighted, my rank shown
    await UI.showRanks('floor'); await wait(50);
    out.rows = [...document.querySelectorAll('.rank-list .rk .who b')].map((b) => b.textContent).join(',');
    if (!out.rows.startsWith('Aria')) F('rank order');
    if (!document.querySelector('.rank-list .rk.me')) F('me highlighted');
    out.mine = (document.querySelector('.rk.mine .pos') || {}).textContent; if (!out.mine) F('my rank');
    // names from other players are text, never markup
    db.lb.r3 = { name: '<img src=x onerror=alert(1)>', cls: 'mage', tier: 1, floor: 2, cp: 1, level: 1, guest: true };
    await UI.showRanks('cp'); await wait(50); if (document.querySelector('.rank-list img')) F('name not escaped');
    UI.closeModals();
    // a change is sent to the cloud (debounced; pushNow forces it)
    const n0 = writes.filter((w) => w === 'save').length; Save.data.coins += 5; Save.save(); await Online.pushNow();
    if (writes.filter((w) => w === 'save').length !== n0 + 1) F('push after change');
    await Online.pushNow(); if (writes.filter((w) => w === 'save').length !== n0 + 1) F('no duplicate push');
    // another device saved newer progress, this device unchanged -> cloud is loaded
    const cloudData = JSON.parse(db.saves.g1.data); cloudData.coins = 777777; const t2 = Date.now() + 5000;
    db.saves.g1 = { data: JSON.stringify(cloudData), savedAt: t2, summary: { heroes: 1, best: 0, names: ['X'] } };
    Online.authChanged({ uid: 'g1', name: 'Jo', guest: false }); await wait(150);
    out.cloudCoins = Save.data.coins; if (Save.data.coins !== 777777) F('cloud not loaded');
    // both changed -> the player chooses
    Save.data.coins = 5; Save.save();
    const cd2 = JSON.parse(db.saves.g1.data); cd2.coins = 1; db.saves.g1 = { data: JSON.stringify(cd2), savedAt: Date.now() + 9000, summary: { heroes: 2, best: 9, names: ['A', 'B'] } };
    Online.authChanged({ uid: 'g1', name: 'Jo', guest: false }); await wait(150);
    out.choice = !!document.querySelector('.sync-modal [data-act="useCloud"]'); if (!out.choice) F('sync choice');
    UI.acts.keepLocal.call(UI); await wait(150);
    if (JSON.parse(db.saves.g1.data).coins !== 5 || Save.data.coins !== 5) F('keep local');
    // account window and sign out
    UI.showAccount(); if (!document.querySelector('.account-modal [data-act="signOut"]')) F('account window');
    await UI.acts.signOut.call(UI); await wait(50); if (Online.state !== 'out') F('sign out');
    // guest: can rank, gets a link-Google button
    await Online.guest(); await wait(100); UI.showAccount(); if (!document.querySelector('.account-modal [data-act="signIn"]')) F('guest link button');
    if (!db.lb.a1 || db.lb.a1.guest !== true) F('guest on rank');
    UI.closeModals();
    // inside an app's built-in browser, sign-in shows how to open the game in a real browser
    await UI.acts.signOut.call(UI); await wait(50);
    const ua = Object.getOwnPropertyDescriptor(Navigator.prototype, 'userAgent');
    Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone) [FBAN/MessengerForiOS;FBAV/400.0]', configurable: true });
    await UI.acts.signIn.call(UI); await wait(50);
    out.help = !!document.querySelector('.signin-help-modal [data-act="copyLink"]'); if (!out.help) F('in-app help');
    if (Online.state !== 'out') F('no sign-in inside in-app browser');
    delete navigator.userAgent;
    // a blocked window shows the same help
    UI.closeModals(); const g0 = api.google; api.google = async () => { throw { code: 'auth/popup-blocked' }; };
    await UI.acts.signIn.call(UI); await wait(50); if (!document.querySelector('.signin-help-modal')) F('blocked help'); api.google = g0;
    UI.closeModals();
    return out;
  });
  console.log('ONLINE', JSON.stringify(r));
  await pg.evaluate(() => { UI.closeModals(); UI.showMenu(); UI.closeModals(); UI.showRanks('floor'); }); await pg.waitForTimeout(300); await shot('online_rank');
  await pg.evaluate(() => { UI.closeModals(); UI.showMenu(); UI.closeModals(); }); await pg.waitForTimeout(300); await shot('online_lobby');
  if (r.fail.length) throw new Error('FAIL ' + r.fail.join(', '));
} };
