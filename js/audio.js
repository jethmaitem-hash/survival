'use strict';
// Procedural Web Audio: all SFX and music are synthesized (no external files needed).
const AudioSys = (() => {
  let ctx = null, master, sfxGain, musGain, noiseBuf;
  const last = {};
  let vol = { master: 0.8, sfx: 0.7, music: 0.5 };
  let track = null, nextNote = 0, step = 0, timer = null;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.connect(ctx.destination);
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
      comp.connect(master);
      sfxGain = ctx.createGain(); sfxGain.connect(comp);
      musGain = ctx.createGain(); musGain.connect(comp);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      apply();
      timer = setInterval(schedule, 50);
    } catch (e) { console.warn('Audio unavailable', e); ctx = null; }
  }
  function apply() {
    if (!ctx) return;
    master.gain.value = vol.master; sfxGain.gain.value = vol.sfx * 0.6; musGain.gain.value = vol.music * 0.35;
  }
  function setVolumes(v) { vol = { ...vol, ...v }; apply(); }

  function env(g, t, a, d, peak) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function tone(type, f0, f1, dur, peak, dest, t = ctx.currentTime, attack = 0.005) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    env(g, t, attack, dur, peak); o.connect(g); g.connect(dest || sfxGain);
    o.start(t); o.stop(t + attack + dur + 0.05);
  }
  function noise(dur, peak, ftype, f0, f1, dest, t = ctx.currentTime, q = 1) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = ftype; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = ctx.createGain(); env(g, t, 0.004, dur, peak);
    s.connect(f); f.connect(g); g.connect(dest || sfxGain); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  const SFX = {
    swing: () => noise(0.13, 0.35, 'bandpass', 2500, 700, null, undefined, 1.5),
    heavy: () => { noise(0.25, 0.5, 'lowpass', 1200, 200); tone('sine', 130, 50, 0.2, 0.5); },
    bow: () => { tone('triangle', 900, 300, 0.08, 0.25); noise(0.08, 0.2, 'highpass', 3000, 2000); },
    magic: () => { tone('sine', 700, 1300, 0.15, 0.2); tone('triangle', 1050, 1800, 0.12, 0.1); },
    dagger: () => noise(0.06, 0.3, 'highpass', 4000, 2500),
    gun: () => { noise(0.07, 0.4, 'bandpass', 1800, 400, null, undefined, 0.8); tone('square', 220, 80, 0.05, 0.12); },
    shotgun: () => { noise(0.2, 0.6, 'lowpass', 2500, 300); tone('sine', 90, 40, 0.15, 0.4); },
    sniper: () => { noise(0.3, 0.6, 'bandpass', 3000, 300, null, undefined, 0.6); tone('sine', 180, 40, 0.3, 0.5); },
    rocket: () => { noise(0.35, 0.35, 'bandpass', 600, 2000, null, undefined, 2); },
    flame: () => noise(0.12, 0.12, 'lowpass', 900, 500),
    laser: () => { tone('sawtooth', 1400, 300, 0.12, 0.12); tone('sine', 2200, 600, 0.1, 0.1); },
    grenade: () => tone('triangle', 400, 200, 0.1, 0.2),
    hit: () => noise(0.05, 0.25, 'bandpass', 1500 + Math.random() * 800, 600, null, undefined, 2),
    crit: () => { noise(0.07, 0.35, 'bandpass', 3000, 900, null, undefined, 2); tone('square', 1500, 700, 0.06, 0.08); },
    block: () => { tone('square', 1800, 1700, 0.05, 0.12); tone('triangle', 2600, 2400, 0.12, 0.1); },
    kill: () => { tone('triangle', 300 + Math.random() * 120, 70, 0.12, 0.22); noise(0.08, 0.15, 'lowpass', 1500, 300); },
    splat: () => { noise(0.15, 0.3, 'lowpass', 900, 150); tone('sine', 200, 60, 0.12, 0.3); },
    explode: () => { noise(0.6, 0.8, 'lowpass', 2400, 60); tone('sine', 110, 30, 0.5, 0.7); },
    smallboom: () => { noise(0.3, 0.45, 'lowpass', 2000, 100); tone('sine', 150, 40, 0.25, 0.4); },
    xp: (p = 1) => tone('sine', 900 * p, 1400 * p, 0.07, 0.12),
    coin: () => { tone('square', 1300, 1300, 0.05, 0.08); tone('square', 1950, 1950, 0.12, 0.08, null, ctx.currentTime + 0.05); },
    pickup: () => { tone('triangle', 500, 1200, 0.18, 0.25); },
    levelup: () => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.22, 0.25, null, ctx.currentTime + i * 0.08)),
    hurt: () => { tone('sawtooth', 220, 90, 0.18, 0.35); noise(0.12, 0.25, 'lowpass', 1200, 300); },
    dash: () => noise(0.2, 0.3, 'bandpass', 600, 2400, null, undefined, 1),
    ability: () => { tone('sawtooth', 200, 800, 0.3, 0.2); noise(0.35, 0.3, 'bandpass', 500, 3000); },
    ultimate: () => { tone('sawtooth', 110, 440, 0.6, 0.3); tone('square', 220, 880, 0.6, 0.12); noise(0.8, 0.4, 'lowpass', 300, 3000); },
    thunder: () => { noise(0.5, 0.6, 'lowpass', 4000, 100); tone('square', 80, 30, 0.4, 0.3); },
    freeze: () => { tone('sine', 2000, 3200, 0.2, 0.12); noise(0.2, 0.15, 'highpass', 6000, 4000); },
    enemyShot: () => tone('triangle', 500, 250, 0.1, 0.12),
    enemyMagic: () => tone('sine', 400, 800, 0.15, 0.12),
    roar: () => { tone('sawtooth', 120, 50, 1.0, 0.5); noise(1.0, 0.4, 'lowpass', 700, 100); },
    warning: () => { for (let i = 0; i < 3; i++) { tone('square', 440, 440, 0.25, 0.15, null, ctx.currentTime + i * 0.5); tone('square', 330, 330, 0.25, 0.15, null, ctx.currentTime + i * 0.5 + 0.25); } },
    slam: () => { noise(0.5, 0.8, 'lowpass', 600, 40); tone('sine', 70, 25, 0.5, 0.8); },
    chest: () => [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, f, 0.3, 0.2, null, ctx.currentTime + i * 0.07)),
    evolve: () => { [262, 330, 392, 523, 659, 784, 1047].forEach((f, i) => tone('sawtooth', f, f, 0.5, 0.12, null, ctx.currentTime + i * 0.12)); noise(1.5, 0.3, 'bandpass', 200, 5000); },
    gameover: () => [392, 330, 262, 196].forEach((f, i) => tone('triangle', f, f * 0.98, 0.5, 0.25, null, ctx.currentTime + i * 0.3)),
    click: () => tone('triangle', 800, 600, 0.04, 0.15),
    deny: () => tone('square', 200, 150, 0.12, 0.12),
    buy: () => { tone('square', 900, 900, 0.05, 0.08); tone('square', 1350, 1350, 0.1, 0.08, null, ctx.currentTime + 0.06); },
  };
  function play(name, arg) {
    if (!ctx || vol.sfx <= 0) return;
    const now = ctx.currentTime;
    if (last[name] && now - last[name] < 0.035) return; // throttle spam
    last[name] = now;
    try { SFX[name] && SFX[name](arg); } catch (e) { /* ignore audio errors */ }
  }

  // ----- Music: lightweight step sequencer -----
  const TRACKS = {
    menu: { bpm: 76, root: 57, prog: [[0, 3, 7], [-4, 0, 3], [-7, -3, 0], [-2, 2, 5]], arp: true, drums: false, wave: 'triangle' },
    battle: { bpm: 128, root: 50, prog: [[0, 3, 7], [0, 3, 7], [-2, 2, 5], [-4, 0, 3]], arp: true, drums: true, wave: 'sawtooth' },
    boss: { bpm: 148, root: 45, prog: [[0, 3, 6], [0, 3, 7], [1, 4, 8], [-1, 3, 6]], arp: true, drums: true, wave: 'square', heavy: true },
  };
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function setMusic(name) {
    if (!ctx) return;
    if (track === name) return;
    track = name; step = 0; nextNote = ctx.currentTime + 0.1;
  }
  function schedule() {
    if (!ctx || !track || vol.music <= 0) return;
    const T = TRACKS[track]; const spb = 60 / T.bpm / 4;
    while (nextNote < ctx.currentTime + 0.25) {
      const bar = Math.floor(step / 16) % T.prog.length, s = step % 16, ch = T.prog[bar];
      const t = nextNote;
      if (s === 0) ch.forEach((iv) => tone(T.wave === 'square' ? 'triangle' : 'sine', mtof(T.root + 12 + iv), mtof(T.root + 12 + iv), spb * 15, 0.05, musGain, t, 0.25));
      if (s % 4 === 0 || (T.heavy && s % 2 === 0)) tone(T.wave, mtof(T.root - 12 + ch[0]), mtof(T.root - 12 + ch[0]), spb * 1.6, 0.12, musGain, t);
      if (T.arp && s % 2 === 0) {
        const n = ch[(s / 2) % 3] + 24 + (s % 8 === 6 ? 12 : 0);
        tone('triangle', mtof(T.root + n), mtof(T.root + n), spb * 1.4, track === 'menu' ? 0.04 : 0.05, musGain, t);
      }
      if (T.drums) {
        if (s % 4 === 0) tone('sine', 120, 40, 0.12, 0.35, musGain, t);
        if (s % 8 === 4) noise(0.12, 0.18, 'bandpass', 1800, 900, musGain, t);
        if (s % 2 === 1) noise(0.03, 0.06, 'highpass', 7000, 6000, musGain, t);
      }
      nextNote += spb; step++;
    }
  }
  return { init, play, setMusic, setVolumes, get ready() { return !!ctx; } };
})();
