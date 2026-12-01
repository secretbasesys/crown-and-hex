/* ============================================================
   크라운 앤 헥스 — 소리 (WebAudio 칩튠)
   ============================================================ */
(function (C) {
  'use strict';
  const A = { enabled: true, ctx: null, master: null, bgmTimer: null, step: 0, nextTime: 0 };
  C.Audio = A;

  function ac() {
    if (!A.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      A.ctx = new AC();
      A.master = A.ctx.createGain();
      A.master.gain.value = 0.5;
      A.master.connect(A.ctx.destination);
    }
    if (A.ctx.state === 'suspended') A.ctx.resume();
    return A.ctx;
  }

  function tone(freq, dur, type, vol, when, slide) {
    if (!A.enabled) return;
    const ctx = ac(); if (!ctx) return;
    const t = when || ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(A.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, vol) {
    if (!A.enabled) return;
    const ctx = ac(); if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain(); g.gain.value = vol || 0.05;
    src.connect(g); g.connect(A.master); src.start();
  }

  const SFX = {
    click: () => tone(520, 0.05, 'square', 0.06),
    select: () => { tone(660, 0.06, 'triangle', 0.08); tone(880, 0.07, 'triangle', 0.06, A.ctx ? A.ctx.currentTime + 0.05 : 0); },
    place: () => { tone(330, 0.09, 'square', 0.1); tone(494, 0.12, 'square', 0.09, (A.ctx ? A.ctx.currentTime : 0) + 0.06); noise(0.12, 0.05); },
    error: () => { tone(180, 0.16, 'sawtooth', 0.09, null, 120); },
    coin: () => { tone(1046, 0.07, 'square', 0.07); tone(1318, 0.1, 'square', 0.06, (A.ctx ? A.ctx.currentTime : 0) + 0.05); },
    turn: () => { [523, 659, 784].forEach((f, i) => tone(f, 0.12, 'triangle', 0.07, (A.ctx ? A.ctx.currentTime : 0) + i * 0.07)); },
    season: () => { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.08, (A.ctx ? A.ctx.currentTime : 0) + i * 0.09)); },
    reward: () => { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.14, 'square', 0.06, (A.ctx ? A.ctx.currentTime : 0) + i * 0.06)); },
    win: () => { [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 0.3, 'triangle', 0.08, (A.ctx ? A.ctx.currentTime : 0) + i * 0.13)); },
    lose: () => { [392, 349, 294, 233].forEach((f, i) => tone(f, 0.28, 'triangle', 0.08, (A.ctx ? A.ctx.currentTime : 0) + i * 0.16)); },
    tier: () => {
      const t = A.ctx ? A.ctx.currentTime : 0;
      [659, 880, 1175].forEach((f, i) => tone(f, 0.16, 'square', 0.075, t + i * 0.05));
      tone(1760, 0.26, 'triangle', 0.05, t + 0.16);
    },
    tier3: () => {
      const t = A.ctx ? A.ctx.currentTime : 0;
      [784, 1046, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.22, 'triangle', 0.08, t + i * 0.06));
      noise(0.2, 0.035);
    },
    event: () => {
      const t = A.ctx ? A.ctx.currentTime : 0;
      [392, 494, 587, 784].forEach((f, i) => tone(f, 0.2, 'triangle', 0.07, t + i * 0.08));
    }
  };

  A.sfx = function (name) {
    if (!A.enabled) return;
    try { (SFX[name] || SFX.click)(); } catch (e) {}
  };

  /* 배경 음악: 잔잔한 8마디 칩튠 */
  const MEL = [523, 0, 659, 0, 784, 698, 659, 0, 587, 0, 659, 0, 523, 0, 0, 0,
    523, 0, 659, 0, 880, 784, 659, 0, 587, 659, 587, 523, 440, 0, 0, 0];
  const BASS = [131, 131, 165, 165, 196, 196, 165, 165, 147, 147, 165, 165, 131, 131, 98, 98];

  A.startBgm = function () {
    if (!A.enabled || A.bgmTimer) return;
    const ctx = ac(); if (!ctx) return;
    A.nextTime = ctx.currentTime + 0.1;
    A.step = 0;
    A.bgmTimer = setInterval(() => {
      if (!A.ctx || !A.enabled) return;
      const ahead = A.ctx.currentTime + 0.4;
      while (A.nextTime < ahead) {
        const i = A.step % 32;
        const m = MEL[i];
        if (m) tone(m, 0.22, 'triangle', 0.045, A.nextTime);
        if (i % 2 === 0) tone(BASS[(i / 2) % 16], 0.3, 'square', 0.022, A.nextTime);
        A.nextTime += 0.19;
        A.step++;
      }
    }, 120);
  };

  A.stopBgm = function () {
    if (A.bgmTimer) { clearInterval(A.bgmTimer); A.bgmTimer = null; }
  };

  A.setEnabled = function (on) {
    A.enabled = !!on;
    if (!A.enabled) A.stopBgm();
    else A.startBgm();
    C.meta.sound = A.enabled;
    C.saveMeta();
  };
})(window.CAH);
