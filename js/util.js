'use strict';
const GAME_BUILD = 19; // bump with the ?v= query in index.html so browsers load fresh files
// ---------- Core math & helpers ----------
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const chance = (p) => Math.random() < p;
const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
const dist = (ax, ay, bx, by) => Math.sqrt(dist2(ax, ay, bx, by));
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function hexToRgb(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const _shadeCache = new Map();
// amt > 0 lightens, amt < 0 darkens
function shade(hex, amt) {
  const k = hex + amt;
  let v = _shadeCache.get(k);
  if (v) return v;
  const [r, g, b] = hexToRgb(hex);
  const f = (c) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt));
  v = '#' + [f(r), f(g), f(b)].map((c) => clamp(c, 0, 255).toString(16).padStart(2, '0')).join('');
  _shadeCache.set(k, v);
  return v;
}
function rgba(hex, a) { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; }
function mix(h1, h2, t) {
  const a = hexToRgb(h1), b = hexToRgb(h2);
  return '#' + a.map((c, i) => Math.round(lerp(c, b[i], t)).toString(16).padStart(2, '0')).join('');
}
function fmt(n) {
  n = Math.floor(n);
  if (n >= 1e9) return (n / 1e9).toFixed(1) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(1) + 'K';
  return String(n);
}
function fmtTime(s) { s = Math.floor(s); const m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0'); }
function weightedPick(list, wf) {
  let tot = 0; for (const it of list) tot += Math.max(0, wf(it));
  let r = Math.random() * tot;
  for (const it of list) { r -= Math.max(0, wf(it)); if (r <= 0) return it; }
  return list[list.length - 1];
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function isObj(o) { return o && typeof o === 'object' && !Array.isArray(o); }
// merges src into a copy of defaults; keeps unknown keys of src (forward-compat)
function deepMerge(defaults, src) {
  if (!isObj(src)) return structuredCloneSafe(defaults);
  const out = structuredCloneSafe(defaults);
  for (const k of Object.keys(src)) {
    if (isObj(out[k]) && isObj(src[k])) out[k] = deepMerge(out[k], src[k]);
    else if (src[k] !== undefined) out[k] = src[k];
  }
  return out;
}
function structuredCloneSafe(o) { return JSON.parse(JSON.stringify(o)); }
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let _uid = 1;
const uid = () => _uid++;

// ---------- Uniform grid spatial partition (bounded world) ----------
class Grid {
  constructor(w, h, cell) {
    this.cell = cell;
    this.cols = Math.ceil(w / cell) + 1;
    this.rows = Math.ceil(h / cell) + 1;
    this.cells = Array.from({ length: this.cols * this.rows }, () => []);
    this.used = [];
  }
  clear() { for (const i of this.used) this.cells[i].length = 0; this.used.length = 0; }
  idx(x, y) {
    const cx = clamp((x / this.cell) | 0, 0, this.cols - 1);
    const cy = clamp((y / this.cell) | 0, 0, this.rows - 1);
    return cy * this.cols + cx;
  }
  insert(e) { const i = this.idx(e.x, e.y); const c = this.cells[i]; if (!c.length) this.used.push(i); c.push(e); }
  query(x, y, r, out) {
    out.length = 0;
    const c0 = clamp(((x - r) / this.cell) | 0, 0, this.cols - 1), c1 = clamp(((x + r) / this.cell) | 0, 0, this.cols - 1);
    const r0 = clamp(((y - r) / this.cell) | 0, 0, this.rows - 1), r1 = clamp(((y + r) / this.cell) | 0, 0, this.rows - 1);
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
      const cell = this.cells[cy * this.cols + cx];
      for (let k = 0; k < cell.length; k++) out.push(cell[k]);
    }
    return out;
  }
}

// ---------- Simple object pool ----------
class Pool {
  constructor(factory, max) { this.factory = factory; this.free = []; this.active = []; this.max = max; }
  get() {
    if (this.active.length >= this.max) return null;
    const o = this.free.pop() || this.factory();
    o.dead = false; this.active.push(o); return o;
  }
  // compact array; dead objects return to free list
  sweep() {
    const a = this.active; let j = 0;
    for (let i = 0; i < a.length; i++) { const o = a[i]; if (o.dead) this.free.push(o); else a[j++] = o; }
    a.length = j;
  }
  clear() { for (const o of this.active) this.free.push(o); this.active.length = 0; }
}
