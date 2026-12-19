'use strict';
// Shared painting helpers. All art is light-from-top-left, dark outlined, cartoon shaded.
const OUTLINE = '#1c1326';
const P = {
  grad(ctx, color, x, y, w, h, amt = 0.32) {
    const g = ctx.createLinearGradient(x - w * 0.35, y - h * 0.55, x + w * 0.3, y + h * 0.55);
    g.addColorStop(0, shade(color, amt)); g.addColorStop(0.45, color); g.addColorStop(1, shade(color, -amt));
    return g;
  },
  finish(ctx, color, bx, by, bw, bh, o) {
    o = o || {};
    ctx.fillStyle = o.flat ? color : P.grad(ctx, color, bx, by, bw, bh, o.amt);
    ctx.fill();
    if (o.line !== 0) { ctx.lineWidth = o.line || 1.6; ctx.strokeStyle = o.stroke || OUTLINE; ctx.lineJoin = 'round'; ctx.stroke(); }
  },
  ell(ctx, x, y, rx, ry, color, o) {
    ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), (o && o.rot) || 0, 0, TAU);
    P.finish(ctx, color, x, y, rx * 2, ry * 2, o);
  },
  rr(ctx, x, y, w, h, r, color, o) {
    ctx.beginPath();
    r = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    P.finish(ctx, color, x + w / 2, y + h / 2, w, h, o);
  },
  poly(ctx, pts, color, o) {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
    for (let i = 0; i < pts.length; i += 2) {
      if (i) ctx.lineTo(pts[i], pts[i + 1]);
      minx = Math.min(minx, pts[i]); maxx = Math.max(maxx, pts[i]); miny = Math.min(miny, pts[i + 1]); maxy = Math.max(maxy, pts[i + 1]);
    }
    ctx.closePath();
    P.finish(ctx, color, (minx + maxx) / 2, (miny + maxy) / 2, maxx - minx, maxy - miny, o);
  },
  // smooth closed shape through points (quadratic)
  blob(ctx, pts, color, o) {
    ctx.beginPath();
    const n = pts.length / 2;
    let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
    for (let i = 0; i < n; i++) {
      const x0 = pts[i * 2], y0 = pts[i * 2 + 1], x1 = pts[((i + 1) % n) * 2], y1 = pts[((i + 1) % n) * 2 + 1];
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      if (i === 0) ctx.moveTo(mx, my); else ctx.quadraticCurveTo(x0, y0, mx, my);
      minx = Math.min(minx, x0); maxx = Math.max(maxx, x0); miny = Math.min(miny, y0); maxy = Math.max(maxy, y0);
    }
    ctx.quadraticCurveTo(pts[0], pts[1], (pts[0] + pts[2]) / 2, (pts[1] + pts[3]) / 2);
    ctx.closePath();
    P.finish(ctx, color, (minx + maxx) / 2, (miny + maxy) / 2, maxx - minx, maxy - miny, o);
  },
  line(ctx, x0, y0, x1, y1, color, w = 2, outline = true) {
    ctx.lineCap = 'round';
    if (outline) { ctx.strokeStyle = OUTLINE; ctx.lineWidth = w + 2.4; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  },
  shadow(ctx, rx, ry, a = 0.32, x = 0, y = 0) {
    ctx.fillStyle = `rgba(10,5,20,${a})`; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
  },
  glow(ctx, x, y, r, color, a = 0.6) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, a)); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  },
  highlight(ctx, x, y, rx, ry, a = 0.55) {
    ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, -0.5, 0, TAU); ctx.fill();
  },
  eye(ctx, x, y, r, color = '#1a1020', glow) {
    if (glow) { P.glow(ctx, x, y, r * 3, glow, 0.7); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, TAU); ctx.fill(); return; }
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, r * 0.8, r, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + r * 0.25, y - r * 0.35, r * 0.35, 0, TAU); ctx.fill();
  },
};

