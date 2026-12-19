'use strict';
// Keyboard, mouse and touch (virtual joystick + buttons) input.
const Input = (() => {
  const keys = new Set(), pressed = new Set();
  const st = { mx: 0, my: 0, lmb: false, rmb: false, touch: false, joy: { x: 0, y: 0, active: false }, touchAttack: false };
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
    const bind = (id, code) => {
      const el = document.getElementById(id); if (!el) return;
      el.addEventListener('touchstart', (e) => { pressed.add(code); keys.add(code); e.preventDefault(); }, { passive: false });
      el.addEventListener('touchend', (e) => { keys.delete(code); e.preventDefault(); }, { passive: false });
    };
    bind('tb-dash', 'Space'); bind('tb-ability', 'KeyE'); bind('tb-ult', 'KeyQ'); bind('tb-pause', 'Escape');
    const atk = document.getElementById('tb-attack');
    if (atk) {
      atk.addEventListener('touchstart', (e) => { st.touchAttack = true; e.preventDefault(); }, { passive: false });
      atk.addEventListener('touchend', (e) => { st.touchAttack = false; e.preventDefault(); }, { passive: false });
    }
  }
  return {
    st,
    init,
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
