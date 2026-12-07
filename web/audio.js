// Galactic Bloons - Procedural Web Audio SFX & Synth Music Engine
(function () {
  let ctx = null;
  let compressor = null;
  let sfxGain = null;
  let musicGain = null;
  let noiseBuf = null;

  let sfxEnabled = true;
  let musicEnabled = true;
  let bossMode = false;
  let musicTimer = null;
  let stepIdx = 0;

  const lastPlayed = Object.create(null);
  const THROTTLE_MS = {
    pop: 42,
    crit: 65,
    laser: 65,
    arrow: 65,
    flame: 70,
    fireball: 85,
    ice: 85,
    zap: 85,
    arcane: 85,
    railgun: 90,
    coin: 48,
    heal: 180
  };

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      ctx = new AudioCtor();
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.14;
      compressor.connect(ctx.destination);

      sfxGain = ctx.createGain();
      sfxGain.gain.value = sfxEnabled ? 0.52 : 0;
      sfxGain.connect(compressor);

      musicGain = ctx.createGain();
      musicGain.gain.value = musicEnabled ? 0.11 : 0;
      musicGain.connect(compressor);

      // Pre-build reusable 0.4s white noise buffer
      const len = Math.floor(ctx.sampleRate * 0.4);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  function unlock() {
    const c = ensureContext();
    if (!c) return;
    if (c.state === "suspended") {
      try { c.resume(); } catch (e) {}
    }
    if (musicEnabled && !musicTimer) startMusic();
  }

  function tone(freqStart, freqEnd, dur, type, vol, delay = 0, targetGain = sfxGain) {
    if (!ctx || !targetGain) return;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(Math.max(30, freqStart), t0);
    if (freqEnd && freqEnd !== freqStart) {
      o.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.015, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(targetGain);
    o.start(t0);
    o.stop(t0 + dur + 0.01);
  }

  function noise(dur, filterFreqStart, filterFreqEnd, vol, filterType = "lowpass", delay = 0) {
    if (!ctx || !noiseBuf || !sfxGain) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(filterFreqStart, t0);
    if (filterFreqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(40, filterFreqEnd), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(sfxGain);
    src.start(t0);
    src.stop(t0 + dur + 0.01);
  }

  function play(type, opts = {}) {
    if (!sfxEnabled) return;
    const c = ensureContext();
    if (!c) return;
    if (c.state === "suspended") {
      try { c.resume(); } catch (e) {}
    }

    const nowMs = performance.now();
    const minGap = THROTTLE_MS[type] || 0;
    if (minGap > 0 && lastPlayed[type] && nowMs - lastPlayed[type] < minGap) return;
    lastPlayed[type] = nowMs;

    switch (type) {
      case "pop": {
        const comboBoost = Math.min(280, (opts.combo || 0) * 6);
        tone(560 + comboBoost, 190, 0.075, "sine", 0.26);
        break;
      }
      case "crit":
        tone(880, 1480, 0.08, "triangle", 0.22);
        tone(1320, 660, 0.09, "sine", 0.16, 0.03);
        break;
      case "laser":
        tone(920, 420, 0.065, "square", 0.08);
        break;
      case "arrow":
        noise(0.06, 2600, 900, 0.12, "bandpass");
        tone(340, 210, 0.05, "triangle", 0.09);
        break;
      case "fireball":
        noise(0.14, 700, 180, 0.14, "lowpass");
        tone(220, 95, 0.12, "sawtooth", 0.09);
        break;
      case "flame":
        noise(0.08, 1200, 450, 0.08, "bandpass");
        break;
      case "explosion":
        noise(0.32, 480, 55, 0.34, "lowpass");
        tone(120, 38, 0.28, "triangle", 0.24);
        break;
      case "ice":
        tone(1450, 2100, 0.09, "sine", 0.11);
        tone(1900, 1200, 0.1, "triangle", 0.08, 0.02);
        break;
      case "zap":
        tone(680, 240, 0.08, "sawtooth", 0.11);
        tone(1120, 420, 0.06, "square", 0.07, 0.02);
        break;
      case "arcane":
        tone(520, 980, 0.11, "sine", 0.13);
        tone(780, 1320, 0.12, "triangle", 0.09, 0.03);
        break;
      case "railgun":
        tone(1600, 220, 0.16, "sawtooth", 0.15);
        noise(0.14, 3400, 400, 0.14, "highpass");
        break;
      case "coin":
        tone(987, 1318, 0.08, "sine", 0.18);
        tone(1318, 1568, 0.11, "sine", 0.15, 0.055);
        break;
      case "heal":
        tone(523, 659, 0.12, "sine", 0.12);
        tone(659, 784, 0.14, "sine", 0.1, 0.06);
        break;
      case "place":
        tone(330, 520, 0.08, "triangle", 0.2);
        tone(520, 660, 0.09, "sine", 0.16, 0.045);
        break;
      case "upgrade":
        [440, 587, 784, 987].forEach((f, i) => tone(f, f * 1.04, 0.12, "triangle", 0.16, i * 0.045));
        break;
      case "branch":
        [523, 659, 784, 1046].forEach((f, i) => tone(f, f * 1.05, 0.16, "sine", 0.2, i * 0.055));
        break;
      case "sell":
        tone(660, 880, 0.08, "triangle", 0.18);
        tone(880, 1175, 0.12, "sine", 0.16, 0.06);
        break;
      case "ability":
        tone(380, 960, 0.18, "sawtooth", 0.16);
        tone(760, 1440, 0.2, "sine", 0.18, 0.05);
        break;
      case "meteor":
        noise(0.42, 950, 65, 0.36, "lowpass");
        tone(180, 42, 0.38, "sawtooth", 0.28);
        break;
      case "bossHorn":
        tone(146, 138, 0.45, "sawtooth", 0.22);
        tone(220, 208, 0.45, "triangle", 0.18, 0.05);
        break;
      case "waveStart":
        [440, 554, 659].forEach((f, i) => tone(f, f, 0.15, "triangle", 0.16, i * 0.07));
        break;
      case "waveClear":
        [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.16, "sine", 0.15, i * 0.06));
        break;
      case "achievement":
        [587, 740, 880, 1175].forEach((f, i) => tone(f, f, 0.2, "triangle", 0.18, i * 0.07));
        break;
      case "victory":
        [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, f, 0.28, "triangle", 0.2, i * 0.09));
        break;
      case "gameOver":
        [392, 349, 311, 261].forEach((f, i) => tone(f, f * 0.94, 0.28, "sawtooth", 0.14, i * 0.18));
        break;
      case "coreHit":
        tone(190, 75, 0.18, "sawtooth", 0.22);
        noise(0.14, 420, 90, 0.18, "lowpass");
        break;
      case "click":
        tone(620, 480, 0.035, "sine", 0.09);
        break;
    }
  }

  // Upbeat galactic synth sequencer
  const BASS_NORMAL = [130.8, 0, 130.8, 164.8, 174.6, 0, 196.0, 164.8, 146.8, 0, 146.8, 174.6, 196.0, 0, 220.0, 196.0];
  const LEAD_NORMAL = [523.3, 659.3, 784.0, 659.3, 698.5, 880.0, 784.0, 659.3, 587.3, 698.5, 880.0, 784.0, 784.0, 987.8, 1046.5, 880.0];
  const BASS_BOSS   = [110.0, 110.0, 146.8, 110.0, 123.5, 123.5, 164.8, 130.8, 110.0, 110.0, 174.6, 164.8, 130.8, 146.8, 164.8, 196.0];
  const LEAD_BOSS   = [440.0, 523.3, 659.3, 523.3, 493.9, 587.3, 784.0, 587.3, 440.0, 554.4, 659.3, 880.0, 784.0, 659.3, 587.3, 523.3];

  function tickMusic() {
    if (!musicEnabled || !ctx || ctx.state !== "running" || document.hidden) return;
    const bass = bossMode ? BASS_BOSS : BASS_NORMAL;
    const lead = bossMode ? LEAD_BOSS : LEAD_NORMAL;
    const idx = stepIdx % bass.length;
    stepIdx++;

    const bf = bass[idx];
    if (bf > 0) tone(bf, bf, 0.16, "triangle", 0.32, 0, musicGain);

    const lf = lead[idx];
    if (lf > 0 && (idx % 2 === 0 || bossMode)) {
      tone(lf, lf, 0.12, bossMode ? "square" : "sine", bossMode ? 0.12 : 0.18, 0, musicGain);
    }
  }

  function startMusic() {
    if (musicTimer) return;
    musicTimer = setInterval(tickMusic, 210);
  }

  function stopMusic() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function setSfxEnabled(val) {
    sfxEnabled = !!val;
    if (sfxGain && ctx) sfxGain.gain.setValueAtTime(sfxEnabled ? 0.52 : 0, ctx.currentTime);
  }

  function setMusicEnabled(val) {
    musicEnabled = !!val;
    if (musicGain && ctx) musicGain.gain.setValueAtTime(musicEnabled ? 0.11 : 0, ctx.currentTime);
    if (musicEnabled) {
      ensureContext();
      startMusic();
    } else {
      stopMusic();
    }
  }

  function setBossMode(val) {
    bossMode = !!val;
  }

  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden && ctx.state === "running") {
      try { ctx.suspend(); } catch (e) {}
    } else if (!document.hidden && ctx.state === "suspended" && (sfxEnabled || musicEnabled)) {
      try { ctx.resume(); } catch (e) {}
    }
  });

  window.SoundFX = {
    unlock,
    play,
    setSfxEnabled,
    setMusicEnabled,
    setBossMode,
    isSfxEnabled: () => sfxEnabled,
    isMusicEnabled: () => musicEnabled
  };
})();