// ---------- Sprite sheets (procedurally painted, cached frames) ----------
const ANIMS = { idle: 4, walk: 6, run: 6, attack: 4, hurt: 2, death: 6 };
const ANIM_KEYS = Object.keys(ANIMS);
class SpriteSheet {
  // painter(ctx, anim, t, frameIndex) draws centered on feet at (0,0) in logical units
  constructor(w, h, oy, painter, R = 2, anims = ANIMS) {
    this.w = w; this.h = h; this.oy = oy; this.painter = painter; this.R = R; this.anims = anims; this.built = false;
  }
  build() {
    const R = this.R, cw = Math.ceil(this.w * R), ch = Math.ceil(this.h * R);
    const keys = Object.keys(this.anims), cols = Math.max(...keys.map((k) => this.anims[k]));
    const cv = document.createElement('canvas'); cv.width = cw * cols; cv.height = ch * keys.length;
    const c = cv.getContext('2d');
    const tmp = document.createElement('canvas'); tmp.width = cw; tmp.height = ch; const tc = tmp.getContext('2d');
    this.rows = {};
    keys.forEach((k, row) => {
      const n = this.anims[k]; this.rows[k] = row;
      for (let i = 0; i < n; i++) {
        tc.setTransform(1, 0, 0, 1, 0, 0); tc.clearRect(0, 0, cw, ch);
        tc.globalAlpha = 1; tc.globalCompositeOperation = 'source-over';
        tc.translate(cw / 2, this.oy * R); tc.scale(R, R);
        try { this.painter(tc, k, i / n, i); } catch (e) { console.error('paint error', k, e); }
        if (k === 'hurt') {
          tc.setTransform(1, 0, 0, 1, 0, 0); tc.globalAlpha = 1;
          tc.globalCompositeOperation = 'source-atop'; tc.fillStyle = i === 0 ? 'rgba(255,255,255,0.75)' : 'rgba(255,90,90,0.45)';
          tc.fillRect(0, 0, cw, ch); tc.globalCompositeOperation = 'source-over';
        }
        c.drawImage(tmp, i * cw, row * ch);
      }
    });
    this.canvas = cv; this.cw = cw; this.ch = ch; this.built = true;
    return this;
  }
  frameCount(anim) { return this.anims[anim] || 1; }
  // t: animation phase (0..1 loop) ; for 'death' t is clamped
  draw(ctx, anim, t, x, y, scale = 1, flip = false, alpha = 1) {
    if (!this.built) this.build();
    if (this.rows[anim] === undefined) anim = 'idle';
    const n = this.anims[anim];
    let f = anim === 'death' ? Math.min(n - 1, Math.floor(t * n)) : Math.floor((((t % 1) + 1) % 1) * n);
    const sx = f * this.cw, sy = this.rows[anim] * this.ch;
    const dw = (this.cw / this.R) * scale, dh = (this.ch / this.R) * scale;
    const pa = ctx.globalAlpha; if (alpha !== 1) ctx.globalAlpha = pa * alpha;
    if (flip) {
      ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1);
      ctx.drawImage(this.canvas, sx, sy, this.cw, this.ch, -dw / 2, -this.oy * scale, dw, dh);
      ctx.restore();
    } else ctx.drawImage(this.canvas, sx, sy, this.cw, this.ch, x - dw / 2, y - this.oy * scale, dw, dh);
    if (alpha !== 1) ctx.globalAlpha = pa;
  }
}

// Registry of all generated art
const Art = {
  sheets: {},
  img: {},
  iconCache: {},
  sheet(key, factory) {
    let s = this.sheets[key];
    if (!s && factory) { s = this.sheets[key] = factory(); }
    if (s && !s.built) s.build();
    return s;
  },
  // static sprite helper: painter(ctx) drawn centered in w x h
  makeImg(w, h, painter, R = 2) {
    const cv = document.createElement('canvas'); cv.width = Math.ceil(w * R); cv.height = Math.ceil(h * R);
    const c = cv.getContext('2d'); c.translate(cv.width / 2, cv.height / 2); c.scale(R, R); painter(c);
    cv.lw = w; cv.lh = h; return cv;
  },
  drawImg(ctx, img, x, y, rot = 0, scale = 1, alpha = 1) {
    const w = img.lw * scale, h = img.lh * scale;
    const pa = ctx.globalAlpha; if (alpha !== 1) ctx.globalAlpha = pa * alpha;
    if (rot) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore(); }
    else ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
    if (alpha !== 1) ctx.globalAlpha = pa;
  },
};
