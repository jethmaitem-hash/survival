'use strict';
// the class lines this hero follows (one for a normal hero; a migrated legacy hero may own several)
function heroLines() { const d = Save.data, set = new Set((d.unlockedClasses || []).map((c) => CLASSES[c] && CLASSES[c].arch).filter(Boolean)); if (d.hero && CLASSES[d.hero.base]) set.add(CLASSES[d.hero.base].arch); return BASE_CLASSES.filter((a) => set.has(a)); }
// =====================================================================
// UI SCREENS — DOM menus (mobile-first): main menu, play setup, character,
// class development + evolution, skill tree, armory, equipment,
// achievements, settings; in-run overlays: level-up, pause, game over.
// =====================================================================
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// screens that belong to the active hero (their header shows the hero's name)
const HERO_SCREENS = ['kit', 'classes', 'skills', 'equipment', 'armory', 'character', 'story', 'achievements', 'play'];
const UI = {
  root: null, cur: null, stack: [],
  heroCache: {},
  init() {
    this.root = document.getElementById('ui');
    this.root.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]'); if (!el || el.classList.contains('disabled')) return;
      AudioSys.init();
      const act = el.dataset.act, arg = el.dataset.arg;
      if (this.acts[act]) { AudioSys.play('click'); this.acts[act].call(this, arg, el); }
    });
    window.addEventListener('keydown', (e) => {
      if (this.cur === 'ascend' && e.code === 'Enter') { const b = this.root.querySelector('.asc-go'); if (b) b.click(); }
      if ((this.cur === 'levelup' || this.cur === 'ascend') && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) { const i = +e.code.slice(-1) - 1; const c = this.root.querySelectorAll('.card')[i]; if (c) c.click(); }
    });
  },
  // ---------- helpers ----------
  icon(key, color, cls = 'ico') { return `<img class="${cls}" src="${Icons.get(key, color, 48)}" alt="">`; },
  heroImg(id, big) {
    const k = id + (big ? 'B' : '');
    if (this.heroCache[k]) return this.heroCache[k];
    const w = big ? 180 : 96, h = big ? 200 : 104, cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2;
    const c = cv.getContext('2d'); c.scale(2, 2);
    heroSheet(id).draw(c, 'idle', 0.2, w / 2, h * 0.9, big ? 2.9 : 1.5);
    return (this.heroCache[k] = cv.toDataURL());
  },
  currency() {
    const d = Save.data;
    return `<div class="currency"><span title="Coins">${this.icon('gold', '#ffd84a', 'ico sm')}${fmt(d.coins)}</span><span title="Skill Points">${this.icon('skillpt', '#60d0ff', 'ico sm')}${d.sp}</span>
      ${Object.keys(MAT_NAMES).map((m) => d.mats[m] ? `<span title="${MAT_NAMES[m]}">${this.icon(MAT_ICONS[m], null, 'ico sm')}${fmt(d.mats[m])}</span>` : '').join('')}</div>`;
  },
  screen(id, title, body, opts = {}) {
    this.cur = id;
    const h = Save.data.hero;
    if (h && HERO_SCREENS.includes(id)) title = `<small class="who">${esc(h.name)}</small>${title}`;
    this.root.innerHTML = `<div class="screen ${id}">
      <header>${opts.noBack ? '' : `<button class="back" data-act="${opts.backAct || 'back'}">‹</button>`}<h2>${title}</h2>${id === 'heroes' || id === 'create' ? '' : this.currency()}</header>
      <div class="content">${body}</div></div>`;
    this.root.classList.add('on');
    document.body.classList.add('menu');
  },
  hide() { this.root.innerHTML = ''; this.root.classList.remove('on'); this.cur = null; document.body.classList.remove('menu'); },
  toast(msg, color = '#ffd84a') {
    const t = document.createElement('div'); t.className = 'toast'; t.style.borderColor = color; t.innerHTML = msg;
    document.body.appendChild(t); setTimeout(() => t.classList.add('out'), 2200); setTimeout(() => t.remove(), 2700);
  },
  modal(html, cls = '') {
    const m = document.createElement('div'); m.className = 'modal ' + cls; m.innerHTML = `<div class="modal-box">${html}</div>`;
    m.addEventListener('click', (e) => { if (e.target === m) m.remove(); });
    (this.root.classList.contains('on') ? this.root : document.body).appendChild(m);
    m.addEventListener('click', (e) => { const el = e.target.closest('[data-act]'); if (el && el.dataset.close !== undefined) m.remove(); });
    return m;
  },
  closeModals() { document.querySelectorAll('.modal').forEach((m) => m.remove()); },
  stars(n, max) { let s = ''; for (let i = 0; i < max; i++) s += `<i class="pip ${i < n ? 'on' : ''}"></i>`; return `<span class="pips">${s}</span>`; },
  // ===================================================================
  // MAIN MENU
  // ===================================================================
  // ===================================================================
  // HEROES — create, choose, delete. Each hero keeps its own record.
  // ===================================================================
  // TITLE — the first thing you see: what the game is, and one clear button
  showTitle() {
    const h = Save.data.hero, n = Save.heroes().length;
    const K = h ? CLASSES[Save.data.currentClass] : null, t = h ? (Save.data.tower || {}) : {};
    const best = t.best || 0, pct = Math.min(100, best / TOWER_FLOORS * 100);
    this.cur = 'title';
    const feats = `<div class="title-feats"><span>🏰 <b>${TOWER_FLOORS}</b> floors</span><span>👑 <b>${TOWER_FLOORS / 10}</b> guardians</span><span>✦ <b>${Object.keys(CLASSES).length}</b> classes</span></div>`;
    const logo = `<div class="title-logo"><div class="logo-crest"><span class="sw l">🗡️</span><span class="gem">◆</span><span class="sw r">🗡️</span></div><h1><span>LAST</span> <span>STAND</span></h1><p>ENDLESS FANTASY SURVIVAL</p></div>`;
    this.root.innerHTML = `<div class="screen title-screen"><div class="content">
      ${logo}
      ${h ? `<div class="title-hero">
          <canvas id="menu-hero" width="360" height="360"></canvas>
          <div class="th-info"><b>${esc(h.name)}</b><small style="color:${TIER_COLORS[K.tier]}">${esc(K.name)} · Tier ${K.tier}</small><small>Lv ${Save.data.level} · CP ${fmt(Prog.power(Save.data.currentClass))}</small>
            <div class="tw-bar"><i style="width:${pct.toFixed(1)}%"></i></div><small class="tw-txt">Tower: best floor <b>${best}</b> / ${TOWER_FLOORS}</small></div>
        </div>
        ${(() => { const dr = Daily.canClaim(), qr = Daily.questsReady(); return dr || qr ? `<div class="title-ribbon">${dr ? `🎁 Daily reward ready · day ${Daily.nextDay()}` : ''}${dr && qr ? ' &nbsp;·&nbsp; ' : ''}${qr ? `📜 ${qr} quest reward${qr > 1 ? 's' : ''}` : ''}</div>` : ''; })()}
        <button class="big play glow" data-act="titlePlay">▶ CONTINUE</button>
        <button class="wide ghost" data-act="titleHeroes">Switch or create hero <small>${n} hero${n === 1 ? '' : 'es'}</small></button>
        ${feats}`
      : `<p class="title-pitch">The Hollow Tower rises over a dying realm. <b>Climb it.</b></p>
        <div class="title-classes">${BASE_CLASSES.map((id, i) => `<div style="--d:${i * 0.25}s"><img src="${this.heroImg(id, true)}"><small>${esc(CLASSES[id].name)}</small></div>`).join('')}</div>
        <button class="big play glow" data-act="titlePlay">▶ START YOUR ADVENTURE</button>
        ${feats}
        <div class="title-steps"><span><i>1</i>Create a hero</span><span><i>2</i>Climb the tower</span><span><i>3</i>Grow into a legend</span></div>`}
      ${this.titleAccount()}
      <p class="hint title-ctrl">📱 Left thumb moves · skills on the right &nbsp;·&nbsp; ⌨️ WASD · E · Q · Space · T target</p>
      </div></div>`;
    this.root.classList.add('on'); document.body.classList.add('menu');
    App.menuHeroCanvas = document.getElementById('menu-hero');
    this.talentNotice();
  },
  // one-time notice when old per-class skill trees were merged into the hero talent tree
  talentNotice() { if (Save._talentRefund) { this.toast(`Skill trees are now one hero Talent Tree: ${Save._talentRefund} skill points refunded`, '#60d0ff'); Save._talentRefund = 0; } },
  showCreate(first) {
    const base = this.createBase || 'warrior';
    const ROLE = { warrior: ['Tank · Melee', 1, 'Shrugs off hits, cleaves crowds. Forgiving: the best first hero.'], archer: ['Ranged · Precision', 2, 'Fast attacks, crits and multishot. Keep your distance.'], mage: ['Caster · Area', 3, 'Huge area spells and the strongest ultimate, but fragile.'], assassin: ['Burst · Mobility', 3, 'Crits, dodges and dashes. High risk, high reward.'] };
    const cards = BASE_CLASSES.map((id) => {
      const K = CLASSES[id], R = ROLE[id];
      return `<button class="hero-pick ${id === base ? 'sel' : ''}" data-act="pickBase" data-arg="${id}"><img src="${this.heroImg(id, true)}"><b>${esc(K.name)}</b><small>${R[0]}</small><span class="stars">${'★'.repeat(R[1])}${'☆'.repeat(3 - R[1])}</span></button>`;
    }).join('');
    const K = CLASSES[base], R = ROLE[base];
    const lines = []; let c = base; for (let t = 0; t < 4; t++) { const kids = CLASSES[c].children || []; if (!kids.length) break; lines.push(kids.map((k) => CLASSES[k].name).join(' / ')); c = kids[0]; }
    this.screen('create', first ? 'Create Your Hero' : 'New Hero', `
      ${first ? `<p class="hint">Two quick steps. Not sure? <b>Warrior</b> is the easiest start; you can create more heroes later.</p>` : ''}
      <section><h3><span class="step">1</span> Choose a class</h3><div class="hero-picks">${cards}</div>
        <div class="hero-preview"><img src="${this.heroImg(base, true)}"><div><h4 style="color:${TIER_COLORS[1]}">${esc(K.name)} <small>${R[0]}</small></h4><p>${esc(K.desc)}</p><p class="hint">${R[2]}</p>
          <p class="abil"><b>Skill</b> ${esc(ABILITIES[K.active].name)} · <b>Ultimate</b> ${esc(ABILITIES[K.ult].name)}</p>
          <p class="hint">Grows into: ${lines.map(esc).join(' → ')}</p></div></div></section>
      <section><h3><span class="step">2</span> Name your hero <small>(optional)</small></h3><input id="hero-name" class="hero-name" maxlength="14" placeholder="${esc(K.name)}" value="${esc(this.createName || '')}" autocomplete="off"></section>
      <button class="big play sticky" data-act="createHero">✦ ${first ? 'BEGIN AS' : 'CREATE'} ${esc(K.name.toUpperCase())}</button>`, first ? { backAct: 'title' } : {});
  },
  showHeroes(launch) {
    const list = Save.heroes();
    if (!list.length) return this.showCreate(true);
    this.heroLaunch = !!launch;
    const cards = list.map((h) => {
      const r = h.rec, K = CLASSES[r.currentClass] || CLASSES[h.base], t = (r.tower || {}), rk = ((r.classes || {})[r.currentClass] || {}).rank || 1;
      const cp = h.active ? Prog.power(r.currentClass) : r.cpCache || 0;
      const main = h.active && !launch ? '<span class="tag">Playing</span>' : `<button class="gold" data-act="selectHero" data-arg="${h.id}">${launch ? 'Enter' : 'Select'}</button>`;
      return `<div class="hero-slot ${h.active ? 'sel' : ''}"><img src="${this.heroImg(r.currentClass || h.base)}"><div class="hs-info"><b>${esc(h.name)}</b><small style="color:${TIER_COLORS[K.tier]}">${esc(K.name)} · Tier ${K.tier} · Rank ${rk} ${rankTitle(rk)}</small>
        <small>Lv ${r.level} · CP ${fmt(cp)} · Best floor ${t.best || 0} · ${fmt(r.coins || 0)} coins</small></div>
        <div class="hs-btns">${main}${launch ? '' : `<button class="danger sm" data-act="deleteHero" data-arg="${h.id}">✕</button>`}</div></div>`;
    }).join('');
    this.screen('heroes', launch ? 'Choose Your Hero' : 'Heroes', `<p class="hint">Each hero has its own class development, talent tree, equipment, armory, coins, story and tower floors.</p>${cards}
      ${list.length < MAX_HEROES ? `<button class="big" data-act="newHero">+ Create a new hero <small>${list.length}/${MAX_HEROES}</small></button>` : `<p class="hint">Hero slots full (${MAX_HEROES}).</p>`}
      ${launch ? '<button class="wide" data-act="go" data-arg="heroes">Manage heroes (delete)</button>' : ''}`, launch ? { backAct: 'title' } : {});
  },
  // ===================================================================
  // LOBBY (build 16): the hero's home. Top bar, hero on stage, side buttons with badges,
  // the next-form teaser, Play, and a bottom nav. Daily reward and quests bring players back.
  // ===================================================================
  showMenu() {
    setTimeout(() => this.talentNotice(), 400);
    if (!Save.data.hero) return this.showCreate(true);
    const d = Save.data, C = CLASSES[d.currentClass], rec = Prog.classRec(d.currentClass), t = towerData();
    const evoReady = Prog.anyEvolutionAvailable(), ach = ACHIEVEMENTS.filter((a) => d.achievements[a.id]).length;
    const D = Daily.state(), dailyReady = Daily.canClaim(), qReady = Daily.questsReady(), qDone = D.quests.filter((q) => q.prog >= q.goal).length;
    AudioSys.setMusic('menu');
    this.cur = 'menu';
    const best = t.best || 0, nextG = Math.min(TOWER_FLOORS, Math.floor(best / 10) * 10 + 10);
    const side = (act, ic, label, badge, hot) => `<button class="lb-sbtn ${hot ? 'hot' : ''}" data-act="${act}"><span class="sic">${ic}</span><small>${label}</small>${badge ? `<i class="dot ${hot ? '' : 'muted'}">${badge}</i>` : ''}</button>`;
    const nav = (arg, ic, label, dot) => `<button data-act="go" data-arg="${arg}" class="${dot ? 'notify' : ''}">${ic}<small>${label}</small>${dot ? `<i class="dot">${dot === true ? '!' : dot}</i>` : ''}</button>`;
    // mystery silhouette of the next form in this class line
    const kids = (C.children || []).filter((k) => CLASSES[k].arch === C.arch), lvl = ASCEND_LEVELS[C.tier];
    const teaser = kids.length ? `<button class="lb-next" data-act="go" data-arg="classes" style="--tc:${TIER_COLORS[C.tier + 1] || '#ffd84a'}">
        <div class="sil"><img src="${this.heroImg(kids[0], true)}"><b>?</b></div>
        <div class="nx"><small>NEXT FORM · TIER ${C.tier + 1}</small><b>${kids.map((k) => esc(CLASSES[k].name)).join(' / ')}</b><small>${lvl ? `Reach <b>level ${lvl}</b> in a run to ascend` : 'Evolve it in Class Development'}</small></div><span class="chev">›</span></button>`
      : `<div class="lb-next done" style="--tc:${TIER_COLORS[5]}"><div class="nx"><small>MYTHIC FORM REACHED</small><b>♛ ${esc(C.name)}</b><small>Now conquer floor ${TOWER_FLOORS}</small></div></div>`;
    this.root.innerHTML = `<div class="screen lobby">
      <header class="lb-top">
        <button class="lb-prof" data-act="go" data-arg="character"><img src="${this.heroImg(d.currentClass)}"><span class="lv">${d.level}</span><div><b>${esc(d.hero.name)}</b><small>Lv ${d.level} · CP ${fmt(Prog.power(d.currentClass))}</small></div></button>
        ${this.currency()}
        ${Online.state === 'off' ? '' : `<button class="lb-acct ${Online.state === 'in' ? 'on' : ''}" data-act="account" aria-label="Account">👤${Online.state === 'out' ? '<i class="dot">!</i>' : ''}</button>`}
        <button class="lb-gear" data-act="go" data-arg="settings" aria-label="Settings">⚙</button>
      </header>
      <div class="lb-stage">
        <div class="lb-side l">${side('daily', '🎁', 'Daily', dailyReady ? '!' : '', dailyReady)}${side('quests', '📜', 'Quests', qReady || `${qDone}/${D.quests.length}`, qReady > 0)}${side('ranks', '🌍', 'Rank', '')}</div>
        <div class="lb-hero" data-act="go" data-arg="character"><canvas id="menu-hero" width="360" height="360"></canvas>
          <div class="lb-plaque"><b style="color:${TIER_COLORS[C.tier]}">${esc(C.name)}</b><small>Tier ${C.tier} · Rank ${rec.rank} ${rankTitle(rec.rank)}</small></div></div>
        <div class="lb-side r">${side('storyGo', '👑', 'Story', '')}${side('achGo', '🏆', 'Trophies', '')}${side('heroesGo', '👥', 'Heroes', '')}</div>
      </div>
      ${teaser}
      <div class="lb-play">
        <div class="tw-bar wide-bar"><i style="width:${Math.min(100, best / TOWER_FLOORS * 100).toFixed(1)}%"></i><span>🏰 Best floor ${best} / ${TOWER_FLOORS} · 👑 next guardian: floor ${nextG}</span></div>
        <button class="big play glow" data-act="go" data-arg="play">▶ PLAY${best > 1 ? `<small>continue from floor ${best}</small>` : '<small>enter the Hollow Tower</small>'}</button>
      </div>
      <nav class="lb-nav hero-panel"><h3 class="sr">${esc(d.hero.name)}'s development</h3>
        ${nav('classes', this.icon('skillpt', '#c060ff'), 'Classes', evoReady)}${nav('skills', this.icon('ability', '#60d0ff'), 'Talents', d.sp > 0 ? d.sp : 0)}${nav('equipment', this.icon('slot:chest', '#8a9ab0'), 'Gear', 0)}${nav('armory', this.icon('w:rifle', '#d4a63a'), 'Armory', 0)}${nav('character', this.icon('hp', '#ff7070'), 'Hero', 0)}
      </nav>
    </div>`;
    this.root.classList.add('on'); document.body.classList.add('menu');
    App.menuHeroCanvas = document.getElementById('menu-hero');
    if (!d.seenIntro) { d.seenIntro = true; Save.save(); this.showHelp(); }
    else if (dailyReady && this._dailyPopped !== Daily.dayKey() + d.hero.name) { this._dailyPopped = Daily.dayKey() + d.hero.name; setTimeout(() => { if (this.cur === 'menu' && !this.root.querySelector('.modal')) this.showDaily(); }, 450); }
  },
  // ---------------- ONLINE (build 17) ----------------
  avatarBtn(cls) {
    const u = Online.user || {}, name = u.guest ? '' : (u.name || ''), ch = name.trim().charAt(0).toUpperCase();
    const cols = ['#1a73e8', '#d93025', '#188038', '#e37400', '#8430ce', '#007b83', '#c5221f', '#3c4043'];
    let h = 0; for (const c of String(u.uid || name || 'x')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const face = ch ? esc(ch) : '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><circle cx="12" cy="8" r="4.2"/><path d="M3.5 21c.8-4.6 4.2-7 8.5-7s7.7 2.4 8.5 7z"/></svg>';
    return `<button class="${cls}" style="--av:${cols[h % cols.length]}" data-act="account" aria-label="Account">${face}</button>`;
  },
  titleAccount() {
    const O = Online;
    // signed in: a plain round avatar in the corner (like Gmail); the name shows only in the account panel
    if (O.state === 'in') return this.avatarBtn('title-avatar');
    if (O.state === 'out') return `<div class="title-login"><button class="google" data-act="signIn"><b>G</b> Sign in with Google</button><button class="ghost" data-act="guest">Play as guest</button><small>Sign in to join the global rank and keep your heroes on every device.</small></div>`;
    if (O.state === 'loading') return '<p class="hint">Connecting…</p>';
    return '';
  },
  showSignInHelp(why) {
    const url = location.href.split('#')[0];
    this.closeModals();
    this.modal(`<h3>🔑 Open in your browser to sign in</h3>
      <p>${why ? `Google sign-in didn't open: ${esc(why)}.` : 'This page is open inside an app, and Google doesn\'t allow signing in here.'}</p>
      <p class="hint">Open the game in <b>Chrome</b> or <b>Safari</b>: tap the app's <b>⋮</b> or <b>…</b> menu and choose <b>Open in browser</b>, or copy the link below and paste it in your browser.</p>
      <div class="row"><input class="copy-url" readonly value="${esc(url)}"><button data-act="copyLink">📋 Copy</button></div>
      <button class="wide" data-act="guest">Play as guest for now <small>link Google later from 👤 Account</small></button>
      <button data-act="noop" data-close>Close</button>`, 'signin-help-modal');
  },
  showAccount() {
    const O = Online; let body;
    if (O.state === 'in') {
      const ago = O.lastSync ? Math.max(0, Math.round((Date.now() - O.lastSync) / 60000)) : null;
      body = `<div class="acct-card"><span class="acct-av">${O.user.guest ? '👤' : '✦'}</span><div><b>${esc(O.label())}</b><small>${O.user.guest ? 'Guest account: progress is kept on this browser\'s account only' : 'Google account'}</small></div></div>
        <p class="hint">☁ Cloud save ${O.synced ? (ago === null ? 'on' : `synced ${ago ? ago + ' min ago' : 'just now'}`) : 'waiting for your choice'} · 🌍 your best hero is on the global rank.</p>
        <div class="row"><button data-act="syncNow">☁ Save now</button><button data-act="ranks">🌍 Global rank</button></div>
        ${O.user.guest ? '<button class="google wide" data-act="signIn"><b>G</b> Link a Google account <small>keep this progress and play on any device</small></button>' : ''}
        <button class="danger wide" data-act="signOut">Sign out</button>`;
    } else if (O.state === 'out') {
      body = `<p>Sign in to <b>join the global rank</b> and keep your heroes in the cloud, so you can continue on any device.</p>
        <button class="google wide" data-act="signIn"><b>G</b> Sign in with Google</button><button class="wide" data-act="guest">Play as guest <small>rank now, link Google later</small></button>`;
    } else if (O.state === 'loading') body = '<p class="hint">Connecting…</p>';
    else body = `<p class="hint">${O.reason === 'unreachable' ? 'The online service can\'t be reached right now. Your progress is still saved on this device.' : 'Online features aren\'t set up on this copy of the game.'}</p>`;
    this.closeModals();
    this.modal(`<h3>👤 Account</h3>${body}<button data-act="noop" data-close>Close</button>`, 'account-modal');
  },
  async showRanks(by) {
    const O = Online, tabs = [['floor', '🏰 Best floor'], ['cp', '⚔ Power']];
    const head = `<h3>🌍 Global Rank</h3><div class="seg rank-tabs">${tabs.map(([k, l]) => `<button class="${k === by ? 'sel' : ''}" data-act="ranks" data-arg="${k}">${l}</button>`).join('')}</div>`;
    const foot = O.state === 'out' ? '<button class="google wide" data-act="signIn"><b>G</b> Sign in to join the rank</button>' : '';
    this.closeModals();
    if (!O.api) { this.modal(`${head}<p class="hint">${O.state === 'loading' ? 'Connecting…' : O.reason === 'unreachable' ? 'The rank can\'t be reached right now.' : 'The global rank isn\'t set up on this copy of the game.'}</p><button data-act="noop" data-close>Close</button>`, 'rank-modal'); return; }
    this.modal(`${head}<div class="rank-list"><p class="hint">Loading…</p></div>${foot}<button data-act="noop" data-close>Close</button>`, 'rank-modal');
    const box = () => this.root.querySelector('.rank-modal .rank-list');
    let rows = [], mine = null, myRank = null;
    try {
      await O.submit();
      rows = await O.top(by);
      mine = O.best; if (mine && O.user) myRank = await O.rankOf(by, mine[by] | 0);
    } catch (e) { console.warn(e); if (box()) box().innerHTML = '<p class="hint">The rank can\'t be loaded right now. Try again later.</p>'; return; }
    if (!box()) return; // closed meanwhile
    const uid = O.user && O.user.uid, medal = ['🥇', '🥈', '🥉'];
    const line = (r, i) => { const K = CLASSES[r.cls], v = by === 'cp' ? fmt(r.cp | 0) : `F${r.floor | 0}`;
      return `<div class="rk ${r.id === uid ? 'me' : ''}"><span class="pos">${medal[i] || i + 1}</span><div class="who"><b>${esc(String(r.name || 'Hero'))}</b><small style="color:${K ? TIER_COLORS[K.tier] : '#aaa'}">${K ? esc(K.name) : '?'} · Lv ${r.level | 0}${r.guest ? ' · guest' : ''}</small></div><span class="val">${v}</span></div>`; };
    box().innerHTML = rows.length ? rows.map(line).join('') : '<p class="hint">No heroes on the rank yet. Be the first!</p>';
    if (mine && myRank) box().insertAdjacentHTML('afterend', `<div class="rk me mine"><span class="pos">#${myRank}</span><div class="who"><b>You · ${esc(mine.name)}</b><small>${by === 'cp' ? 'Power' : 'Best floor'}</small></div><span class="val">${by === 'cp' ? fmt(mine.cp | 0) : 'F' + (mine.floor | 0)}</span></div>`);
  },
  showSyncChoice(cloud, local) {
    Online._choice = cloud;
    const s = cloud.summary || {}, when = (t) => t ? new Date(t).toLocaleString() : '?';
    const card = (title, x, t, act, label) => `<div class="sync-card"><b>${title}</b><small>${x.heroes | 0} hero${(x.heroes | 0) === 1 ? '' : 'es'} · best floor ${x.best | 0}</small><small>${(x.names || []).map((n) => esc(String(n))).join(', ')}</small><small>Saved ${when(t)}</small><button class="${act === 'useCloud' ? 'gold' : ''}" data-act="${act}">${label}</button></div>`;
    this.closeModals();
    this.modal(`<h3>☁ Two saves found</h3><p class="hint">This device and your account have different progress. Pick the one to keep: the other is replaced.</p>
      <div class="sync-choice">${card('Cloud save', s, cloud.savedAt, 'useCloud', 'Use cloud save')}${card('This device', local, Save.data.savedAt, 'keepLocal', 'Keep this device')}</div>`, 'sync-modal');
  },
  showDaily() {
    const D = Daily.state(), ready = Daily.canClaim(), cur = ready ? Daily.nextDay() : D.streak;
    const icons = (r) => Object.keys(r).filter((k) => k !== 'big').map((k) => k === 'coins' ? this.icon('gold', '#ffd84a', 'ico') : k === 'sp' ? this.icon('skillpt', '#60d0ff', 'ico') : this.icon(MAT_ICONS[k], null, 'ico')).join('');
    const days = DAILY_REWARDS.map((r, i) => {
      const n = i + 1, got = ready ? n < cur : n <= cur, today = ready && n === cur;
      return `<div class="dday ${got ? 'got' : ''} ${today ? 'today' : ''} ${r.big ? 'big' : ''}"><small>Day ${n}</small><span>${icons(r)}</span><em>${Daily.rewardText(r).replace(/ · /g, '<br>')}</em>${got ? '<i>✔</i>' : ''}</div>`;
    }).join('');
    this.closeModals();
    this.modal(`<h3>🎁 Daily Reward</h3><p class="hint">Come back every day. Day 7 is a big chest. Miss a day and the week starts over.</p>
      <div class="dgrid">${days}</div>
      ${ready ? `<button class="big play glow" data-act="claimDaily">Claim day ${cur}</button>` : `<p class="hint">✔ Claimed today (day ${cur}). Day ${(cur % 7) + 1} unlocks in <b>${Daily.timeLeft()}</b>.</p>`}
      <button data-act="noop" data-close>Close</button>`, 'daily-modal');
  },
  showQuests() {
    const D = Daily.state();
    const rows = D.quests.map((q, i) => {
      const Q = Daily.def(q.id), done = q.prog >= q.goal, pct = Math.min(100, q.prog / q.goal * 100);
      return `<div class="quest ${done ? 'done' : ''} ${q.claimed ? 'claimed' : ''}"><span class="qi">${Q.icon}</span><div class="qb"><b>${esc(Q.name)}</b><small>${Q.text(q.goal)}</small>
        <div class="tw-bar"><i style="width:${pct.toFixed(0)}%"></i></div><small class="qp">${fmt(Math.floor(q.prog))} / ${fmt(q.goal)} · ${Daily.rewardText(Q.reward)}</small></div>
        ${q.claimed ? '<span class="qok">✔</span>' : done ? `<button class="gold" data-act="claimQuest" data-arg="${i}">Claim</button>` : ''}</div>`;
    }).join('');
    const allClaimed = D.quests.every((q) => q.claimed);
    this.closeModals();
    this.modal(`<h3>📜 Daily Quests</h3><p class="hint">Progress counts when a run ends. New quests in <b>${Daily.timeLeft()}</b>.</p>${rows}
      <div class="quest bonus ${D.bonus ? 'claimed' : ''}"><span class="qi">🧰</span><div class="qb"><b>Daily Chest</b><small>Finish all three quests · ${Daily.rewardText(QUEST_BONUS)}</small></div>${D.bonus ? '<span class="qok">✔</span>' : allClaimed ? '<button class="gold" data-act="claimQuestBonus">Open</button>' : '<span class="qlock">🔒</span>'}</div>
      <div class="row"><button data-act="noop" data-close>Close</button><button class="gold" data-act="go" data-arg="play">▶ Play now</button></div>`, 'quest-modal');
  },
  rewardPop(title, r) {
    AudioSys.play('chest');
    this.closeModals();
    this.modal(`<div class="reward-pop"><div class="rp-burst"></div><h3>${title}</h3><p>${Daily.rewardText(r).split(' · ').map((x) => `<span>${x}</span>`).join('')}</p></div><button class="big play" data-act="noop" data-close>Awesome!</button>`, 'reward-modal');
  },
  showHelp() {
    this.modal(`<h3>How to play</h3>
      <div class="help">
      <p><b>Phone / tablet:</b> drag anywhere on the left half to move (floating joystick). Your hero <b>auto-aims and auto-attacks</b> the nearest enemy. Buttons on the right: <b>Dash</b>, <b>Ability</b>, <b>Ultimate</b> (charges as you fight). Hold <b>Attack</b> to attack even with auto-fire off.</p>
      <p><b>Keyboard &amp; mouse:</b> WASD move · mouse aims · left click attacks · Space dash · E ability · Q ultimate · Esc pause.</p>
      <p>Collect XP gems to level up and choose upgrades. Climb the Hollow Tower: clear each floor, duel a unique guardian every 10th floor, and face the Hollow King on floor 300. Coins, materials and class XP are kept after each run — use them to evolve classes, learn skills, unlock weapons and upgrade equipment.</p>
      </div><button class="big" data-act="noop" data-close>Got it</button>`);
  },
  acts: {
    noop() {},
    back() { this.closeModals(); this.showMenu(); },
    go(id) { this.closeModals(); ({ play: () => this.showPlay(), character: () => this.showCharacter(), classes: () => this.showClasses(), skills: () => this.showSkills(), armory: () => this.showArmory(), equipment: () => this.showEquipment(), achievements: () => this.showAchievements(), story: () => this.showStoryScreen(), heroes: () => this.showHeroes(), settings: () => this.showSettings() })[id](); },
    help() { this.showHelp(); },
    daily() { this.showDaily(); },
    account() { this.showAccount(); },
    ranks(by) { this.showRanks(by || 'floor'); },
    signIn() { Online.signIn(); },
    copyLink() {
      const url = location.href.split('#')[0], done = () => this.toast('Link copied: paste it in Chrome or Safari', '#60ff90');
      const inp = this.root.querySelector('.copy-url');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, () => { if (inp) { inp.select(); document.execCommand('copy'); done(); } });
      else if (inp) { inp.select(); document.execCommand('copy'); done(); }
    },
    guest() { this.closeModals(); Online.guest(); },
    signOut() { Online.signOut(); this.closeModals(); },
    syncNow() { Online.pushNow().then(() => { this.toast('☁ Saved to the cloud', '#60d0ff'); if (this.root.querySelector('.account-modal')) this.showAccount(); }); },
    useCloud() { if (Online._choice) Online.useCloud(Online._choice); },
    keepLocal() { Online.keepLocal(); },
    quests() { this.showQuests(); },
    storyGo() { this.showStoryScreen(); },
    achGo() { this.showAchievements(); },
    heroesGo() { this.showHeroes(); },
    claimDaily() { const c = Daily.claim(); if (!c) return; this.showMenu(); this.rewardPop(`Day ${c.day} reward!`, c.reward); },
    claimQuest(i) { const r = Daily.claimQuest(+i); if (!r) return; this.showMenu(); this.rewardPop('Quest complete!', r); },
    claimQuestBonus() { const r = Daily.claimBonus(); if (!r) return; this.showMenu(); this.rewardPop('Daily Chest opened!', r); },
    title() { this.closeModals(); this.showTitle(); },
    // title PLAY: continue the current hero, otherwise start creating the first one
    titlePlay() { AudioSys.play('buy'); if (Save.data.hero) { this.heroLaunch = false; this.showMenu(); } else this.showCreate(true); },
    titleHeroes() { this.showHeroes(true); },
    kit(a) { this.showKit(a); },
    pickBase(id) { const n = document.getElementById('hero-name'); this.createName = n ? n.value : ''; this.createBase = id; this.showCreate(!Save.data.hero); },
    createHero() {
      const n = document.getElementById('hero-name'), base = this.createBase || 'warrior';
      if (!Save.createHero(n ? n.value : '', base)) { AudioSys.play('deny'); return this.toast('Could not create hero', '#ff6060'); }
      this.createName = ''; this.createBase = null; AudioSys.play('evolve');
      this.toast(`${Save.data.hero.name} the ${CLASSES[base].name} joins the Last Stand!`); this.showMenu();
    },
    newHero() { this.createBase = null; this.createName = ''; this.showCreate(false); },
    selectHero(id) { if (Save.switchHero(id)) { AudioSys.play('buy'); this.heroLaunch = false; this.toast(`Now playing ${Save.data.hero.name}`); this.showMenu(); } },
    deleteHero(id) { const h = Save.heroes().find((x) => x.id === id); if (!h) return; this.modal(`<h3>Delete ${esc(h.name)}?</h3><p>This hero's level, classes, skills, gear, coins and tower record are lost forever.</p><div class="row"><button data-act="noop" data-close>Cancel</button><button class="danger" data-act="doDeleteHero" data-arg="${id}" data-close>Delete</button></div>`); },
    doDeleteHero(id) { Save.deleteHero(id); this.closeModals(); if (Save.data.hero) this.showHeroes(); else this.showCreate(true); },
    // play setup
    arena(id) { Save.data.arena = id; this.showPlay(); },
    pickClass(id) { Save.data.currentClass = id; this.playAttack = 0; this.showPlay(); },
    atkOpt(i) { this.playAttack = +i; this.showPlay(); },
    start() { Save.save(); this.hide(); App.startRun({ mode: Save.data.lastMode, classId: Save.data.currentClass, arena: Save.data.arena, attackOpt: this.playAttack || 0, startFloor: Save.data.towerStart || 1 }); },
    startFloor(f) { Save.data.towerStart = +f; Save.save(); this.showPlay(); },
    storyClose() { const g = App.game; this.hide(); if (g) g.paused = false; Input.st.lmb = false; },
    // classes
    lineage(id) { this.classTab = id; this.showClasses(); },
    classInfo(id) { this.showClassInfo(id); },
    ascendFrom(id) { Save.data.currentClass = id; this.playAttack = 0; Save.save(); this.closeModals(); this.showPlay(); },
    selectClass(id) { Save.data.currentClass = id; Save.save(); this.closeModals(); this.toast(`${CLASSES[id].name} selected`); this.showClasses(); },
    evolve(arg) { const [child, parent] = arg.split('|'); this.confirmEvolve(child, parent); },
    doEvolve(arg) { const [child, parent] = arg.split('|'); this.closeModals(); if (Prog.evolve(child, parent)) { this.evolutionCinematic(parent, child); App.checkAchievements(); } else { AudioSys.play('deny'); } },
    // skills
    treeOf(id) { this.treeClass = id; this.showSkills(); },
    node(id) { this.showNode(id); },
    learn(id) { if (Prog.learn(this.treeClass, id)) { AudioSys.play('buy'); this.closeModals(); this.showSkills(); this.showNode(id); } else AudioSys.play('deny'); },
    respec() {
      const c = Prog.respecCost(this.treeClass);
      this.modal(`<h3>Reset talents?</h3><p>All ${Prog.pointsSpent(this.treeClass)} skill points in your talent tree are refunded.</p><p>Cost: <b>${fmt(c)} coins</b></p>
        <div class="row"><button data-act="noop" data-close>Cancel</button><button class="gold ${Save.data.coins < c ? 'disabled' : ''}" data-act="doRespec" data-close>Reset</button></div>`);
    },
    pickAbility(arg) {
      const [kind, abId] = String(arg).split('|'), id = this.treeClass;
      const o = abId && Loadout.options(id, kind).find((x) => x.id === abId);
      if (o && !o.unlocked) { AudioSys.play('deny'); return this.toast(`Unlocks at hero level ${o.lvl}`, '#ff8080'); }
      Loadout.set(kind, abId || null); AudioSys.play('buy'); this.toast(`${kind === 'ult' ? 'Ultimate' : 'Skill'}: ${ABILITIES[Loadout.ability(id, kind)].name}`); this.showSkills();
    },
    doRespec() { if (Prog.respec(this.treeClass)) { AudioSys.play('buy'); this.toast('Skill points refunded'); this.showSkills(); } else AudioSys.play('deny'); },
    // armory
    unlockWeapon(id) {
      const W = WEAPONS[id], d = Save.data;
      if (d.coins < W.unlock) return AudioSys.play('deny');
      d.coins -= W.unlock; d.unlockedWeapons.push(id); Save.save(); AudioSys.play('buy'); this.toast(`${W.name} unlocked!`); this.showArmory();
    },
    // equipment
    eqFilter(f) { this.eqFilter = f; this.showEquipment(); },
    eqSort(k) { this.eqSort = k; this.showEquipment(); },
    equipBest() {
      const d = Save.data, { plan, gain } = this.bestPlan(), n = Object.keys(plan).length; if (!n) return;
      const before = Prog.power(d.currentClass);
      for (const s in plan) { const it = plan[s], i = d.equipment.inv.findIndex((x) => x.id === it.id); if (i < 0) continue; const old = d.equipment.slots[s]; d.equipment.inv.splice(i, 1); if (old) d.equipment.inv.push(old); d.equipment.slots[s] = it; }
      Save.save(); AudioSys.play('buy'); this.showEquipment();
      this.toast(`⚡ Equipped ${n} item${n > 1 ? 's' : ''} · Combat Power ▲ ${fmt(Prog.power(d.currentClass) - before)}`, '#60ff90');
    },
    item(id) { this.showItem(id); },
    equip(id) {
      const d = Save.data, inv = d.equipment.inv, i = inv.findIndex((x) => x.id === id); if (i < 0) return;
      const it = inv[i], old = d.equipment.slots[it.slot];
      inv.splice(i, 1); if (old) inv.push(old); d.equipment.slots[it.slot] = it;
      Save.save(); AudioSys.play('pickup'); this.closeModals(); this.showEquipment();
    },
    unequip(slot) {
      const d = Save.data, it = d.equipment.slots[slot]; if (!it) return;
      if (d.equipment.inv.length >= INVENTORY_MAX) return this.toast('Inventory full', '#ff6060');
      d.equipment.slots[slot] = null; d.equipment.inv.push(it); Save.save(); this.closeModals(); this.showEquipment();
    },
    upgradeItem(id) {
      const d = Save.data, it = this.findItem(id); if (!it || it.up >= MAX_ITEM_UP) return;
      const c = itemUpgradeCost(it);
      if (d.coins < c.coins || (d.mats.shard || 0) < c.shard) return AudioSys.play('deny');
      d.coins -= c.coins; d.mats.shard -= c.shard; it.up++; Save.save(); AudioSys.play('buy');
      this.closeModals(); this.showEquipment(); this.showItem(id);
    },
    salvage(id) {
      const d = Save.data, i = d.equipment.inv.findIndex((x) => x.id === id); if (i < 0) return;
      const it = d.equipment.inv[i]; if (it.locked) return this.toast('Unlock the item first', '#ff6060');
      const v = itemSalvage(it); d.equipment.inv.splice(i, 1); d.coins += v; Save.save();
      AudioSys.play('coin'); this.toast(`Salvaged for ${v} coins`); this.closeModals(); this.showEquipment();
    },
    salvageCommons(r) {
      // bulk salvage up to a rarity; locked, unique and set items are always kept
      const d = Save.data, max = ITEM_RARITY_ORDER.indexOf(r || 'common'); let v = 0, n = 0;
      d.equipment.inv = d.equipment.inv.filter((it) => { if (ITEM_RARITY_ORDER.indexOf(it.rarity) <= max && !it.unique && !it.set && !it.locked) { v += itemSalvage(it); n++; return false; } return true; });
      d.coins += v; Save.save(); AudioSys.play('coin'); this.toast(`Salvaged ${n} items for ${fmt(v)} coins`); this.showEquipment();
    },
    salvageForeign() {
      const d = Save.data, lines = heroLines(); let v = 0, n = 0;
      d.equipment.inv = d.equipment.inv.filter((it) => { if (!lines.includes(it.arch)) { v += itemSalvage(it); n++; return false; } return true; });
      d.coins += v; Save.save(); AudioSys.play('coin'); this.toast(`Salvaged ${n} items for ${fmt(v)} coins`); this.showEquipment();
    },
    lockItem(id) { const it = this.findItem(id); if (!it) return; it.locked = !it.locked; Save.save(); this.showItem(id); },
    // settings
    toggle(k) { const s = Save.data.settings; s[k] = !s[k]; Save.save(); this.applySettings(); this.showSettings(); },
    setOpt(arg) { const [k, v] = arg.split('|'); Save.data.settings[k] = isNaN(+v) ? v : +v; Save.save(); this.applySettings(); this.showSettings(); },
    exportSave() { const code = Save.export(); this.modal(`<h3>Export save</h3><p>Copy this code and keep it safe:</p><textarea readonly class="code">${code}</textarea><button data-act="noop" data-close>Close</button>`); const ta = document.querySelector('.code'); ta && ta.select(); },
    importSave() { this.modal(`<h3>Import save</h3><p>Paste a save code. Your current progress will be replaced.</p><textarea class="code" id="import-code"></textarea><div class="row"><button data-act="noop" data-close>Cancel</button><button class="gold" data-act="doImport">Import</button></div>`); },
    doImport() { const v = document.getElementById('import-code').value; if (Save.import(v)) { this.closeModals(); this.toast('Save imported'); this.applySettings(); this.showMenu(); } else this.toast('Invalid save code', '#ff6060'); },
    resetSave() { this.modal(`<h3>Reset ALL progress?</h3><p>This permanently deletes every hero and all their records. This cannot be undone.</p><div class="row"><button data-act="noop" data-close>Cancel</button><button class="danger" data-act="doReset" data-close>Delete everything</button></div>`); },
    doReset() { Save.reset(); this.applySettings(); this.showCreate(true); this.toast('All heroes and progress reset'); },
    // in-run
    choose(i) { this.pickChoice(+i); },
    ascPick(id) { const g = App.game; if (g) this.showAscension(g, id); },
    ascend(id) { const g = App.game; if (!g) return; this.hide(); g.paused = false; if (id === 'stay') g.declineAscension(); else g.ascend(id); Input.st.lmb = false; },
    equipFound(id) { const g = App.game; if (!g) return; if (g.equipFound(id)) AudioSys.play('buy'); this.showPause(g); },
    lvTree() { this.lvTreeOpen = !this.lvTreeOpen; this.renderLevelUp(); },
    reroll() { const g = App.game; if (!g || g.rerolls <= 0) return; g.rerolls--; this.lvChoices = g.rollChoices(this.lvKind); this.renderLevelUp(); },
    resume() { this.resumeGame(); },
    pauseSettings() { this.showPauseSettings(); },
    abandon() { this.modal(`<h3>Abandon run?</h3><p>You keep the rewards earned so far.</p><div class="row"><button data-act="noop" data-close>Cancel</button><button class="danger" data-act="doAbandon" data-close>Abandon</button></div>`); },
    doAbandon() { const g = App.game; this.hide(); if (g) { g.paused = false; g.player.dead = true; g.endRun(false); } },
    retry() { const o = this.lastRunOpts; this.hide(); App.startRun(o); },
    retryFloor(f) { const o = Object.assign({}, this.lastRunOpts, { startFloor: +f }); Save.data.towerStart = +f; Save.save(); this.hide(); App.startRun(o); },
    menu() { App.toMenu(); },
  },
  applySettings() { const s = Save.data.settings; AudioSys.setVolumes({ master: s.master, sfx: s.sfx, music: s.music }); App.onSettings && App.onSettings(); },
  // ===================================================================
  // PLAY SETUP (mode, arena, class)
  // ===================================================================
  towerStartHtml() {
    const d = Save.data, t = towerData(), cps = [1];
    for (let f = 11; f <= t.checkpoint; f += 10) cps.push(f);
    let show = cps.length > 5 ? [1].concat(cps.slice(-4)) : cps;
    // "Continue": retry the highest floor this hero has reached
    const last = Math.min(TOWER_FLOORS, t.best || 0);
    if (last > 1 && !show.includes(last)) show = show.concat(last);
    if (!show.includes(d.towerStart) && !(d.towerStart >= 1 && d.towerStart <= Math.max(t.best, t.checkpoint))) d.towerStart = 1;
    if (!show.includes(d.towerStart)) show = show.concat(d.towerStart).sort((a, b) => a - b);
    return `<section><h3>Starting Floor <small>best ${t.best}/${TOWER_FLOORS}</small></h3><div class="opts floors">${show.map((f) => {
      const r = regionOf(f), cont = f === last && f > 1;
      const note = cont ? 'continue · last floor reached' : f > 1 ? 'checkpoint' : 'from the gate';
      return `<button class="opt ${d.towerStart === f ? 'sel' : ''} ${cont ? 'cont' : ''}" data-act="startFloor" data-arg="${f}"><i class="swatch" style="background:${r.R.color}"></i><b>${cont ? '▶ ' : ''}Floor ${f}</b><small>${esc(r.R.name)} · ${note}</small></button>`;
    }).join('')}</div><p class="hint">Continue from the last floor you reached, or restart at a checkpoint (the floor above each beaten guardian). Your hero catches up in levels automatically, but only floors climbed in this run give XP.</p></section>`;
  },
  // in-run story card (prologue / epilogue)
  showStory(g, which) {
    if (this.cur === 'levelup' || this.cur === 'ascend' || g.over) { g.after(1, () => this.showStory(g, which)); return; }
    g.paused = true; this.cur = 'story';
    const lines = which === 'prologue' ? STORY.prologue : [STORY.king.defeat, STORY.epilogue];
    this.root.innerHTML = `<div class="overlay levelup story-card"><h2>${which === 'prologue' ? esc(STORY.title) : 'THE CROWN IS WHOLE'}</h2>
      <div class="story-lines">${lines.map((l, i) => `<p style="animation-delay:${i * 0.6}s">${esc(l)}</p>`).join('')}</div>
      <div class="row"><button class="big play" data-act="storyClose">${which === 'prologue' ? 'Begin the climb' : 'Continue'}</button></div></div>`;
    this.root.classList.add('on');
  },
  showStoryScreen() {
    const st = storyData(), t = towerData();
    const shards = SHARD_ORDER.map((id) => {
      const S = STORY.shards[id], B = BOSSES[id], got = st.shards[id];
      const fl = REGIONS.findIndex((R) => R.boss === id) * 10 + 10;
      return `<div class="story-shard ${got ? 'got' : 'locked'}" style="--sc:${S.color}"><b>${got ? '✦' : '◇'} ${esc(S.name)}</b><small>Held by ${esc(B.name)} · floor ${fl}</small><p>${got ? esc(S.lore) : 'Defeat its guardian to reclaim this shard and learn its story.'}</p></div>`;
    }).join('');
    this.screen('story', esc(STORY.title), `
      <section class="story-pro">${STORY.prologue.map((l) => `<p>${esc(l)}</p>`).join('')}</section>
      <section><h3>The Climb</h3><p>Highest floor: <b>${t.best}</b> / ${TOWER_FLOORS} · Checkpoint: floor <b>${t.checkpoint}</b></p>
        <div class="tower-lands">${allLands().map((R, i) => (i < 6 || t.best > i * 10) ? `<span style="color:${R.color}">Floors ${i * 10 + 1}–${i * 10 + 10}: ${esc(R.name)}</span>` : '').join('')}${t.best <= 60 ? '<span>…and 23 more lands above, each its own, up to the Hollow Throne on floor ' + TOWER_FLOORS + '.' : '<span>…then the Hollow Throne, floors ' + (TOWER_FLOORS - 9) + '–' + TOWER_FLOORS + '.'} From floor 60 every guardian is unique.</span></div></section>
      <section><h3>Shards of the Sun Crown (${shardCount()}/5)</h3>${shards}</section>
      <section><h3>The Hollow King</h3><div class="story-shard ${st.kingDefeated ? 'got' : 'locked'}" style="--sc:#ffd860"><b>${st.kingDefeated ? '♛ Defeated' : '♛ Waiting on floor ' + TOWER_FLOORS}</b><p>${esc(STORY.king.lore)}</p></div>
        ${st.kingDefeated ? `<p class="story-epi">${esc(STORY.epilogue)}</p>` : ''}</section>`);
  },
  showPlay() {
    const d = Save.data, best = d.stats.bestWave;
    if (!d.unlockedClasses.includes(d.currentClass)) d.currentClass = d.unlockedClasses[0];
    const C = CLASSES[d.currentClass];
    const classes = d.unlockedClasses.map((id) => {
      const K = CLASSES[id];
      return `<button class="cls ${id === d.currentClass ? 'sel' : ''}" data-act="pickClass" data-arg="${id}" style="--tc:${TIER_COLORS[K.tier]}"><img src="${this.heroImg(id)}"><b>${esc(K.name)}</b><small>T${K.tier} · Rank ${Prog.classRec(id).rank}</small></button>`;
    }).join('');
    const atkOpts = [C.attack]; if (C.parents.length) { const par = Prog.classRec(d.currentClass).from || C.parents[0]; if (CLASSES[par]) atkOpts.push(CLASSES[par].attack); }
    const pa = this.playAttack || 0;
    const stats = Prog.finalStats(d.currentClass, Prog.permanentMods(d.currentClass).mods);
    this.screen('play', 'Prepare for Battle', `
      ${this.towerStartHtml()}
      <section><h3>Hero</h3><div class="cls-row">${classes}</div>
        <div class="hero-preview"><img src="${this.heroImg(d.currentClass, true)}">
          <div><h4 style="color:${TIER_COLORS[C.tier]}">${esc(C.name)} <small>${TIER_NAMES[C.tier]}</small></h4><p>${esc(C.desc)}</p>
          ${atkOpts.length > 1 ? `<div class="seg">${atkOpts.map((a, i) => `<button class="${pa === i ? 'sel' : ''}" data-act="atkOpt" data-arg="${i}">${esc(a.name)}</button>`).join('')}</div>` : `<p><b>Attack:</b> ${esc(C.attack.name)}</p>`}
          <div class="mini-stats"><span>❤ ${Math.round(stats.maxHp)}</span><span>⚔ ${stats.atk.toFixed(0)}</span><span>✦ ${Math.round(stats.crit * 100)}%</span><span>🛡 ${Math.round(stats.armor)}</span></div>
          <p class="abil"><b>E</b> ${esc(ABILITIES[C.active].name)} · <b>Q</b> ${esc(ABILITIES[C.ult].name)}</p>
          ${C.children.length && ASCEND_LEVELS[C.tier] ? `<p class="asc-note">✦ Ascension at run level ${ASCEND_LEVELS[C.tier]}: ${C.children.filter((c) => CLASSES[c].arch === C.arch).map((c) => `<span style="color:${TIER_COLORS[CLASSES[c].tier]}">${esc(CLASSES[c].name)}${d.unlockedClasses.includes(c) ? '' : ' 🔒'}</span>`).join(' / ')}</p>` : ''}</div>
        </div></section>
      <button class="big play sticky" data-act="start">▶ ENTER THE HOLLOW TOWER</button>`);
  },
  // ===================================================================
  // CHARACTER
  // ===================================================================
  showCharacter() {
    const d = Save.data, id = d.currentClass, C = CLASSES[id], rec = Prog.classRec(id);
    const s = Prog.finalStats(id, Prog.permanentMods(id).mods), need = Prog.xpForLevel(d.level);
    const rows = [
      ['Max HP', Math.round(s.maxHp)], ['Attack', s.atk.toFixed(1)], ['Damage bonus', '+' + Math.round((s.dmgMult - 1) * 100) + '%'], ['Attack speed', '×' + s.atkSpd.toFixed(2)],
      ['Crit chance', Math.round(s.crit * 100) + '%'], ['Crit damage', Math.round(s.critDmg * 100) + '%'], ['Armor', Math.round(s.armor)], ['Damage reduction', Math.round(s.dr * 100) + '%'],
      ['Dodge', Math.round(s.dodge * 100) + '%'], ['Life steal', Math.round(s.lifesteal * 100) + '%'], ['Move speed', Math.round(s.speed)], ['Shield', Math.round(s.maxShield)],
      ['XP multiplier', '×' + s.xpMult.toFixed(2)], ['Pickup range', Math.round(s.pickup)], ['Cooldown reduction', Math.round(s.abilityCdr * 100) + '%'], ['Elemental resist', Math.round(s.resist * 100) + '%'],
      ['HP regen', s.regen.toFixed(1) + '/s'], ['Coin bonus', '+' + Math.round((s.goldMult - 1) * 100) + '%'],
    ];
    const rankNeed = rec.rank < MAX_RANK ? CLASS_RANK_XP[rec.rank + 1] : 0;
    this.screen('character', 'Character', `
      <div class="char-top"><img src="${this.heroImg(id, true)}"><div>
        <h3>Survivor · Level ${d.level}</h3><div class="xpbar"><i style="width:${d.level >= MAX_LEVEL ? 100 : d.xp / need * 100}%"></i><span>${d.level >= MAX_LEVEL ? 'MAX' : fmt(d.xp) + ' / ' + fmt(need) + ' XP'}</span></div>
        <h4 style="color:${TIER_COLORS[C.tier]}">${esc(C.name)} — Rank ${rec.rank}/${MAX_RANK} <small>${rankTitle(rec.rank)} · +${+((rec.rank - 1) * RANK_BONUS * 100).toFixed(1)}% HP &amp; ATK</small></h4><div class="xpbar rank"><i style="width:${rankNeed ? rec.rxp / rankNeed * 100 : 100}%"></i><span>${rankNeed ? fmt(rec.rxp) + ' / ' + fmt(rankNeed) + ' class XP' : 'MAX RANK'}</span></div>
        <p class="pass"><b>${esc(C.passive.name)}:</b> ${esc(C.passive.desc)}</p>${(() => { const SP = specialtyOf(id); return SP ? `<p class="pass"><b>Specialty · ${esc(SP.name)}:</b> ${esc(SP.desc)}</p>` : ''; })()}
      </div></div>
      <section><h3>Attributes <small>(permanent, before run upgrades)</small></h3><div class="stat-grid">${rows.map((r) => `<div><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}</div></section>
      <section><h3>Records</h3><div class="stat-grid">
        <div><span>Best wave / floor</span><b>${d.stats.bestWave}</b></div><div><span>Total kills</span><b>${fmt(d.stats.totalKills)}</b></div><div><span>Bosses slain</span><b>${d.stats.totalBosses}</b></div>
        <div><span>Runs</span><b>${d.stats.runs}</b></div><div><span>Best score</span><b>${fmt(d.stats.bestScore)}</b></div><div><span>Play time</span><b>${fmtTime(d.stats.playTime)}</b></div>
        <div><span>Coins earned</span><b>${fmt(d.stats.totalCoins)}</b></div><div><span>Classes unlocked</span><b>${d.unlockedClasses.length}/${Object.keys(CLASSES).length}</b></div><div><span>${esc(C.name)} best wave</span><b>${rec.bestWave}</b></div>
      </div></section>
      <section><h3>Materials</h3><div class="stat-grid">${Object.keys(MAT_NAMES).map((m) => `<div>${this.icon(MAT_ICONS[m], null, 'ico sm')}<span>${MAT_NAMES[m]}</span><b>${fmt(d.mats[m] || 0)}</b></div>`).join('')}</div>
      <p class="hint">Two materials: <b>Soul Shards</b> drop from elites and champions and are spent on gear. <b>Guardian Cores</b> drop from tower guardians (more from evolved guardians and the dragon) and are spent on class evolution.</p></section>
      <button class="wide" data-act="help">How to play</button>`);
  },
  // ===================================================================
  // CLASS DEVELOPMENT (hierarchy + inspection + evolution)
  // ===================================================================
  showClasses() {
    const d = Save.data;
    const own = BASE_CLASSES.filter((b) => d.unlockedClasses.includes(b));
    let base = this.classTab || (Prog.lineage(d.currentClass)[0] || own[0]);
    if (!own.includes(base)) base = own[0];
    this.classTab = base;
    // all descendants of this base class
    const set = new Set([base]), q = [base];
    while (q.length) { const c = q.shift(); for (const ch of CLASSES[c].children) if (!set.has(ch)) { set.add(ch); q.push(ch); } }
    const tiers = [[], [], [], [], [], []];
    for (const id of set) tiers[CLASSES[id].tier].push(id);
    // order tier rows by parent position for tidier lines
    for (let t = 2; t <= 5; t++) { const prev = tiers[t - 1]; tiers[t].sort((a, b) => avgIdx(a) - avgIdx(b)); function avgIdx(id) { const ps = CLASSES[id].parents.map((p) => prev.indexOf(p)).filter((i) => i >= 0); return ps.length ? ps.reduce((x, y) => x + y, 0) / ps.length : 99; } }
    const tabs = own.length < 2 ? '' : own.map((b) => `<button class="${b === base ? 'sel' : ''}" data-act="lineage" data-arg="${b}">${esc(CLASSES[b].name)}</button>`).join('');
    const rows = tiers.slice(1).map((ids, ti) => ids.length ? `<div class="tier-row"><div class="tier-label" style="color:${TIER_COLORS[ti + 1]}">T${ti + 1}<small>${TIER_NAMES[ti + 1]}</small></div><div class="tier-nodes">${ids.map((id) => {
      const K = CLASSES[id], un = d.unlockedClasses.includes(id), cur = d.currentClass === id;
      const can = !un && K.parents.some((p) => Prog.canEvolve(id, p));
      const reach = !un && K.parents.some((p) => d.unlockedClasses.includes(p));
      return `<button class="cnode ${un ? 'un' : 'locked'} ${cur ? 'cur' : ''} ${can ? 'can' : ''} ${reach ? 'reach' : ''}" data-cid="${id}" data-act="classInfo" data-arg="${id}" style="--tc:${TIER_COLORS[K.tier]}"><img src="${this.heroImg(id)}"><b>${esc(K.name)}</b>${can ? '<i class="badge">EVOLVE!</i>' : un ? (cur ? '<i class="badge cur">ACTIVE</i>' : '') : '<i class="lock">🔒</i>'}</button>`;
    }).join('')}</div></div>` : '').join('');
    this.screen('classes', 'Class Development', `<button class="wide" data-act="kit">📖 Path Guide · upgrades, skills &amp; gear of your class line</button><div class="seg tabs">${tabs}</div>
      <p class="hint">Two ways to unlock the next class: <b>Ascend in a run</b> (free — pick a branch at the Ascension screen, then survive the trial) or <b>Evolve here</b> instantly by meeting the requirements and paying the cost. Tap a class to see both.</p>
      <div class="class-tree"><svg class="links"></svg>${rows}</div>`);
    requestAnimationFrame(() => this.drawClassLinks(set));
  },
  drawClassLinks(set) {
    const tree = this.root.querySelector('.class-tree'), svg = tree && tree.querySelector('svg'); if (!svg) return;
    const tr = tree.getBoundingClientRect(); svg.setAttribute('width', tree.scrollWidth); svg.setAttribute('height', tree.scrollHeight);
    const pos = {}; tree.querySelectorAll('.cnode').forEach((n) => { const r = n.getBoundingClientRect(); pos[n.dataset.cid] = { x: r.left - tr.left + r.width / 2 + tree.scrollLeft, top: r.top - tr.top + tree.scrollTop, bot: r.bottom - tr.top + tree.scrollTop }; });
    let h = '';
    const d = Save.data;
    for (const id of set) for (const p of CLASSES[id].parents) {
      if (!pos[id] || !pos[p]) continue;
      const a = pos[p], b = pos[id], un = d.unlockedClasses.includes(id) && d.unlockedClasses.includes(p), my = (a.bot + b.top) / 2;
      h += `<path d="M${a.x},${a.bot} C${a.x},${my} ${b.x},${my} ${b.x},${b.top}" class="${un ? 'on' : d.unlockedClasses.includes(p) ? 'reach' : ''}"/>`;
    }
    svg.innerHTML = h;
  },
  classDetailHtml(id) {
    const K = CLASSES[id], Ab = ABILITIES[K.active], Ul = ABILITIES[K.ult];
    const statLine = Object.entries(K.stats).map(([k, v]) => statText(k, v)).join(' · ');
    return `<div class="cdetail"><img src="${this.heroImg(id, true)}"><div>
      <h3 style="color:${TIER_COLORS[K.tier]}">${esc(K.name)}</h3><p class="tier">Tier ${K.tier} · ${TIER_NAMES[K.tier]}${K.parents.length ? ' · evolves from ' + K.parents.map((p) => esc(CLASSES[p].name)).join(' / ') : ''}</p>
      <p>${esc(K.desc)}</p><p class="stats">${statLine}${K.tier > 1 ? ` · ×${TIER_MULT[K.tier]} base HP & Attack` : ''}</p></div></div>
      <div class="abil-list">
        <div>${this.icon('cw:' + id, TIER_COLORS[K.tier])}<div><b>Attack — ${esc(K.attack.name)}</b><small>${K.attack.kind === 'melee' ? 'Melee arc' : 'Projectile'} · mastery: ${esc(K.attack.mastery)}</small></div></div>
        <div>${this.icon('trophy', '#ffd84a')}<div><b>Passive — ${esc(K.passive.name)}</b><small>${esc(K.passive.desc)}</small></div></div>${isRanged(id) ? `<div>${this.icon('shield', '#80d0ff')}<div><b>${esc(RANGED_TRAIT.name)}</b><small>${esc(RANGED_TRAIT.desc)}</small></div></div>` : ''}${(() => { const SP = specialtyOf(id); return SP ? `<div>${this.icon('crown', '#ffd84a')}<div><b>Specialty — ${esc(SP.name)}</b><small>${esc(SP.desc)}</small></div></div>` : ''; })()}
        <div>${this.icon('ability', Ab.color)}<div><b>[E] ${esc(Ab.name)}</b> <i>${Ab.cd}s</i><small>${esc(Ab.desc)}</small></div></div>
        <div>${this.icon('ult', Ul.color)}<div><b>[Q] ${esc(Ul.name)}</b> <i>Ultimate</i><small>${esc(Ul.desc)}</small></div></div>
        ${(ARTS_BY_CLASS[id] || []).map((c) => `<div>${this.icon(c.icon, CLASS_ART_COLOR(c))}<div><b>Class Art — ${esc(c.name)}</b> <i>level-up card</i><small>${esc(artText(c, 1))}</small></div></div>`).join('')}
      </div>`;
  },
  showClassInfo(id) {
    const d = Save.data, K = CLASSES[id], un = d.unlockedClasses.includes(id);
    let reqHtml = '';
    if (!un && K.parents.length) {
      const P = K.parents.filter((p) => d.unlockedClasses.includes(p)), best = (d.ascBest && d.ascBest[id]) || 0, need = 3 + K.tier;
      const lv = ASCEND_LEVELS[K.tier - 1];
      reqHtml = `<div class="evo-path asc-path"><h4>Ascend in a run <small>free</small></h4>
        <p>Start a run as ${K.parents.map((p) => esc(CLASSES[p].name)).join(' or ')}. Once you reach run level ${lv} in a run, the Ascension screen appears — choose <b>${esc(K.name)}</b>, then clear ${need} more floors to unlock it forever.${best ? ` <b>Best attempt: ${best}/${need} floors.</b>` : ''}</p>
        ${P.length ? P.map((p) => `<button class="big gold" data-act="ascendFrom" data-arg="${p}">▶ Play as ${esc(CLASSES[p].name)}</button>`).join('') : `<p class="hint">Unlock ${K.parents.map((p) => esc(CLASSES[p].name)).join(' or ')} first.</p>`}</div>
        <h4 class="or">— or evolve instantly —</h4>` + K.parents.map((p) => {
        const has = d.unlockedClasses.includes(p), reqs = Prog.evoRequirements(id, p), can = Prog.canEvolve(id, p);
        return `<div class="evo-path"><h4>Instant evolution from ${esc(CLASSES[p].name)} ${has ? '' : '<small>(locked)</small>'}</h4><ul class="reqs">${reqs.map((r) => `<li class="${r.ok ? 'ok' : ''}"><span>${r.ok ? '✔' : '✖'} ${esc(r.label)}</span><b>${fmt(Math.min(r.cur, r.need))}/${fmt(r.need)}</b></li>`).join('')}</ul>
          ${has ? `<button class="big ${can ? 'gold' : 'disabled'}" data-act="evolve" data-arg="${id}|${p}">${can ? '✦ EVOLVE ✦' : 'Requirements not met'}</button>` : ''}</div>`;
      }).join('');
    }
    const children = K.children.length ? `<p class="next">Evolves into: ${K.children.map((c) => `<a data-act="classInfo" data-arg="${c}" style="color:${TIER_COLORS[CLASSES[c].tier]}">${esc(CLASSES[c].name)}</a>`).join(', ')}</p>` : '<p class="next">Final evolution.</p>';
    this.closeModals();
    this.modal(`${this.classDetailHtml(id)}${children}
      ${un ? (d.currentClass === id ? '<p class="ok-note">Currently active class</p>' : `<button class="big gold" data-act="selectClass" data-arg="${id}">Select ${esc(K.name)}</button>`) : reqHtml}
      <button data-act="noop" data-close>Close</button>`, 'wide');
  },
  confirmEvolve(child, parent) {
    const K = CLASSES[child], R = EVO_REQ[K.tier];
    this.closeModals();
    this.modal(`<h3>Evolve into ${esc(K.name)}?</h3><p>This consumes ${fmt(R.coins)} coins${Object.entries(R.mats).map(([m, n]) => `, ${n} ${MAT_NAMES[m]}`).join('')}. Your ${esc(CLASSES[parent].name)} stays unlocked, and your talent tree carries over unchanged.</p>
      <div class="row"><button data-act="noop" data-close>Not yet</button><button class="gold" data-act="doEvolve" data-arg="${child}|${parent}">Evolve!</button></div>`);
  },
  evolutionCinematic(from, to) {
    const K = CLASSES[to];
    this.hide();
    AudioSys.play('evolve'); AudioSys.setMusic('boss');
    const ov = document.createElement('div'); ov.className = 'evo-cine';
    ov.innerHTML = `<canvas width="720" height="720"></canvas><div class="evo-text"><small>EVOLUTION</small><h1 style="color:${TIER_COLORS[K.tier]}">${esc(K.name)}</h1><p>${TIER_NAMES[K.tier]} Class unlocked</p><button class="big gold" style="opacity:0">Continue</button></div>`;
    document.body.appendChild(ov);
    const cv = ov.querySelector('canvas'), c = cv.getContext('2d'), sA = heroSheet(from), sB = heroSheet(to), col = TIER_COLORS[K.tier];
    const parts = []; let t = 0, last = performance.now(), done = false;
    const btn = ov.querySelector('button');
    const step = (now) => {
      if (done) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 720, 720);
      const cx = 360, cy = 470;
      // rays
      c.save(); c.translate(cx, cy - 90); c.globalCompositeOperation = 'lighter';
      const rayA = clamp((t - 0.8) / 1.2, 0, 1) * (t > 3.2 ? Math.max(0.35, 1 - (t - 3.2)) : 1);
      for (let i = 0; i < 16; i++) { c.rotate(TAU / 16 + Math.sin(t) * 0.01); c.fillStyle = rgba(col, 0.12 * rayA); c.beginPath(); c.moveTo(0, 0); c.lineTo(-30, -420); c.lineTo(30, -420); c.fill(); }
      c.restore();
      const glow = c.createRadialGradient(cx, cy - 90, 10, cx, cy - 90, 260); glow.addColorStop(0, rgba(col, 0.55 * clamp(t / 1.5, 0, 1))); glow.addColorStop(1, rgba(col, 0)); c.fillStyle = glow; c.fillRect(0, 0, 720, 720);
      if (t < 2.4) { // old form glowing and rising
        const k = clamp(t / 2.4, 0, 1); sA.draw(c, 'idle', t, cx, cy - k * 20, 4, false, 1);
        c.globalCompositeOperation = 'source-atop'; c.globalCompositeOperation = 'source-over';
        if (Math.random() < 0.8) parts.push({ x: cx + rand(-120, 120), y: cy + rand(-10, 30), vx: 0, vy: rand(-220, -80), l: 1.2, c: col });
        c.fillStyle = `rgba(255,255,255,${k * k})`; c.globalCompositeOperation = 'lighter'; c.beginPath(); c.ellipse(cx, cy - 100, 90 * k, 140 * k, 0, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over';
      } else {
        if (t - dt < 2.4) { for (let i = 0; i < 120; i++) { const a = rand(0, TAU), s = rand(100, 600); parts.push({ x: cx, y: cy - 100, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: rand(0.6, 1.6), c: Math.random() < 0.5 ? col : '#ffffff' }); } AudioSys.play('ultimate'); }
        const k = clamp((t - 2.4) / 0.5, 0, 1);
        sB.draw(c, t > 3 ? 'attack' : 'idle', t > 3 && t < 3.6 ? (t - 3) * 1.6 : t, cx, cy, 4 * (0.8 + 0.2 * easeOut(k)), false, 1);
        const wf = Math.max(0, 1 - (t - 2.4) * 2); if (wf > 0) { c.fillStyle = `rgba(255,255,255,${wf})`; c.fillRect(0, 0, 720, 720); }
        if (t > 3.2) btn.style.opacity = 1;
      }
      c.globalCompositeOperation = 'lighter';
      for (const p of parts) { p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy *= 0.97; c.fillStyle = rgba(p.c, clamp(p.l, 0, 1)); c.beginPath(); c.arc(p.x, p.y, 4, 0, TAU); c.fill(); }
      c.globalCompositeOperation = 'source-over';
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].l <= 0) parts.splice(i, 1);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    ov.querySelector('.evo-text').classList.add('show');
    btn.addEventListener('click', () => { done = true; ov.remove(); AudioSys.setMusic('menu'); this.classTab = null; this.showClasses(); this.toast(`${K.name} is now your active class!`, col); });
  },
  // ===================================================================
  // SKILL TREE
  // ===================================================================
  showSkills() {
    const d = Save.data;
    this.treeClass = d.currentClass;
    const id = this.treeClass, T = getSkillTree(id), K = CLASSES[id], tierNow = heroTierReached();
    const cols = T.branches.map((B, bi) => {
      const nodes = T.nodes.filter((n) => n.bi === bi).sort((a, b) => b.row - a.row); // top row first: the tree grows upward
      return `<div class="branch" style="--bc:${B.color}"><h4>${B.name}<small>${esc(B.desc)}</small></h4>${nodes.map((n) => {
        const lvl = Prog.skillLevel(id, n.id), can = Prog.canLearn(id, n.id);
        const rowLocked = tierNow < n.tierReq, locked = rowLocked || d.level < n.reqLevel || (n.req && Prog.skillLevel(id, n.req.node) < n.req.lvl);
        return `<button class="snode ${n.capstone ? 'cap' : ''} ${lvl >= n.max ? 'max' : lvl > 0 ? 'has' : ''} ${can.ok ? 'can' : ''} ${locked ? 'locked' : ''}" data-nid="${n.id}" data-act="node" data-arg="${n.id}">${rowLocked ? '<i class="rowlock">🔒' + n.tierReq + '</i>' : ''}${this.icon(n.icon, B.color)}<b>${esc(n.name)}</b><span class="lv">${lvl}/${n.max}</span></button>`;
      }).join('')}</div>`;
    }).join('');
    const cost = Prog.respecCost(id);
    const rows = [1, 2, 3, 4, 5].map((t) => `<span class="${tierNow >= t ? 'on' : ''}">${t <= tierNow ? '✔' : '🔒'} Row ${t}: ${TIER_NAMES[t]}</span>`).join('');
    this.screen('skills', 'Talent Tree', `
      <p class="hint">One tree for <b>${esc(d.hero ? d.hero.name : 'your hero')}</b>, kept through every class change. Columns are your paths <b>${T.branches.slice(0, 3).map((b) => `<span style="color:${b.color}">${b.name}</span>`).join(' · ')}</b> plus Active and Ultimate. Build upward: each class tier you reach opens a new row. ♛ grows the passive of the class you play (${esc(K.passive.name)}). Points: <b>${d.sp}</b></p>
      ${this.loadoutPanel(id)}
      <div class="loadout combo-arts"><h4>Combo Arts<small>chain 5 for OVERDRIVE: 6s of +25% damage and +30% attack speed</small></h4><div class="lo-cards">${Object.values(COMBO_ARTS).map((A) => `<div class="lo-card" style="--lc:${A.color}"><b>${esc(A.name)}</b><small><i class="seq">${esc(A.seq)}</i><br>${esc(A.desc)}</small></div>`).join('')}</div></div>
      <div class="rowkey">${rows}</div>
      <div class="skill-tree"><svg class="links"></svg>${cols}</div>
      <button class="wide ${cost > 0 ? '' : 'disabled'}" data-act="respec">Reset talents (${fmt(cost)} coins)</button>`);
    requestAnimationFrame(() => this.drawSkillLinks(T));
  },
  // Skill Loadout (build 24): pick your skill (E) and ultimate (Q) from the class's own and the line's alternatives
  loadoutPanel(id) {
    const row = (kind, label) => {
      const cur = Loadout.ability(id, kind);
      const cards = Loadout.options(id, kind).map((o) => {
        const A = ABILITIES[o.id], on = o.id === cur;
        return `<button class="lo-card ${on ? 'on' : ''} ${o.unlocked ? '' : 'locked'}" style="--lc:${A.color}" data-act="pickAbility" data-arg="${kind}|${o.own ? '' : o.id}" title="${esc(A.desc)}">
          <b>${esc(A.name)}</b><small>${o.unlocked ? esc(A.desc) : `🔒 Hero level ${o.lvl}`}</small>${on ? '<i>Equipped</i>' : o.own ? '<i class="own">Class</i>' : ''}</button>`;
      }).join('');
      return `<div class="lo-row"><h5>${label}</h5><div class="lo-cards">${cards}</div></div>`;
    };
    const nx = Loadout.next(CLASSES[id].arch);
    return `<div class="loadout"><h4>Skill Loadout<small>${nx ? `Next unlock: <b>${esc(ABILITIES[nx.id].name)}</b> at hero level ${nx.lvl}` : 'Every alternative unlocked'}</small></h4>${row('active', 'Skill (E)')}${row('ult', 'Ultimate (Q)')}</div>`;
  },
  drawSkillLinks(T) {
    const tree = this.root.querySelector('.skill-tree'), svg = tree && tree.querySelector('svg'); if (!svg) return;
    const tr = tree.getBoundingClientRect(); svg.setAttribute('width', tree.scrollWidth); svg.setAttribute('height', tree.scrollHeight);
    const pos = {}; tree.querySelectorAll('.snode').forEach((n) => { const r = n.getBoundingClientRect(); pos[n.dataset.nid] = { x: r.left - tr.left + r.width / 2 + tree.scrollLeft, top: r.top - tr.top + tree.scrollTop, bot: r.bottom - tr.top + tree.scrollTop }; });
    let h = '';
    for (const n of T.nodes) if (n.req && pos[n.id] && pos[n.req.node]) {
      const a = pos[n.req.node], b = pos[n.id], on = Prog.skillLevel(this.treeClass, n.req.node) >= n.req.lvl;
      h += `<line x1="${a.x}" y1="${a.bot}" x2="${b.x}" y2="${b.top}" class="${on ? 'on' : ''}"/>`;
    }
    svg.innerHTML = h;
  },
  showNode(nid) {
    const id = this.treeClass, T = getSkillTree(id), n = T.byId[nid], lvl = Prog.skillLevel(id, nid), can = Prog.canLearn(id, nid), B = T.branches[n.bi];
    const fmtV = (v) => (FLAT_STATS.has(n.stat) || n.stat === 'spirits' ? '+' + (+v.toFixed(2)) : '+' + (+(v * 100).toFixed(1)) + '%');
    this.closeModals();
    this.modal(`<div class="ndetail">${this.icon(n.icon, B.color, 'ico lg')}<div><h3>${esc(n.name)}</h3><p class="tier" style="color:${B.color}">${B.name} · Row ${n.tierReq}${n.capstone ? ` · ♛ ${esc(CLASSES[id].name)}` : ''}</p></div></div>
      <p>${esc(n.desc)}</p>
      <ul class="reqs">
        <li><span>Level</span><b>${lvl} / ${n.max}</b></li>
        <li><span>Per level</span><b>${n.stat ? fmtV(n.val) + ' ' + esc(STAT_LABEL[n.stat] || n.stat) : esc(n.desc)}</b></li>
        <li><span>Current bonus</span><b>${lvl ? fmtV(n.val * lvl) : '—'}</b></li>
        <li><span>Cost</span><b>${n.cost} skill point${n.cost > 1 ? 's' : ''}</b></li>
        <li class="${heroTierReached() >= n.tierReq ? 'ok' : ''}"><span>Row opens at class tier ${n.tierReq} (${TIER_NAMES[n.tierReq]})</span><b>${heroTierReached() >= n.tierReq ? '✔' : '✖'}</b></li>
        <li class="${Save.data.level >= n.reqLevel ? 'ok' : ''}"><span>Unlock: character level ${n.reqLevel}</span><b>${Save.data.level >= n.reqLevel ? '✔' : '✖'}</b></li>
        ${n.req ? `<li class="${Prog.skillLevel(id, n.req.node) >= n.req.lvl ? 'ok' : ''}"><span>Prerequisite: ${esc(T.byId[n.req.node].name)} Lv${n.req.lvl}</span><b>${Prog.skillLevel(id, n.req.node) >= n.req.lvl ? '✔' : '✖'}</b></li>` : ''}
      </ul>
      <button class="big ${can.ok ? 'gold' : 'disabled'}" data-act="learn" data-arg="${nid}">${can.ok ? (lvl ? 'Upgrade' : 'Learn') + ` (${n.cost} SP)` : esc(can.why)}</button>
      <button data-act="noop" data-close>Close</button>`);
  },
  // ===================================================================
  // ARMORY
  // ===================================================================
  showArmory() {
    const d = Save.data;
    const card = (id) => {
      const W = WEAPONS[id], un = d.unlockedWeapons.includes(id), ml = Prog.masteryLevel(id), xp = d.mastery[id] || 0;
      const next = ml < MAX_MASTERY ? MASTERY_XP[ml + 1] : 0, prev = MASTERY_XP[ml] || 0;
      const ref = armoryStartRarity(ml), nextR = [3, 6, 9].find((x) => x > ml);
      const evo = WEAPONS[W.evo.into];
      return `<div class="wcard ${un ? '' : 'locked'}" style="--rc:${RARITY[ref].color}">
        <div class="wtop">${this.icon('w:' + id, RARITY[ref].color, 'ico lg')}<div><h4>${esc(W.name)}</h4><small>${esc(W.desc)}</small></div></div>
        ${un ? `<div class="xpbar"><i style="width:${next ? (xp - prev) / (next - prev) * 100 : 100}%"></i><span>Armory Lv ${ml}/${MAX_MASTERY}${next ? ` · ${fmt(xp)}/${fmt(next)} kill XP` : ''}</span></div>
          <p class="wfx">+5% damage per level${ml >= 6 ? ' · -15% cooldown' : ' · Lv6: -15% cooldown'}</p>
          <p class="wfx">Joins runs as <b style="color:${RARITY[ref].color}">${RARITY[ref].name}</b>${nextR ? ` · ${RARITY[armoryStartRarity(nextR)].name} at Lv ${nextR}` : ''}</p>
          <p class="wfx evo">Evolution in a run → <b>${esc(evo.name)}</b>: weapon Lv ${MAX_WEAPON_LEVEL} + the "${esc((cardForKey(W.arch, W.evo.need) || { name: W.evo.need }).name)}" upgrade</p>`
        : `<button class="${d.coins >= W.unlock ? 'gold' : 'disabled'}" data-act="unlockWeapon" data-arg="${id}">Unlock — ${fmt(W.unlock)} coins</button>`}
      </div>`;
    };
    const myArch = CLASSES[d.currentClass].arch;
    const order = [myArch].concat(heroLines().filter((a) => a !== myArch)); // only this hero's class lines
    const guns = order.map((a) => `<section><h3>${ARCH_NAMES[a]} weapons${a === myArch ? ' <small>(your class)</small>' : ''}</h3><div class="wgrid">${weaponsForArch(a).map(card).join('')}</div></section>`).join('');
    // class weapon masteries
    const keys = Array.from(new Set(d.unlockedClasses.map((c) => CLASSES[c].attack.mastery)));
    const cm = keys.map((k) => { const ml = Prog.masteryLevel(k); return `<div><span>${esc(k)}</span><b>Lv ${ml}</b></div>`; }).join('');
    this.screen('armory', 'Armory', `<p class="hint">Each class line has its own weapons. Unlocked weapons of <b>your class's line</b> can appear as level-up choices and auto-fire alongside your class attack (up to ${MAX_RUN_WEAPONS} per run). Kills raise each weapon's <b>Armory level</b>: more damage and a better starting rarity.</p>
      ${guns}
      <section><h3>Class Weapon Mastery</h3><div class="stat-grid">${cm}</div><p class="hint">Class attacks gain +5% damage per mastery level.</p></section>`);
  },
  // ===================================================================
  // EQUIPMENT
  // ===================================================================
  findItem(id) { const d = Save.data; return d.equipment.inv.find((x) => x.id === id) || Object.values(d.equipment.slots).find((x) => x && x.id === id); },
  // ---- gear advice (build 21): every item is judged by how much it changes this hero's Combat Power
  // (stats, upgrades, unique and set bonuses all count), not by rarity alone
  gearCP(over) {
    const d = Save.data, sl = d.equipment.slots;
    d.equipment.slots = Object.assign({}, sl, over || {});
    try { return Prog.power(d.currentClass); } finally { d.equipment.slots = sl; }
  },
  itemDelta(it) {
    const d = Save.data, cur = d.equipment.slots[it.slot];
    if (cur && cur.id === it.id) return 0;
    if (!itemFits(it, CLASSES[d.currentClass].arch)) return null;
    return this.gearCP({ [it.slot]: it }) - this.gearCP();
  },
  // best item for every slot: greedy passes over the slots, so set bonuses can pull pieces together
  bestPlan() {
    const d = Save.data, arch = CLASSES[d.currentClass].arch, plan = {};
    const pool = d.equipment.inv.filter((it) => itemFits(it, arch));
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (const s of SLOTS) {
        const cand = pool.filter((it) => it.slot === s); if (!cand.length) continue;
        const keep = s in plan ? plan[s] : d.equipment.slots[s];
        // ties (stats Combat Power doesn't measure, like speed) go to the better item; anything beats an empty slot
        const ip = (x) => (x && itemFits(x, arch) ? Game.prototype.itemPower(x) : -1);
        let best = keep, bestCP = this.gearCP(Object.assign({}, plan, { [s]: keep }));
        for (const it of cand) { const cp = this.gearCP(Object.assign({}, plan, { [s]: it })); if (cp > bestCP || (cp === bestCP && ip(it) > ip(best))) { best = it; bestCP = cp; } }
        if (best !== keep) { plan[s] = best; moved = true; }
      }
      if (!moved) break;
    }
    for (const s in plan) if (plan[s] === d.equipment.slots[s]) delete plan[s];
    return { plan, gain: this.gearCP(plan) - this.gearCP() };
  },
  deltaBadge(v) {
    if (v === null) return '<i class="cpd no">can\'t use</i>';
    if (v > 0) return `<i class="cpd up">▲ ${fmt(v)}</i>`;
    if (v < 0) return `<i class="cpd down">▼ ${fmt(-v)}</i>`;
    return '<i class="cpd eq">＝</i>';
  },
  itemCard(it, equipped, extra) {
    const C = CLASSES[Save.data.currentClass], incompat = !itemFits(it, C.arch), P = it.arch && it.path && CLASS_PATHS[it.arch][it.path];
    const x = extra || {};
    return `<button class="item ${incompat ? 'incompat' : ''} ${x.best ? 'best' : ''}" data-act="item" data-arg="${it.id}" style="--rc:${RARITY[it.rarity].color}">${this.icon('slot:' + it.slot, RARITY[it.rarity].color)}<span><b>${it.locked ? '🔒 ' : ''}${esc(it.name)}${it.up ? ' +' + it.up : ''}</b><small>${RARITY[it.rarity].name} ${SLOT_NAMES[it.slot]}${P ? ` · <i style="color:${P.color}">${esc(P.name)}</i>` : ''}${incompat ? ' · ' + CLASSES[it.arch].name + ' only' : ''}${equipped ? ' · equipped' : ''}</small></span>${x.best ? '<em class="best-tag">BEST</em>' : ''}${x.fills ? '<i class="cpd up">▲ new</i>' : 'delta' in x ? this.deltaBadge(x.delta) : ''}${x.slotUp ? '<em class="slot-up">▲</em>' : ''}</button>`;
  },
  showEquipment() {
    const d = Save.data, f = this.eqFilter || 'all', sort = this.eqSort || 'best', arch = CLASSES[d.currentClass].arch;
    const lines = heroLines(), foreign = d.equipment.inv.filter((it) => !lines.includes(it.arch));
    const { plan, gain } = this.bestPlan();
    const deltas = new Map(); for (const it of d.equipment.inv) if (lines.includes(it.arch)) deltas.set(it.id, this.itemDelta(it));
    const slots = SLOTS.map((s) => {
      const it = d.equipment.slots[s], up = !!plan[s];
      return `<div class="eslot">${it ? this.itemCard(it, true, { slotUp: up }) : `<button class="item empty ${up ? 'has-up' : ''}" data-act="eqFilter" data-arg="${s}">${this.icon('slot:' + s, '#555')}<span><b>${SLOT_NAMES[s]}</b><small>${up ? 'Empty · you have one to wear' : 'Empty'}</small></span>${up ? '<em class="slot-up">▲</em>' : ''}</button>`}</div>`;
    }).join('');
    const order = d.equipment.inv.map((it) => it.id);
    const inv = d.equipment.inv.filter((it) => lines.includes(it.arch) && (f === 'all' || it.slot === f)).sort((a, b) =>
      sort === 'best' ? ((deltas.get(b.id) ?? -1e9) - (deltas.get(a.id) ?? -1e9)) || ITEM_RARITY_ORDER.indexOf(b.rarity) - ITEM_RARITY_ORDER.indexOf(a.rarity)
        : sort === 'new' ? order.indexOf(b.id) - order.indexOf(a.id)
          : ITEM_RARITY_ORDER.indexOf(b.rarity) - ITEM_RARITY_ORDER.indexOf(a.rarity) || b.ilvl - a.ilvl);
    const bestIds = new Set(Object.values(plan).map((it) => it && it.id));
    const filt = ['all'].concat(SLOTS).map((s) => { const n = s === 'all' ? 0 : d.equipment.inv.filter((it) => it.slot === s && ((deltas.get(it.id) || 0) > 0 || (deltas.get(it.id) === 0 && !d.equipment.slots[s]))).length;
      return `<button class="${f === s ? 'sel' : ''}" data-act="eqFilter" data-arg="${s}">${s === 'all' ? 'All' : SLOT_NAMES[s].split(' ')[0]}${n ? ' <b class="up">▲</b>' : ''}</button>`; }).join('');
    const sorts = [['best', 'Best for me'], ['rarity', 'Rarity'], ['new', 'Newest']].map(([k, l]) => `<button class="${sort === k ? 'sel' : ''}" data-act="eqSort" data-arg="${k}">${l}</button>`).join('');
    // summary of equipment stats
    const tot = {}; for (const s of SLOTS) { const it = d.equipment.slots[s]; if (!it || !itemFits(it, arch)) continue; for (const k in it.stats) tot[k] = (tot[k] || 0) + it.stats[k] * itemStatMult(it); }
    const gs = SLOTS.reduce((a, s) => a + (d.equipment.slots[s] ? Game.prototype.itemPower(d.equipment.slots[s]) : 0), 0);
    const nPlan = Object.keys(plan).length;
    const best = gain > 0 && nPlan
      ? `<button class="gold wide eq-best" data-act="equipBest">⚡ Auto-equip best gear<small>${nPlan} slot${nPlan > 1 ? 's' : ''} · Combat Power ▲ ${fmt(gain)}</small></button>`
      : `<p class="eq-ok">✔ You're wearing your best gear</p>`;
    this.screen('equipment', 'Equipment', `<div class="eq-head gs"><div><small>Combat Power</small><b>${fmt(Prog.power(d.currentClass))}</b></div><div><small>Gear Score</small><b>${fmt(gs)}</b></div></div>
      ${best}
      <div class="eslots">${slots}</div>
      ${Object.keys(tot).length ? `<div class="eq-stats">${Object.entries(tot).map(([k, v]) => `<span>${statText(k, v)}</span>`).join('')}</div>` : '<p class="hint">Equip items found in runs (chests, elites, bosses). All gear is made for one class line and drops only for yours.</p>'}
      ${Object.keys(EQ_SETS).filter((sid) => setPieces(d.equipment.slots, sid) > 0).map((sid) => this.setHtml(sid)).join('')}
      <section><h3>Inventory <small>${d.equipment.inv.length}/${INVENTORY_MAX}</small></h3>
      <div class="seg tabs small">${filt}</div><div class="seg small eq-sort"><span>Sort</span>${sorts}</div>
      <p class="hint eq-legend"><i class="cpd up">▲</i> raises your Combat Power if worn · <i class="cpd down">▼</i> lowers it · <em class="best-tag">BEST</em> pick for that slot</p>
      <div class="inv">${inv.map((it) => this.itemCard(it, false, { delta: deltas.get(it.id), best: bestIds.has(it.id), fills: deltas.get(it.id) === 0 && !d.equipment.slots[it.slot] })).join('') || '<p class="hint">No items here yet.</p>'}</div>
      <div class="row">${['common', 'rare', 'epic'].map((r) => `<button class="${d.equipment.inv.some((it) => ITEM_RARITY_ORDER.indexOf(it.rarity) <= ITEM_RARITY_ORDER.indexOf(r) && !it.unique && !it.set && !it.locked) ? '' : 'disabled'}" data-act="salvageCommons" data-arg="${r}">Salvage ≤ ${RARITY[r].name}</button>`).join('')}</div>
      <p class="hint">Bulk salvage keeps locked 🔒, unique and set items.</p>
      ${foreign.length ? `<p class="hint">${foreign.length} old item${foreign.length > 1 ? 's' : ''} from other class lines are hidden: this hero can't use them. <button class="small" data-act="salvageForeign">Salvage them (+${fmt(foreign.reduce((a, it) => a + itemSalvage(it), 0))}c)</button></p>` : ''}</section>`);
  },
  showItem(id) {
    const d = Save.data, it = this.findItem(id); if (!it) return;
    const equipped = d.equipment.slots[it.slot] && d.equipment.slots[it.slot].id === it.id, cur = d.equipment.slots[it.slot];
    const C = CLASSES[d.currentClass], incompat = !itemFits(it, C.arch), P = it.arch && it.path && CLASS_PATHS[it.arch][it.path];
    const c = itemUpgradeCost(it), canUp = it.up < MAX_ITEM_UP && d.coins >= c.coins && (d.mats.shard || 0) >= c.shard;
    // side-by-side with the item worn in that slot: every stat of either item, and the Combat Power change
    const cmp = !equipped && cur && !incompat, delta = equipped ? 0 : this.itemDelta(it);
    const keys = [...new Set(Object.keys(it.stats).concat(cmp ? Object.keys(cur.stats) : []))];
    const val = (x, k) => (x && x.stats[k] !== undefined ? x.stats[k] * itemStatMult(x) : 0);
    const stats = keys.map((k) => { const a = val(it, k), b = cmp ? val(cur, k) : null, cls = b === null || Math.abs(a - b) < 1e-9 ? '' : a > b ? 'up' : 'down';
      return `<li class="${k === it.implicit ? 'implicit' : ''} ${cls}"><span>${k === it.implicit ? '◆ ' : ''}${a ? statText(k, a) : 'No ' + esc(STAT_LABEL[k] || k)}</span>${b !== null ? `<small>${b ? 'now ' + statText(k, b) : 'new'}</small><b class="${cls}">${cls === 'up' ? '▲' : cls === 'down' ? '▼' : '＝'}</b>` : ''}</li>`; }).join('');
    const verdict = equipped ? '<p class="cp-verdict eq">Equipped</p>'
      : delta === null ? ''
        : `<p class="cp-verdict ${delta > 0 ? 'up' : delta < 0 ? 'down' : 'eq'}">${delta > 0 ? `▲ Combat Power +${fmt(delta)} if you wear this` : delta < 0 ? `▼ Combat Power −${fmt(-delta)}: ${cur ? 'your ' + esc(cur.name) + ' is better' : 'worse'}` : 'Same Combat Power as what you wear'}</p>`;
    this.closeModals();
    this.modal(`<div class="ndetail">${this.icon('slot:' + it.slot, RARITY[it.rarity].color, 'ico lg')}<div><h3 style="color:${RARITY[it.rarity].color}">${esc(it.name)}${it.up ? ' +' + it.up : ''}</h3><p class="tier">${RARITY[it.rarity].name} ${SLOT_NAMES[it.slot]} · Tier ${ITEM_TIER_NAMES[it.tier || 0]} · item level ${it.ilvl}</p><p class="tier">${it.arch ? CLASSES[it.arch].name + ' line only' : ''}${P ? ` · <b style="color:${P.color}">${esc(P.name)} path</b> <small>${esc(P.desc)}</small>` : ''}</p></div></div>
      ${verdict}${cmp ? `<p class="hint cmp-head">Compared with your <b style="color:${RARITY[cur.rarity].color}">${esc(cur.name)}${cur.up ? ' +' + cur.up : ''}</b></p>` : ''}
      <ul class="reqs cmp">${stats}</ul>
      ${it.unique ? '<p class="hint">✦ The unique power\'s special effect is not counted in Combat Power.</p>' : ''}
      ${it.implicit ? '<p class="hint">◆ main stat of this class and slot · the rest lean toward the item\'s path</p>' : ''}
      ${it.unique && UNIQUES[it.unique] ? `<p class="unique"><b>${esc(UNIQUES[it.unique].name)}</b> <small>(${esc(CLASS_PATHS[UNIQUES[it.unique].arch][UNIQUES[it.unique].path].name)})</small>: ${esc(UNIQUES[it.unique].desc)}</p>` : ''}
      ${it.set ? this.setHtml(it.set) : ''}
      ${incompat ? `<p class="warn">Made for the ${esc(CLASSES[it.arch].name)} line: no effect on ${esc(C.name)}. Salvage it or keep it for a hero of that line.</p>` : ''}
      <div class="row">
        ${equipped ? `<button data-act="unequip" data-arg="${it.slot}">Unequip</button>` : `<button class="gold" data-act="equip" data-arg="${it.id}">Equip</button>`}
        ${it.up < MAX_ITEM_UP ? `<button class="${canUp ? '' : 'disabled'}" data-act="upgradeItem" data-arg="${it.id}">Upgrade +${it.up + 1}<small>${fmt(c.coins)}c${c.shard ? ' · ' + c.shard + ' shards' : ''}</small></button>` : '<button class="disabled">Max +10</button>'}
        ${equipped ? '' : `<button data-act="lockItem" data-arg="${it.id}">${it.locked ? 'Unlock' : '🔒 Lock'}</button>`}
        ${equipped || it.locked ? '' : `<button class="danger" data-act="salvage" data-arg="${it.id}">Salvage<small>+${itemSalvage(it)}c</small></button>`}
      </div><button data-act="noop" data-close>Close</button>`);
  },
  // ===================================================================
  // ACHIEVEMENTS
  // ===================================================================
  showAchievements() {
    const d = Save.data;
    const list = ACHIEVEMENTS.map((a) => { const got = !!d.achievements[a.id]; return `<div class="ach ${got ? 'got' : ''}">${this.icon(a.icon, got ? '#ffd84a' : '#555')}<span><b>${esc(a.name)}</b><small>${esc(a.desc)}</small></span><i>${a.reward.coins ? fmt(a.reward.coins) + 'c' : ''}${a.reward.sp ? ' +' + a.reward.sp + ' SP' : ''}${got ? ' ✔' : ''}</i></div>`; }).join('');
    this.screen('achievements', 'Achievements', `<div class="ach-list">${list}</div>`);
  },
  // ===================================================================
  // SETTINGS
  // ===================================================================
  settingsHtml(inGame) {
    const s = Save.data.settings;
    const slider = (k, label) => `<label class="slider"><span>${label}</span><input type="range" min="0" max="1" step="0.05" value="${s[k]}" data-set="${k}"><b>${Math.round(s[k] * 100)}</b></label>`;
    const tog = (k, label, desc) => `<button class="toggle ${s[k] ? 'on' : ''}" data-act="toggle" data-arg="${k}"><span>${label}<small>${desc || ''}</small></span><i></i></button>`;
    const seg = (k, label, opts) => `<div class="setrow"><span>${label}</span><div class="seg small">${opts.map(([v, l]) => `<button class="${String(s[k]) === String(v) ? 'sel' : ''}" data-act="setOpt" data-arg="${k}|${v}">${l}</button>`).join('')}</div></div>`;
    return `${inGame ? '' : '<section><div class="row"><button data-act="help">❔ How to play</button></div></section>'}<section><h3>Audio</h3>${slider('master', 'Master volume')}${slider('music', 'Music')}${slider('sfx', 'Sound effects')}</section>
      <section><h3>Gameplay</h3>${tog('autoFire', 'Auto attack', 'Attack automatically (recommended on mobile)')}${tog('autoAim', 'Auto target', 'Lock onto enemies automatically (🎯 button or T to switch)')}${seg('targetPri', 'Target priority', [['smart', 'Smart'], ['nearest', 'Nearest'], ['weakest', 'Weakest'], ['strongest', 'Strongest']])}${tog('shake', 'Screen shake')}${tog('dmgNumbers', 'Damage numbers')}</section>
      <section><h3>Touch controls</h3>${seg('btnSize', 'Button size', [[0.85, 'Small'], [1, 'Normal'], [1.15, 'Large'], [1.3, 'Huge']])}${tog('leftHanded', 'Left-handed layout', 'Buttons on the left, joystick on the right')}${tog('aimDrag', 'Drag to aim skills', 'Tap a skill to auto-target · drag from it to aim · drag back to cancel')}${tog('haptics', 'Vibration', 'Buzz on button press and when skills are ready')}</section>
      <section><h3>Performance</h3>${seg('quality', 'Graphics', [['auto', 'Auto'], ['low', 'Low'], ['med', 'Medium'], ['high', 'High']])}${seg('maxEnemies', 'Max enemies', [[0, 'Auto'], [120, '120'], [200, '200'], [300, '300']])}${tog('showFps', 'Show FPS')}</section>
      ${inGame ? '' : `<section><h3>Save data</h3><div class="row"><button data-act="exportSave">Export</button><button data-act="importSave">Import</button><button class="danger" data-act="resetSave">Reset</button></div><p class="hint">Progress saves automatically to this browser after every run and purchase.</p></section>`}`;
  },
  showSettings() { this.screen('settings', 'Settings', this.settingsHtml(false)); this.bindSliders(); },
  bindSliders() {
    this.root.querySelectorAll('input[data-set]').forEach((inp) => inp.addEventListener('input', () => {
      Save.data.settings[inp.dataset.set] = +inp.value; inp.nextElementSibling.textContent = Math.round(inp.value * 100); this.applySettings();
    }));
    this.root.querySelectorAll('input[data-set]').forEach((inp) => inp.addEventListener('change', () => Save.save()));
  },
  // ===================================================================
  // IN-RUN: LEVEL UP / CHEST
  // ===================================================================
  showLevelUp(g, kind) {
    g.paused = true;
    this.lvKind = kind; this.lvChoices = g.rollChoices(kind);
    if (g.rerolls === undefined) g.rerolls = 2;
    AudioSys.play(kind === 'level' ? 'levelup' : 'chest');
    this.renderLevelUp();
  },
  renderLevelUp() {
    const g = App.game, kind = this.lvKind;
    if (this.lvTreeOpen) return this.renderUpgradeTree(g);
    const title = kind === 'legend' ? 'LEGENDARY TREASURE' : kind === 'chest' ? 'STAGE CHEST' : 'LEVEL UP!';
    const sub = kind === 'level' ? `Level ${g.player.level} — choose an upgrade` : 'Choose your reward';
    this.cur = 'levelup';
    this.root.innerHTML = `<div class="overlay levelup ${kind}"><h2>${title}</h2><p>${sub}</p><div class="cards">${this.lvChoices.map((c, i) => {
      const I = g.choiceInfo(c);
      return `<button class="card r-${I.rarity} ${I.evo ? 'evo' : ''}" data-act="choose" data-arg="${i}" style="--rc:${I.color}"><i class="key">${i + 1}</i><small class="tag">${esc(I.tag)}</small>${this.icon(I.icon, I.color, 'ico lg')}<b>${esc(I.title)}</b><span>${esc(I.desc)}</span>${c.type === 'card' ? this.cardPathLine(g, c) : ''}<em>${RARITY[I.rarity] ? RARITY[I.rarity].name : ''}${I.lvl ? ' · ' + esc(I.lvl) : ''}</em></button>`;
    }).join('')}</div>
      <div class="row"><button data-act="lvTree">🌳 Upgrade Tree</button><button class="${g.rerolls > 0 ? '' : 'disabled'}" data-act="reroll">↻ Reroll (${g.rerolls})</button></div>
      ${this.buildSummary(g)}</div>`;
    this.root.classList.add('on');
  },
  // where a card leads: its place in the path hierarchy and what this pick moves you toward
  cardPathLine(g, c) {
    const C = CARD_BY_ID[c.id]; if (!C || C.spoils || C.tier === 'spec') return '';
    if (C.tier === 'art') return ''; // the tag already says whose Art it is
    if (C.feat || C.awaken) { const P = pathOf(null, C.path); return `<small class="pathline" style="--pc:${P.color}"><strong>${P.name}</strong> ${C.feat ? 'A one-time upgrade open to every class' : 'Changes how your skill and ultimate work'}</small>`; }
    const arch = C.arch, P = CLASS_PATHS[arch][C.path], T = g.player.cls.tier, R = ['', 'I', 'II', 'III'];
    const steps = [1, 2, 3].map((t) => { const open = t === 1 || g.tierOpen(C.path, t), here = t === C.tier; return `<i class="${here ? 'here' : open ? 'open' : 'lock'}">${open ? '' : '🔒'}${R[t]}</i>`; }).join('<u>›</u>');
    let next = '';
    if (C.tier === 1) {
      const n = g.pathRanks(C.path, 1);
      if (!g.tierOpen(C.path, 2)) next = n + 1 >= 3 ? (T >= 2 ? 'Unlocks Tier II techniques!' : `Tier II: ${Math.min(3, n + 1)}/3 ranks ✔ · needs an Advanced class`) : `Tier II: ${n + 1}/3 ranks`;
    } else if (C.tier === 2) {
      const n = g.pathRanks(C.path, 2);
      if (!g.tierOpen(C.path, 3)) next = n + 1 >= 2 ? (T >= 3 ? 'Unlocks the Keystone!' : 'Keystone: 2/2 ✔ · needs an Elite class') : `Keystone: ${n + 1}/2 ranks`;
    } else next = 'Path keystone';
    if (!next) next = C.tier === 1 ? (g.tierOpen(C.path, 3) ? 'All tiers open' : 'Tier II open · next: 2 Tier II ranks → Keystone') : 'Keystone open';
    const el = PATH_ELEMENT[arch][C.path]; let att = '';
    if (el && g.player.attuned !== el) { const w = g.pathRanks(C.path, 1) + g.pathRanks(C.path, 2) * 2 + g.pathRanks(C.path, 3) * 3, add = C.tier; if (w + add >= 3) att = ` · ${ELEMENT_INFO[el].icon} attunes ${ELEMENT_INFO[el].name}`; }
    return `<small class="pathline" style="--pc:${P.color}"><strong>${esc(P.name)}</strong> ${steps}<br>${next}${att}</small>`;
  },
  // the whole in-run upgrade hierarchy of the hero's class line: owned ranks, offered cards, locks
  renderUpgradeTree(g) {
    const p = g.player, arch = p.cls.arch, R = ['', 'I', 'II', 'III'], offered = new Set(this.lvChoices.filter((c) => c.type === 'card').map((c) => c.id));
    const req = { 2: 'Advanced class + 3 Tier I ranks', 3: 'Elite class + 2 Tier II ranks' };
    const cols = PATH_IDS.map((pid) => {
      const P = CLASS_PATHS[arch][pid], el = PATH_ELEMENT[arch][pid], EL = el && ELEMENT_INFO[el];
      const tiers = [3, 2, 1].map((t) => {
        const open = t === 1 || g.tierOpen(pid, t), cards = RUN_CARDS[arch].filter((c) => c.path === pid && c.tier === t && !c.spoils);
        const have = g.pathRanks(pid, t);
        return `<div class="tt ${open ? '' : 'locked'}"><h5>${open ? '' : '🔒 '}Tier ${R[t]} <small>${t === 1 ? `${have} ranks` : open ? `${have} ranks` : req[t]}</small></h5>${cards.map((c) => {
          const n = p.upgrades[c.id] || 0;
          return `<div class="tn ${n ? 'own' : ''} ${offered.has(c.id) ? 'offer' : ''}" title="${esc(cardText(c, 'common'))}"><b>${esc(c.name)}</b><span>${n}/${c.max}</span></div>`;
        }).join('')}</div>`;
      }).join('<div class="tlink">▲</div>');
      const specs = g.branchCards().filter((c) => c.path === pid).map((c) => `<div class="tn spec ${(p.upgrades[c.id] || 0) ? 'own' : ''} ${offered.has(c.id) ? 'offer' : ''}"><b>${esc(c.name)}</b><span>${p.upgrades[c.id] || 0}/${c.max}</span></div>`).join('');
      return `<div class="tcol" style="--pc:${P.color}"><h4>${EL ? EL.icon + ' ' : ''}${esc(P.name)}${p.attuned && p.attuned === el ? ' <small>ATTUNED</small>' : ''}${p.specialty && p.specialty.path === pid ? ' <small>★ specialty</small>' : ''}</h4>${tiers}${specs ? `<h5>Specialization</h5>${specs}` : ''}</div>`;
    }).join('');
    this.root.innerHTML = `<div class="overlay levelup tree"><h2>UPGRADE TREE</h2><p>${esc(p.cls.name)} · build upward: Tier I → Tier II → Keystone. <b class="offer-k">Gold</b> = offered now.</p>
      <div class="utree">${cols}</div>${this.weaponTreeHtml(g)}<div class="row"><button class="big gold" data-act="lvTree">◀ Back to choices</button></div></div>`;
    this.root.classList.add('on');
  },
  // run weapons: slots used, level, and what each evolution still needs
  weaponTreeHtml(g) {
    const p = g.player;
    const rows = p.armory.map((w) => {
      const D = WEAPONS[w.id], E = D.evo && WEAPONS[D.evo.into], key = D.evo && (cardForKey(D.arch, D.evo.need) || { name: D.evo.need });
      const lvOk = w.level >= MAX_WEAPON_LEVEL, keyOk = D.evo && g.hasUpgradeKey(D.evo.need);
      return `<div class="wrow" style="--rc:${RARITY[w.rarity].color}"><b>${esc(D.name)}</b> <small>Lv ${w.level}/${MAX_WEAPON_LEVEL}</small>${E ? ` → <span class="evo-t">${esc(E.name)}</span> <small>${lvOk ? '✔' : '✖'} Lv ${MAX_WEAPON_LEVEL} · ${keyOk ? '✔' : '✖'} ${esc(key.name)}</small>` : D.evolved ? ' <small>evolved</small>' : ''}</div>`;
    }).join('');
    return `<section class="wtree"><h4>Weapons <small>${p.armory.length}/${MAX_RUN_WEAPONS} slots</small></h4>${rows || '<p class="hint">No extra weapons yet: they appear as level-up choices.</p>'}</section>`;
  },
  pickChoice(i) {
    const g = App.game, c = this.lvChoices[i]; if (!g || !c) return;
    g.applyChoice(c);
    this.hide(); g.paused = false;
    Input.st.lmb = false;
  },
  buildSummary(g) {
    const p = g.player;
    // build by path: ranks per path, keystones highlighted
    const arch = p.cls.arch, paths = PATH_IDS.map((pid) => { const P = CLASS_PATHS[arch][pid], n = [1, 2, 3].reduce((a, t) => a + g.pathRanks(pid, t), 0); return n ? `<span class="pathchip" style="--pc:${P.color}">${esc(P.name)} ${n}</span>` : ''; }).join('');
    const keys = Object.keys(p.upgrades).filter((id) => CARD_BY_ID[id] && (CARD_BY_ID[id].tier === 3 || CARD_BY_ID[id].tier === 'spec' || CARD_BY_ID[id].tier === 'art')).map((id) => `<span class="pathchip key" title="${esc(CARD_BY_ID[id].tier === 'art' ? artText(CARD_BY_ID[id], p.upgrades[id]) : CARD_BY_ID[id].text)}">${CARD_BY_ID[id].tier === 3 ? '♛ ' : CARD_BY_ID[id].tier === 'art' ? '✦ ' : ''}${esc(CARD_BY_ID[id].name)}</span>`).join('');
    const ups = paths + keys;
    const ws = p.armory.map((w) => `<span>${this.icon('w:' + w.id, RARITY[w.rarity].color, 'ico sm')}${w.level}</span>`).join('');
    return ups || ws ? `<div class="build">${ws}${ups}</div>` : '';
  },
  // ===================================================================
  // IN-RUN: ASCENSION (choose the next branch of the class tree)
  // ===================================================================
  // build 33: tap a path to preview your hero in it, then confirm (tapping no longer ascends at once)
  showAscension(g, sel) {
    const first = !sel; g.paused = true; this.cur = 'ascend';
    const C = g.player.cls, opts = g.ascendOptions();
    if (!opts.some((o) => o.id === sel)) sel = opts.length ? opts[0].id : null;
    if (first) AudioSys.play('evolve');
    const S = sel && CLASSES[sel];
    this.root.innerHTML = `<div class="overlay levelup ascend"><h2>ASCENSION</h2><p>Level ${g.player.level} — tap a path to see your ${esc(C.name)} in it, then confirm</p>
      ${S ? `<div class="asc-preview" style="--rc:${TIER_COLORS[S.tier]}"><img class="asc-from" src="${this.heroImg(C.id || g.classId)}"><i>➜</i><img class="asc-to" src="${this.heroImg(sel, true)}"><div><small>${esc(C.name)} becomes</small><b>${esc(S.name)}</b></div></div>` : ''}
      <div class="cards asc-cards">${opts.map((o) => {
        const K = CLASSES[o.id], Ab = ABILITIES[K.active], Ul = ABILITIES[K.ult], col = TIER_COLORS[K.tier];
        return `<button class="card asc ${o.id === sel ? 'sel' : ''}" data-act="ascPick" data-arg="${o.id}" style="--rc:${col}"><small class="tag">${TIER_NAMES[K.tier]} · Tier ${K.tier}</small><img class="asc-hero" src="${this.heroImg(o.id)}"><b>${esc(K.name)}</b><span>${esc(K.desc)}</span>
          <span class="asc-kit"><i>Passive</i> ${esc(K.passive.name)}<br><i>Ability</i> ${esc(Ab.name)}<br><i>Ultimate</i> ${esc(Ul.name)}</span>
          <em>${o.unlocked ? 'Already unlocked' : `Trial: survive ${o.need} ${g.journey ? 'floors' : 'waves'} to unlock forever`}</em></button>`;
      }).join('')}</div>
      <div class="row">${S ? `<button class="big asc-go" data-act="ascend" data-arg="${sel}" style="--rc:${TIER_COLORS[S.tier]}">✦ Ascend as ${esc(S.name)}</button>` : ''}<button data-act="ascend" data-arg="stay">Stay ${esc(C.name)} (take a legendary reward)</button></div></div>`;
    this.root.classList.add('on');
  },
  // PATH GUIDE — the whole class-unique hierarchy of the hero's class line in one place
  showKit(arch) {
    const lines = heroLines();
    arch = lines.includes(arch) ? arch : CLASSES[Save.data.currentClass].arch;
    const R = ['', 'I', 'II', 'III'];
    const cols = PATH_IDS.map((pid) => {
      const P = CLASS_PATHS[arch][pid], cards = RUN_CARDS[arch].filter((c) => c.path === pid);
      const tiers = [1, 2, 3].map((t) => `<h5>Tier ${R[t]} · ${['', 'Basics', 'Techniques', 'Keystone'][t]}<small>${['', 'always', 'Advanced class + 3 Tier I ranks', 'Elite class + 2 Tier II ranks'][t]}</small></h5>` + cards.filter((c) => c.tier === t).map((c) => `<p><b>${esc(c.name)}</b> ${esc(c.tier === 1 ? cardText(c, 'common') : c.text)}${c.tier === 1 ? ` <small>(max ${c.max})</small>` : ''}</p>`).join('')).join('');
      const spec = BRANCH_CARDS.filter((c) => c.arch === arch && c.path === pid).map((c) => `<p><b>${esc(c.name)}</b> <small>${esc(CLASSES[c.branch].name)}</small> ${esc(c.text)}</p>`).join('');
      const uq = UNIQUE_IDS.filter((u) => UNIQUES[u].arch === arch && UNIQUES[u].path === pid).map((u) => `<p><b>${esc(UNIQUES[u].name)}</b> ${esc(UNIQUES[u].desc)}</p>`).join('');
      const st = EQ_SETS[setFor(arch, pid)];
      const EL = PATH_ELEMENT[arch][pid] && ELEMENT_INFO[PATH_ELEMENT[arch][pid]];
      return `<div class="kitpath" style="--pc:${P.color}"><h4>${EL ? EL.icon + ' ' : ''}${esc(P.name)}</h4><p class="hint">${esc(P.desc)}</p>${EL ? `<p class="attune">School of <b>${EL.name}</b>: 3+ ranks here and your attacks ${EL.fx}.</p>` : ''}
        <h5 class="sec">In-run upgrades</h5>${tiers}${spec ? `<h5>Specializations</h5>${spec}` : ''}
        <h5 class="sec">Talent tree</h5>${SKILL_PATHS[arch][pid].map((n) => `<p>${esc(n[0])}</p>`).join('')}<p class="hint">+ a row-5 Mastery, and the ♛ capstone when your class passive belongs here</p>
        <h5 class="sec">Gear</h5>${uq}${st ? `<p><b>${esc(st.name)} set</b> 2: ${esc(st.b2.desc)} · 4: ${esc(st.b4.desc)}</p>` : ''}</div>`;
    }).join('');
    const tabs = lines.length < 2 ? '' : `<div class="seg tabs">${lines.map((a) => `<button class="${a === arch ? 'sel' : ''}" data-act="kit" data-arg="${a}">${esc(CLASSES[a].name)} line</button>`).join('')}</div>`;
    this.screen('kit', 'Path Guide', `${tabs}
      <p class="hint">${esc(Save.data.hero ? Save.data.hero.name : 'Your hero')} follows the <b>${esc(CLASSES[arch].name)} line</b>. Its three paths shape your <b>in-run upgrades</b>, your <b>skill tree</b> and your <b>gear</b>.</p>
      ${this.specialtyHtml(arch)}
      <div class="kitgrid">${cols}</div>`);
  },
  // the branch identities of a class line (Advanced classes and everything that descends from them)
  specialtyHtml(arch) {
    const rows = Object.entries(SPECIALTIES).filter(([k]) => CLASSES[k].arch === arch).map(([k, S]) => {
      const P = S.path ? CLASS_PATHS[arch][S.path] : null, EL = S.el && ELEMENT_INFO[S.el];
      return `<div class="spec-row" style="--pc:${P ? P.color : '#ffd060'}"><b>${esc(CLASSES[k].name)} → ${esc(S.name)}</b> ${EL ? EL.icon : ''}<small>${esc(S.desc)}${P ? ` Favours the ${esc(P.name)} path.` : ''}</small></div>`;
    }).join('');
    return rows ? `<section class="specs"><h4>Specialties</h4><p class="hint">Your Advanced class picks your specialty: a signature bonus, a default element, and its school's upgrades show up more often.</p>${rows}</section>` : '';
  },
  setHtml(sid) {
    const S = EQ_SETS[sid], n = setPieces(Save.data.equipment.slots, sid);
    return `<p class="unique set" style="color:${S.color}"><b>${esc(S.name)} set · ${esc(CLASS_PATHS[S.arch][S.path].name)} path (${n} equipped)</b><br>${n >= 2 ? '✔' : '·'} 2 pieces: ${esc(S.b2.desc)}<br>${n >= 4 ? '✔' : '·'} 4 pieces: ${esc(S.b4.desc)}</p>`;
  },
  lootHtml(g) {
    const d = Save.data, inInv = new Set(d.equipment.inv.map((x) => x.id)), pend = new Set(g.itemsPending.map((x) => x.id));
    const list = g.itemsFound.filter((it) => inInv.has(it.id) || pend.has(it.id));
    if (!list.length) return '';
    return `<section class="loot"><h3>Loot found this run</h3>${list.slice(-8).reverse().map((it) => {
      const cur = d.equipment.slots[it.slot], ok = g.itemUsable(it), up = g.itemIsUpgrade(it);
      const st = Object.entries(it.stats).map(([k, v]) => statText(k, v * itemStatMult(it))).join(' · ') + (it.unique ? ` · ${UNIQUES[it.unique].desc}` : '') + (it.set ? ` · ${EQ_SETS[it.set].name} set piece` : '');
      return `<div class="loot-it" style="--rc:${RARITY[it.rarity].color}">${this.icon('slot:' + it.slot, RARITY[it.rarity].color, 'ico')}<span><b>${esc(it.name)}</b><small>${esc(st)}${cur ? ` · replaces ${esc(cur.name)}` : ''}</small></span>${ok ? `<button class="${up ? 'gold' : ''}" data-act="equipFound" data-arg="${it.id}">${up ? '▲ Equip' : 'Equip'}</button>` : '<small class="bad">Other class</small>'}</div>`;
    }).join('')}</section>`;
  },
  // ===================================================================
  // PAUSE
  // ===================================================================
  showPause(g) {
    if (this.cur === 'levelup' || this.cur === 'ascend' || g.over) return;
    g.paused = true; this.cur = 'pause';
    const p = g.player, s = p.stats;
    this.root.innerHTML = `<div class="overlay pause"><h2>PAUSED</h2>
      <div class="pause-info"><p>${esc(p.cls.name)} · Level ${p.level} · ${g.waveInfo().label} · ${fmtTime(g.time)}</p>
      <div class="mini-stats"><span>❤ ${Math.round(p.hp)}/${Math.round(s.maxHp)}</span><span>⚔ ${s.atk.toFixed(0)} ×${s.dmgMult.toFixed(2)}</span><span>✦ ${Math.round(s.crit * 100)}%</span><span>🛡 ${Math.round(s.armor)}</span><span>⚡ ×${s.atkSpd.toFixed(2)}</span></div></div>
      ${this.buildSummary(g)}
      ${g.ascTrial ? `<p class="asc-note">✦ ${esc(g.ascTrialHud().name)} — ${esc(g.ascTrialHud().prog)}</p>` : ''}
      ${this.lootHtml(g)}
      <div class="col"><button class="big" data-act="resume">▶ Resume</button><button data-act="pauseSettings">Settings</button><button data-act="help">Controls</button><button class="danger" data-act="abandon">Abandon run</button></div></div>`;
    this.root.classList.add('on');
  },
  showPauseSettings() {
    this.root.innerHTML = `<div class="overlay pause settings-ov"><h2>SETTINGS</h2><div class="content">${this.settingsHtml(true)}</div><button class="big" data-act="resume">▶ Resume</button></div>`;
    this.cur = 'pause'; this.bindSliders();
  },
  resumeGame() {
    const g = App.game; this.hide(); if (g) { g.paused = false; g.quality = Game.resolveQuality(Save.data.settings.quality); }
    Save.save();
  },
  // ===================================================================
  // GAME OVER
  // ===================================================================
  showGameOver(g, R) {
    this.cur = 'gameover';
    document.body.classList.add('menu');
    const lines = [
      ...(g.player.dead && g.lastHitBy ? [['Slain by', esc(g.lastHitBy)]] : []),
      [g.journey ? 'Highest floor' : 'Final wave', g.wave], ['Time survived', fmtTime(g.time)], ['Enemies defeated', fmt(g.kills)], ['Bosses defeated', g.bossKills],
      ['Level reached', g.player.level], ['Trials completed', R.trials], ['Max combo', g.maxCombo], ['Score', fmt(g.score) + (R.newBest ? ' <i class="new">NEW BEST</i>' : '')],
    ];
    const rew = [
      ['Coins', '+' + fmt(R.coins)], ['Character XP', '+' + fmt(R.accXp) + (R.levels ? ` <i class="new">+${R.levels} LEVEL${R.levels > 1 ? 'S' : ''}</i>` : '')],
      [esc(CLASSES[R.creditClass].name) + ' class XP', '+' + fmt(R.classXp) + (R.ranks ? ` <i class="new">RANK ${R.rank}</i>` : '')],
      ...Object.entries(R.mats).filter(([, v]) => v > 0).map(([m, v]) => [MAT_NAMES[m], '+' + v]),
      ...(R.items.length ? [['Equipment found', R.items.map((it) => `<span style="color:${RARITY[it.rarity].color}">${esc(it.name)}</span>`).join(', ')]] : []),
      ...(R.salvaged ? [['Auto-salvaged (inventory full)', '+' + R.salvaged + 'c']] : []),
      ...(R.sp ? [['Skill points earned', '+' + R.sp]] : []),
    ];
    this.root.innerHTML = `<div class="overlay gameover ${g.victory ? 'victory' : ''}"><h2>${g.victory ? 'VICTORY!' : 'YOU HAVE FALLEN'}</h2>
      <p>${g.victory ? 'You conquered the Hollow Tower!' : `Your last stand ended on ${g.journey ? "floor" : "wave"} ${g.wave}.`}</p>
      <div class="go-grid"><section><h3>Run</h3><ul class="reqs">${lines.map((l) => `<li><span>${l[0]}</span><b>${l[1]}</b></li>`).join('')}</ul></section>
      <section><h3>Rewards</h3><ul class="reqs">${rew.map((l) => `<li><span>${l[0]}</span><b>${l[1]}</b></li>`).join('')}</ul></section></div>
      ${R.achievements.length ? `<section class="ach-new"><h3>Achievements unlocked</h3>${R.achievements.map((a) => `<div class="ach got">${this.icon(a.icon, '#ffd84a')}<span><b>${esc(a.name)}</b><small>${esc(a.desc)}</small></span></div>`).join('')}</section>` : ''}
      ${R.ascUnlocked.length ? `<p class="evo-note">✦ Ascension complete! Unlocked: ${R.ascUnlocked.map((c) => esc(CLASSES[c].name)).join(', ')}</p>` : ''}
      ${R.ascFailed ? `<p class="evo-note fail">Ascension Trial for ${esc(CLASSES[R.ascFailed].name)} was not finished. Ascend again next run, or evolve from Class Development.</p>` : ''}
      ${R.evolution ? `<p class="evo-note">✦ A class evolution is available! Visit Class Development.</p>` : ''}
      <div class="row">${g.journey && !g.storyComplete && towerData().best > ((this.lastRunOpts && this.lastRunOpts.startFloor) || 1) ? `<button class="big gold" data-act="retryFloor" data-arg="${towerData().best}">▶ Continue from floor ${towerData().best}</button>` : ''}<button class="big ${g.journey && towerData().best > 1 ? '' : 'gold'}" data-act="retry">↻ Retry${g.journey ? ` floor ${(this.lastRunOpts && this.lastRunOpts.startFloor) || 1}` : ''}</button><button class="big" data-act="menu">Main Menu</button></div></div>`;
    this.root.classList.add('on');
  },
};
