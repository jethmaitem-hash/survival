'use strict';
// touch buttons: icon from what the skill does (and its element), and whether it can be aimed by dragging
function abilityIcon(Ab) {
  const p = Ab.parts.find((q) => q.k !== 'buff') || Ab.parts[0], el = Ab.parts.map((q) => q.el).find(Boolean);
  if (el === 'fire') return 'burn'; if (el === 'frost' || el === 'ice') return 'freeze'; if (el === 'poison') return 'poison';
  return { nova: 'expl', rain: 'explRad', spin: 'area', zone: 'area', charge: 'speed', cone: 'burn', barrage: 'proj', snipe: 'pierce', blink: 'dashDist', chain: 'crit', mark: 'execute', summon: 'spirit', heal: 'heal', shield: 'shield', buff: 'rage' }[p.k] || 'ability';
}
function abilityAimable(Ab) { return Ab.parts.some((q) => q.at === 'aim' || ['charge', 'cone', 'barrage', 'snipe', 'blink', 'chain'].includes(q.k)); }
// =====================================================================
// HUD — drawn on the game canvas in CSS pixels. Mobile-first layout:
// TL portrait/HP/shield/level · TC wave/timer/boss · TR kills/coins/score
// bottom XP bar + weapons (+ ability slots on desktop; on touch devices the
// on-screen buttons show the cooldowns instead).
// =====================================================================
const HUD = {
  imgs: {},
  icon(key, color) {
    const k = key + '|' + (color || '');
    let im = this.imgs[k];
    if (!im) { im = new Image(); im.src = Icons.get(key, color, 48); this.imgs[k] = im; }
    return im.complete ? im : null;
  },
  font(sz, w = 700) { return `${w} ${sz}px "Trebuchet MS","Segoe UI",sans-serif`; },
  text(ctx, str, x, y, sz, color = '#fff', align = 'left', w = 700) {
    ctx.font = this.font(sz, w); ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(2, sz / 5); ctx.strokeStyle = 'rgba(8,4,14,0.85)'; ctx.lineJoin = 'round';
    ctx.strokeText(str, x, y); ctx.fillStyle = color; ctx.fillText(str, x, y);
  },
  panel(ctx, x, y, w, h, r = 8, a = 0.55) {
    ctx.fillStyle = `rgba(14,10,24,${a})`; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,150,0.18)'; ctx.lineWidth = 1; ctx.stroke();
  },
  bar(ctx, x, y, w, h, frac, c1, c2, back = 'rgba(10,6,16,0.8)') {
    ctx.fillStyle = back; ctx.beginPath(); ctx.roundRect(x - 1, y - 1, w + 2, h + 2, h / 2 + 1); ctx.fill();
    const fw = Math.max(0, Math.min(1, frac)) * w;
    if (fw > 0.5) {
      const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, c1); g.addColorStop(1, c2);
      ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y, fw, h, h / 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x + 2, y + 1, Math.max(0, fw - 4), Math.max(1, h * 0.25));
    }
  },
  draw(ctx, g, W, H) {
    const p = g.player, s = p.stats, touch = Input.st.touch;
    const small = Math.min(W, H) < 520, k = small ? 0.86 : 1;
    const pad = 10 + (window.__safeTop || 0);
    ctx.save();
    // ---------------- TOP LEFT: portrait, HP, shield, level ----------------
    const pr = 26 * k, px = 12 + pr, py = pad + pr;
    ctx.fillStyle = 'rgba(14,10,24,0.75)'; ctx.beginPath(); ctx.arc(px, py, pr + 3, 0, TAU); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.clip();
    const pg = ctx.createRadialGradient(px, py - 8, 4, px, py, pr); pg.addColorStop(0, shade(TIER_COLORS[p.cls.tier], -0.1)); pg.addColorStop(1, shade(TIER_COLORS[p.cls.tier], -0.7));
    ctx.fillStyle = pg; ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    heroSheet(g.classId).draw(ctx, 'idle', g.time, px, py + pr * 1.55, 1.25 * k);
    ctx.restore();
    ctx.strokeStyle = TIER_COLORS[p.cls.tier]; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(px, py, pr + 1.5, 0, TAU); ctx.stroke();
    // level badge
    ctx.fillStyle = '#2a1a40'; ctx.beginPath(); ctx.arc(px + pr * 0.75, py + pr * 0.75, 10 * k, 0, TAU); ctx.fill(); ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 1.5; ctx.stroke();
    this.text(ctx, '' + p.level, px + pr * 0.75, py + pr * 0.77, 10 * k, '#ffd84a', 'center');
    const tcw = small ? 84 : 130, bx = px + pr + 9, bw = Math.max(70, Math.min(190 * k, W * 0.36, W / 2 - tcw / 2 - bx - 8));
    this.text(ctx, p.cls.name, bx, pad + 6, 11 * k, TIER_COLORS[p.cls.tier]);
    // HP
    const hy = pad + 15;
    this.bar(ctx, bx, hy, bw, 12 * k, p.hp / s.maxHp, '#ff5a5a', '#b01828');
    if (p.shield > 0) { ctx.globalAlpha = 0.9; this.bar(ctx, bx, hy, bw, 5 * k, p.shield / Math.max(1, s.maxHp), '#a0e8ff', '#3aa0e0', 'rgba(0,0,0,0)'); ctx.globalAlpha = 1; }
    this.text(ctx, `${Math.ceil(p.hp)} / ${Math.ceil(s.maxHp)}`, bx + bw / 2, hy + 6.5 * k, 9 * k, '#fff', 'center');
    // shield bar
    const sy = hy + 16 * k;
    if (s.maxShield > 0 || p.shield > 0) {
      this.bar(ctx, bx, sy, bw * 0.75, 6 * k, p.shield / Math.max(1, Math.max(s.maxShield, p.shield)), '#c0f0ff', '#3a90d0');
      this.text(ctx, `Shield ${Math.ceil(p.shield)}`, bx + bw * 0.75 + 5, sy + 3, 8 * k, '#a0e0ff');
    }
    // buffs
    let fx = bx, fy = sy + 16 * k;
    for (const b of p.buffs) {
      if (!b.icon && !b.name) continue;
      const im = this.icon(b.icon || 'ability', b.color);
      if (im) ctx.drawImage(im, fx, fy - 9, 18, 18);
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(fx, fy + 10, 18, 3); ctx.fillStyle = b.color || '#ffd84a'; ctx.fillRect(fx, fy + 10, 18 * clamp(b.t / b.max, 0, 1), 3);
      fx += 22;
    }
    // ---------------- TOP RIGHT: kills, coins, score ----------------
    const rx = W - 12 - (touch ? 50 : 0);
    const rowH = 17 * k;
    const trw = small ? 78 : 104; this.panel(ctx, rx - trw, pad - 4, trw, rowH * 3 + 8);
    const rows = [['skull', fmt(g.kills), '#ffb0a0'], ['coin', fmt(g.coins), '#ffd84a'], ['trophy', fmt(g.score), '#c0e0ff']];
    rows.forEach((r, i) => {
      const y = pad + 4 + rowH * i + rowH / 2 - 2;
      if (r[0] === 'coin') { const im = PickupArt.imgs.coin[0]; ctx.drawImage(im, rx - trw + 6, y - 7, 14, 14); }
      else { const im = this.icon(r[0], r[2]); if (im) ctx.drawImage(im, rx - trw + 4, y - 8, 16, 16); }
      this.text(ctx, r[1], rx - 6, y, 12 * k, r[2], 'right');
    });
    // combo
    if (p.combo >= 10) {
      const cy = pad + rowH * 3 + 22;
      this.text(ctx, `${p.combo} COMBO`, rx - 4, cy, (13 + Math.min(8, p.combo / 40)) * k, p.combo >= 100 ? '#ff5050' : p.combo >= 50 ? '#ffa040' : '#ffe080', 'right');
    }
    // minimap
    if (!g.settings.hideMinimap) this.minimap(ctx, g, rx - (small ? 64 : 84), pad + rowH * 3 + 34 + (p.combo >= 10 ? 6 : 0), small ? 64 : 84);
    // ---------------- TOP CENTER: wave, timer, boss ----------------
    const info = g.waveInfo();
    const cx = W / 2;
    this.panel(ctx, cx - tcw / 2, pad - 4, tcw, 40 * k);
    this.text(ctx, info.label, cx, pad + 7 * k, 14 * k, '#ffd84a', 'center');
    this.text(ctx, info.time, cx, pad + 24 * k, 12 * k, info.time === 'BOSS' ? '#ff6060' : '#ffffff', 'center');
    let ty = pad + 44 * k;
    const thr = g.threat && g.threat.hp >= 1.3 ? `Horde adapts ×${g.threat.hp < 10 ? g.threat.hp.toFixed(1) : Math.round(g.threat.hp)}` : '';
    if (g.activeDiffMods.length || thr) { this.text(ctx, g.activeDiffMods.map((id) => DIFFICULTY_MODS.find((m) => m.id === id).name).concat(thr ? [thr] : []).join(' · '), cx, ty, 8.5 * k, '#ff9070', 'center'); ty += 12; }
    if (info.step !== undefined) {
      // tower: where you are, and the one thing to do next
      this.text(ctx, [info.place, info.theme && info.theme.name].filter(Boolean).join(' · '), cx, ty, 9 * k, info.theme ? info.theme.color : '#ffc0a0', 'center'); ty += 13;
      if (info.step) { this.text(ctx, info.step, cx, ty, 10 * k, '#fff4c8', 'center'); ty += 14; }
    } else if (info.theme || info.goal) { this.text(ctx, [info.theme && info.theme.name, info.goal].filter(Boolean).join(' · '), cx, ty, 9 * k, info.theme ? info.theme.color : '#ffc0a0', 'center'); ty += 13; }
    const at = g.ascTrialHud();
    if (at) { this.text(ctx, `✦ ${at.name} · ${at.prog}`, cx, ty, 9 * k, '#ffd84a', 'center'); ty += 13; }
    const th = g.trialHud();
    if (th) {
      const tw = Math.min(W - 30, 250), tx = cx - tw / 2, h = 34 * k;
      this.panel(ctx, tx, ty - 2, tw, h, 8, 0.7);
      ctx.strokeStyle = th.color; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(tx, ty - 2, tw, h, 8); ctx.stroke();
      this.text(ctx, 'TRIAL · ' + th.name, tx + 8, ty + 8 * k, 10.5 * k, th.color);
      this.text(ctx, Math.ceil(th.time) + 's', tx + tw - 8, ty + 8 * k, 10 * k, th.time < 6 ? '#ff6060' : '#ffffff', 'right');
      this.bar(ctx, tx + 8, ty + 18 * k, tw - 16, 7 * k, th.frac, th.color, shade(th.color, -0.5));
      this.text(ctx, th.prog, cx, ty + 21.5 * k, 8 * k, '#fff', 'center');
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(tx + 8, ty + h - 6, (tw - 16) * clamp(th.tfrac, 0, 1), 2);
      ty += h + 6;
    }
    if (g.bossWarn) {
      const a = 0.6 + 0.4 * Math.sin(g.time * 14);
      ctx.globalAlpha = a;
      this.text(ctx, '⚠ BOSS INCOMING ⚠', cx, ty + 12, 18 * k, '#ff3030', 'center', 900);
      ctx.globalAlpha = 1;
      this.text(ctx, `${g.bossWarn.name} — ${Math.ceil(g.bossWarn.t)}`, cx, ty + 32, 12 * k, '#ffb0a0', 'center');
    }
    if (g.boss) this.bossBar(ctx, g, g.boss, cx, ty + 8, Math.min(W - 40, 460));
    // ---------------- notifications (left) ----------------
    let ny = pad + pr * 2 + 26;
    for (const n of g.notifications) {
      const a = clamp(n.t / 0.5, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = this.font(11 * k); const tw = Math.min(ctx.measureText(n.text).width, W * 0.62);
      this.panel(ctx, 8, ny - 9, tw + (n.icon ? 30 : 14), 19, 6, 0.6);
      let tx = 15;
      if (n.icon) { const im = this.icon(n.icon, n.color); if (im) ctx.drawImage(im, 12, ny - 8, 16, 16); tx = 32; }
      ctx.save(); ctx.beginPath(); ctx.rect(0, ny - 12, tw + tx + 4, 24); ctx.clip();
      this.text(ctx, n.text, tx, ny + 1, 11 * k, n.color);
      ctx.restore();
      ctx.globalAlpha = 1; ny += 22;
      n.t -= 1 / 60 * (g.paused ? 0 : 1);
    }
    g.notifications = g.notifications.filter((n) => n.t > 0);
    // ---------------- banners (center) ----------------
    const bn = g.bossCard ? null : g.banners[0];
    if (bn) {
      const t = bn.dur - bn.t, a = Math.min(1, t * 4, bn.t * 2.5), sc = 1 + Math.max(0, 0.25 - t) * 1.5;
      ctx.globalAlpha = a;
      const by = H * 0.3;
      const gr = ctx.createLinearGradient(0, by - 30, 0, by + 30); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, by - 34, W, 72);
      ctx.save(); ctx.translate(cx, by); ctx.scale(sc, sc);
      const tsz = Math.min(34, W / Math.max(8, bn.title.length) * 1.5) * k;
      this.text(ctx, bn.title, 0, -4, tsz, bn.color, 'center', 900);
      if (bn.sub) { const ssz = Math.min(13, W / Math.max(10, bn.sub.length) * 1.8) * k; this.text(ctx, bn.sub, 0, tsz * 0.5 + 8, ssz, '#f0e6d0', 'center', 600); }
      ctx.restore(); ctx.globalAlpha = 1;
      if (!g.paused) bn.t -= 1 / 60;
      if (bn.t <= 0) g.banners.shift();
    }
    // ---------------- BOTTOM: XP bar, weapons, abilities ----------------
    const xpH = 8 * k, xpY = H - xpH - 4 - (window.__safeBottom || 0);
    this.bar(ctx, 6, xpY, W - 12, xpH, p.xp / p.xpNext, '#8af0ff', '#2a7ad8');
    this.text(ctx, `LV ${p.level}`, 12, xpY - 8, 10 * k, '#a0e8ff');
    const ah = g.ascendHint();
    if (ah) { ctx.globalAlpha = 0.75 + 0.25 * Math.sin(g.time * 3); this.text(ctx, ah, 52 * k, xpY - 8, 9.5 * k, '#ffd84a'); ctx.globalAlpha = 1; }
    // weapons row (class attack + armory guns)
    const ws = 30 * k, wy = xpY - 14 - ws;
    const list = [{ key: 'cw:' + g.classId, color: TIER_COLORS[p.cls.tier], lvl: '', name: p.attack.name }].concat(p.armory.map((w) => ({ key: 'w:' + w.id, color: RARITY[w.rarity].color, lvl: w.level >= MAX_WEAPON_LEVEL ? 'MAX' : 'L' + w.level, evo: w.evolved })));
    const totalW = list.length * (ws + 4);
    let wx = touch ? 10 : cx - 150 - totalW;
    if (!touch && wx < 10) wx = 10;
    for (const it of list) {
      this.panel(ctx, wx, wy, ws, ws, 6, 0.6);
      const im = this.icon(it.key, it.color); if (im) ctx.drawImage(im, wx + 2, wy + 2, ws - 4, ws - 4);
      if (it.evo) { ctx.strokeStyle = '#ffb040'; ctx.lineWidth = 2; ctx.strokeRect(wx + 1, wy + 1, ws - 2, ws - 2); }
      if (it.lvl) this.text(ctx, it.lvl, wx + ws - 2, wy + ws - 4, 8 * k, '#fff', 'right');
      wx += ws + 4;
    }
    if (!touch) this.abilityBar(ctx, g, cx, wy - 6, ws + 12);
    this.comboChain(ctx, g, cx, wy - (touch ? 150 : ws + 34));
    // FPS
    if (g.settings.showFps) this.text(ctx, `${Math.round(App.fps || 0)} FPS · ${g.enemies.length} foes`, W / 2, H - 28 - xpH, 9, '#80ff80', 'center');
    // off-screen boss arrow
    if (g.boss && !g.inView(g.boss.x, g.boss.y, -20)) this.offArrow(ctx, g, g.boss, W, H, '#ff3030');
    if (g.gate && !g.inView(g.gate.x, g.gate.y, -20)) this.offArrow(ctx, g, g.gate, W, H, g.gate.color);
    if (g.captain && !g.captain.dead && !g.inView(g.captain.x, g.captain.y, -20)) this.offArrow(ctx, g, g.captain, W, H, '#ffb040');
    // the sealed stairway is always pointed at (dim), so you know which way the floor leads
    if (g.journey && !g.gate && g.stairPos && !g.floorCleared && !g.boss && !g.inView(g.stairPos.x, g.stairPos.y, -20)) { ctx.globalAlpha = 0.45; this.offArrow(ctx, g, g.stairPos, W, H, '#c8c0e0'); ctx.globalAlpha = 1; }
    // nobody in sight but the quota is not met: point at the nearest foes
    if (g.journey && !g.floorCleared && !g.boss && !(g.captain && !g.captain.dead)) {
      if ((g._seekT = (g._seekT || 0) + 1) % 20 === 0) { const n = g.nearestEnemy(g.player.x, g.player.y, 4000); g._seek = n && !g.inView(n.x, n.y, 40) ? n : null; }
      if (g._seek && !g._seek.dead) { ctx.globalAlpha = 0.7; this.offArrow(ctx, g, g._seek, W, H, '#ff7060'); ctx.globalAlpha = 1; }
    }
    const tt = g.trialTarget();
    if (tt && !g.inView(tt.x, tt.y, -20)) this.offArrow(ctx, g, tt, W, H, g.trial ? TRIALS[g.trial.type].color : '#ffd84a');
    ctx.restore();
    if (touch) this.syncTouch(g);
  },
  // Combo Arts chain: five pips, full = OVERDRIVE (combos.js)
  comboChain(ctx, g, cx, y) {
    const C = g.player.cmb; if (!C || C.chain <= 0) return;
    ctx.save(); ctx.textAlign = 'center'; ctx.font = '800 12px "Trebuchet MS",sans-serif';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.strokeText('COMBO', cx, y - 9); ctx.fillStyle = '#ffd84a'; ctx.fillText('COMBO', cx, y - 9);
    for (let i = 0; i < COMBO_CHAIN_MAX; i++) { ctx.beginPath(); ctx.arc(cx + (i - 2) * 16, y + 2, 5, 0, TAU); ctx.fillStyle = i < C.chain ? '#ffd84a' : 'rgba(255,255,255,0.18)'; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.restore();
  },
  abilityBar(ctx, g, cx, by, sz) {
    const p = g.player, s = p.stats, Ab = ABILITIES[g.abilityId(false)], Ul = ABILITIES[g.abilityId(true)];
    const slots = [
      { key: 'dash', label: 'SPACE', frac: p.dashCd > 0 ? p.dashCd / s.dashCd : 0, color: '#80d0ff', name: 'Dash', cd: p.dashCd },
      { key: 'ability', label: 'E', frac: p.abilityCd > 0 ? p.abilityCd / (Ab.cd * (1 - s.abilityCdr)) : 0, color: Ab.color, name: Ab.name, cd: p.abilityCd },
      { key: 'ult', label: 'Q', frac: 1 - p.ult / 100, color: Ul.color, name: Ul.name, ult: true },
    ];
    let x = cx - (slots.length * (sz + 8)) / 2;
    for (const sl of slots) {
      const y = by - sz;
      const ready = sl.frac <= 0.001;
      this.panel(ctx, x, y, sz, sz, 10, 0.7);
      const im = this.icon(sl.key, sl.color); if (im) ctx.drawImage(im, x + 4, y + 4, sz - 8, sz - 8);
      if (!ready) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.moveTo(x + sz / 2, y + sz / 2); ctx.arc(x + sz / 2, y + sz / 2, sz * 0.72, -Math.PI / 2, -Math.PI / 2 + TAU * sl.frac); ctx.closePath();
        ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, sz, sz, 10); ctx.clip(); ctx.fill(); ctx.restore();
        this.text(ctx, sl.ult ? Math.floor(g.player.ult) + '%' : sl.cd.toFixed(1), x + sz / 2, y + sz / 2, 12, '#fff', 'center');
      } else if (sl.ult) {
        ctx.strokeStyle = `rgba(255,220,80,${0.6 + 0.4 * Math.sin(g.time * 8)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x - 1, y - 1, sz + 2, sz + 2, 11); ctx.stroke();
      }
      this.text(ctx, sl.label, x + sz / 2, y - 7, 9, '#ffd84a', 'center');
      x += sz + 8;
    }
  },
  bossBar(ctx, g, b, cx, y, w) {
    const x = cx - w / 2;
    this.text(ctx, b.name.toUpperCase() + (b.phase > 1 ? `  · PHASE ${b.phase}` : ''), cx, y + 2, 12, b.evo ? '#d090ff' : '#ff8070', 'center', 900);
    this.bar(ctx, x, y + 11, w, 11, b.hp / b.maxHp, b.evo ? '#d070ff' : '#ff4040', b.evo ? '#6020a0' : '#901010');
    // phase markers
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; for (const f of [0.6, 0.25]) ctx.fillRect(x + w * f - 1, y + 10, 2, 13);
    if (b.stance > 0) this.text(ctx, 'STONE STANCE — damage reduced', cx, y + 32, 9, '#a0d8ff', 'center');
    else if (b.warded) this.text(ctx, `WARDED — destroy ${b.wardCrystals.length} crystal${b.wardCrystals.length > 1 ? 's' : ''}`, cx, y + 32, 10, '#80c0ff', 'center', 900);
  },
  minimap(ctx, g, x, y, size) {
    const sc = size / g.W;
    ctx.fillStyle = 'rgba(14,10,24,0.55)'; ctx.beginPath(); ctx.roundRect(x, y, size, size, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,150,0.25)'; ctx.lineWidth = 1; ctx.stroke();
    const v = g._view; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.strokeRect(x + v.x0 * sc, y + v.y0 * sc, (v.x1 - v.x0) * sc, (v.y1 - v.y0) * sc);
    ctx.fillStyle = '#ff5050';
    let n = 0;
    for (const e of g.enemies) { if (e.boss || n++ > 160) continue; ctx.fillRect(x + e.x * sc - 0.75, y + e.y * sc - 0.75, e.elite ? 2.5 : 1.5, e.elite ? 2.5 : 1.5); }
    for (const k of g.pickups) if (k.type.endsWith('chest') || k.type === 'item') { ctx.fillStyle = '#ffd84a'; ctx.fillRect(x + k.x * sc - 1.5, y + k.y * sc - 1.5, 3, 3); }
    if (g.gate) { ctx.fillStyle = g.gate.color; ctx.fillRect(x + g.gate.x * sc - 3, y + g.gate.y * sc - 3, 6, 6); }
    else if (g.stairPos && g.journey && !g.floorCleared) { ctx.strokeStyle = '#d8d0f0'; ctx.lineWidth = 1.5; ctx.strokeRect(x + g.stairPos.x * sc - 3, y + g.stairPos.y * sc - 3, 6, 6); }
    if (g.captain && !g.captain.dead) { ctx.fillStyle = '#ffb040'; ctx.beginPath(); ctx.arc(x + g.captain.x * sc, y + g.captain.y * sc, 3, 0, TAU); ctx.fill(); }
    const tt = g.trialTarget(); if (tt) { ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(x + tt.x * sc, y + tt.y * sc, 3, 0, TAU); ctx.fill(); }
    if (g.boss) { ctx.fillStyle = '#ff2020'; ctx.beginPath(); ctx.arc(x + g.boss.x * sc, y + g.boss.y * sc, 3.5, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#60ff90'; ctx.beginPath(); ctx.arc(x + g.player.x * sc, y + g.player.y * sc, 2.5, 0, TAU); ctx.fill();
  },
  offArrow(ctx, g, e, W, H, color) {
    const z = g.cam.zoom, sx = (e.x - g.cam.x) * z + W / 2, sy = (e.y - g.cam.y) * z + H / 2;
    const a = Math.atan2(sy - H / 2, sx - W / 2), m = 40;
    const x = clamp(W / 2 + Math.cos(a) * W, m, W - m), y = clamp(H / 2 + Math.sin(a) * H, m + 60, H - m - 60);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = color; ctx.globalAlpha = 0.7 + 0.3 * Math.sin(g.time * 8);
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -9); ctx.lineTo(-4, 0); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
    ctx.restore();
  },
  // update on-screen touch buttons (cooldown sweep + ready glow)
  _last: {},
  syncTouch(g) {
    const p = g.player, s = p.stats, Ab = ABILITIES[g.abilityId(false)];
    const set = (id, frac, label, ready) => {
      const key = Math.round(frac * 40) + '|' + label + '|' + ready;
      if (this._last[id] === key) return; this._last[id] = key;
      const el = document.getElementById(id); if (!el) return;
      el.style.setProperty('--cd', (frac * 100).toFixed(1) + '%');
      el.classList.toggle('ready', ready);
      const lb = el.querySelector('.cd'); if (lb) lb.textContent = label;
    };
    set('tb-dash', p.dashCd > 0 ? p.dashCd / s.dashCd : 0, p.dashCd > 0 ? p.dashCd.toFixed(1) : '', p.dashCd <= 0);
    const acd = Ab.cd * (1 - s.abilityCdr);
    set('tb-ability', p.abilityCd > 0 ? p.abilityCd / acd : 0, p.abilityCd > 0 ? Math.ceil(p.abilityCd) + '' : '', p.abilityCd <= 0);
    set('tb-ult', 1 - p.ult / 100, p.ult < 100 ? Math.floor(p.ult) + '%' : '', p.ult >= 100);
    // a light buzz + flash the moment the skill / ultimate comes back
    const rdy = [p.abilityCd <= 0, p.ult >= 100];
    if (this._rdy) for (const i of [0, 1]) if (rdy[i] && !this._rdy[i]) { Input.haptic(i ? [15, 30, 15] : 12); const el = document.getElementById(i ? 'tb-ult' : 'tb-ability'); if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } }
    this._rdy = rdy;
  },
  // set icons on touch buttons for the current class
  updateTargetBtn() {
    const el = document.getElementById('tb-target'); if (!el) return;
    const s = Save.data.settings, k = s.autoAim === false ? 'off' : (s.targetPri || 'smart'), M = TARGET_MODES[k];
    el.querySelector('.tg-m').textContent = M.short; el.style.setProperty('--tg', M.color); el.classList.toggle('off', k === 'off');
  },
  setupTouch(g) {
    const p = g.player, Ab = ABILITIES[g.abilityId(false)], Ul = ABILITIES[g.abilityId(true)];
    const put = (id, key, color) => { const el = document.getElementById(id); if (!el) return; const ic = el.querySelector('.ic'); if (ic) ic.style.backgroundImage = `url(${Icons.get(key, color, 48)})`; };
    put('tb-ability', abilityIcon(Ab), Ab.color); put('tb-ult', abilityIcon(Ul), Ul.color); put('tb-dash', 'dash', '#80d0ff');
    put('tb-attack', 'cw:' + g.classId, TIER_COLORS[p.cls.tier]);
    // the class's own skill names on the buttons
    const nm = (id, txt) => { const el = document.getElementById(id); const b = el && el.querySelector('.nm'); if (b) b.textContent = txt; };
    nm('tb-ability', Ab.name); nm('tb-ult', Ul.name);
    this.updateTargetBtn();
    Input.st.aimable = { KeyE: abilityAimable(Ab), KeyQ: abilityAimable(Ul) };
    Input.st.canCast = (code) => code === 'KeyE' ? g.player.abilityCd <= 0 : code === 'KeyQ' ? g.player.ult >= 100 : code === 'Space' ? g.player.dashCd <= 0 : true;
    this._last = {}; this._rdy = null;
  },
};
