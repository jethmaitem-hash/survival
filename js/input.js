'use strict';
// Keyboard, mouse and touch (virtual joystick + buttons) input.
const Input = (() => {
  const keys = new Set(), pressed = new Set();
  const st = { mx: 0, my: 0, lmb: false, rmb: false, touch: false, joy: { x: 0, y: 0, active: false }, touchAttack: false,
    aimDrag: null,      // live drag-to-aim from a skill button { code, ang, frac, cancel }
    manualAim: null,    // released aim, consumed by the next cast { ang, frac }
    aimable: { KeyE: false, KeyQ: false }, // set per class: which skills can be aimed by dragging
    canCast: null,      // (code) => true if the skill is ready (for the "not ready" feedback)
  };
  const haptic = (ms) => { try { if (Save.data.settings.haptics && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* not supported */ } };
  let canvas = null;
  function init(cv) {
    canvas = cv;
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT')) return;
      if (!keys.has(e.code)) pressed.add(e.code);
      keys.add(e.code);
      if (['Space', 'Tab'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => keys.delete(e.code));
    window.addEventListener('blur', () => { keys.clear(); st.lmb = st.rmb = false; });
    cv.addEventListener('mousemove', (e) => { st.mx = e.clientX; st.my = e.clientY; });
    cv.addEventListener('mousedown', (e) => { if (e.button === 0) st.lmb = true; if (e.button === 2) st.rmb = true; });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) st.lmb = false; if (e.button === 2) st.rmb = false; });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    setupTouch();
  }
  function setupTouch() {
    const tc = document.getElementById('touch-controls');
    if (!tc) return;
    const joyEl = document.getElementById('joy'), knob = document.getElementById('joy-knob'), base = document.getElementById('joy-base');
    let joyId = null, cx = 0, cy = 0;
    window.addEventListener('touchstart', () => { if (!st.touch) { st.touch = true; document.body.classList.add('touch'); } }, { passive: true });
    joyEl.addEventListener('touchstart', (e) => {
      if (joyId !== null) return;
      const t = e.changedTouches[0]; joyId = t.identifier;
      // floating joystick: the base appears where the thumb lands
      const r = joyEl.getBoundingClientRect(); cx = t.clientX; cy = t.clientY;
      if (base) { base.style.left = (cx - r.left) + 'px'; base.style.top = (cy - r.top) + 'px'; base.classList.add('on'); }
      st.joy.active = true; e.preventDefault();
    }, { passive: false });
    window.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) if (t.identifier === joyId) {
        let dx = t.clientX - cx, dy = t.clientY - cy; const d = Math.hypot(dx, dy), m = 50;
        if (d > m) { dx = dx / d * m; dy = dy / d * m; }
        st.joy.x = dx / m; st.joy.y = dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`;
      }
    }, { passive: true });
    const end = (e) => { for (const t of e.changedTouches) if (t.identifier === joyId) { joyId = null; st.joy.x = st.joy.y = 0; st.joy.active = false; knob.style.transform = ''; if (base) base.classList.remove('on'); } };
    window.addEventListener('touchend', end); window.addEventListener('touchcancel', end);
    // feedback when a skill is pressed while on cooldown
    const deny = (el) => { el.classList.remove('deny'); void el.offsetWidth; el.classList.add('deny'); haptic([8, 40, 8]); };
    // instant buttons: dash, pause (fire on touch down)
    const bind = (id, code) => {
      const el = document.getElementById(id); if (!el) return;
      el.addEventListener('touchstart', (e) => { e.preventDefault(); if (st.canCast && st.canCast(code) === false) return deny(el); pressed.add(code); keys.add(code); el.classList.add('held'); haptic(10); }, { passive: false });
      const up = (e) => { keys.delete(code); el.classList.remove('held'); e.preventDefault(); };
      el.addEventListener('touchend', up, { passive: false }); el.addEventListener('touchcancel', up, { passive: false });
    };
    bind('tb-dash', 'Space'); bind('tb-pause', 'Escape'); bind('tb-target', 'KeyT');
    { const tg = document.getElementById('tb-target'); if (tg) tg.addEventListener('click', () => { pressed.add('KeyT'); }); }
    // skill buttons: TAP = auto-target the densest group; DRAG = aim it yourself
    // (drag back onto the button to cancel). Self-centred skills cast on touch down.
    const DEAD = 24, FULL = 110;
    const bindSkill = (id, code) => {
      const el = document.getElementById(id); if (!el) return;
      let tid = null, cx = 0, cy = 0, moved = false;
      el.addEventListener('touchstart', (e) => {
        e.preventDefault(); if (tid !== null) return;
        if (st.canCast && st.canCast(code) === false) return deny(el);
        haptic(10); el.classList.add('held');
        if (!st.aimable[code] || !Save.data.settings.aimDrag) { pressed.add(code); return; }
        const t = e.changedTouches[0], r = el.getBoundingClientRect();
        tid = t.identifier; cx = r.left + r.width / 2; cy = r.top + r.height / 2; moved = false;
        st.aimDrag = { code, ang: 0, frac: 0, cancel: false, active: false };
      }, { passive: false });
      el.addEventListener('touchmove', (e) => {
        for (const t of e.changedTouches) if (t.identifier === tid) {
          const dx = t.clientX - cx, dy = t.clientY - cy, d = Math.hypot(dx, dy);
          if (d > DEAD) { moved = true; st.aimDrag.active = true; st.aimDrag.cancel = false; st.aimDrag.ang = Math.atan2(dy, dx); st.aimDrag.frac = Math.min(1, (d - DEAD) / FULL); }
          else if (moved) st.aimDrag.cancel = true;
          el.classList.toggle('cancel', st.aimDrag.cancel);
        }
        e.preventDefault();
      }, { passive: false });
      const end = (e, cancelled) => {
        el.classList.remove('held', 'cancel');
        for (const t of e.changedTouches) if (t.identifier === tid) {
          const a = st.aimDrag; tid = null; st.aimDrag = null;
          if (cancelled || (a && a.cancel)) { haptic(4); continue; }
          if (a && a.active) st.manualAim = { ang: a.ang, frac: a.frac };
          pressed.add(code);
        }
        e.preventDefault();
      };
      el.addEventListener('touchend', (e) => end(e, false), { passive: false });
      el.addEventListener('touchcancel', (e) => end(e, true), { passive: false });
    };
    bindSkill('tb-ability', 'KeyE'); bindSkill('tb-ult', 'KeyQ');
    const atk = document.getElementById('tb-attack');
    if (atk) {
      atk.addEventListener('touchstart', (e) => { st.touchAttack = true; atk.classList.add('held'); e.preventDefault(); }, { passive: false });
      const up = (e) => { st.touchAttack = false; atk.classList.remove('held'); e.preventDefault(); };
      atk.addEventListener('touchend', up, { passive: false }); atk.addEventListener('touchcancel', up, { passive: false });
    }
  }
  return {
    st,
    init,
    haptic,
    down: (c) => keys.has(c),
    pressed: (c) => pressed.has(c),
    consume: (c) => { const h = pressed.has(c); pressed.delete(c); return h; },
    endFrame: () => pressed.clear(),
    moveVec() {
      let x = 0, y = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (st.joy.active) { x = st.joy.x; y = st.joy.y; const m = Math.hypot(x, y); return m > 0.15 ? { x: x / Math.max(1, m), y: y / Math.max(1, m) } : { x: 0, y: 0 }; }
      const m = Math.hypot(x, y); // normalize diagonals
      return m ? { x: x / m, y: y / m } : { x: 0, y: 0 };
    },
  };
})();
