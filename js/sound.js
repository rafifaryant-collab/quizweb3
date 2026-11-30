/* All sound effects are synthesised with the Web Audio API, so no audio files are needed. */
const Sound = (() => {
  let ctx = null, master = null;
  let enabled = true, volume = 0.7;

  function ready() {
    if (!enabled) return false;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        master = ctx.createGain();
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      master.gain.value = volume;
      return true;
    } catch (e) { return false; }
  }

  function tone(freq, start, dur, type = 'sine', gain = 0.25, slideTo = null) {
    const t = ctx.currentTime + start;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  function noise(start, dur, gain = 0.2, cutoff = 3000) {
    const t = ctx.currentTime + start;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf; f.type = 'lowpass'; f.frequency.value = cutoff; g.gain.value = gain;
    src.connect(f).connect(g).connect(master);
    src.start(t);
  }

  const chord = (notes, start, dur, type, gain) => notes.forEach(n => tone(n, start, dur, type, gain));

  const fx = {
    click() { tone(660, 0, 0.07, 'triangle', 0.18, 990); },
    turn() { tone(523, 0, 0.12, 'triangle', 0.2); tone(784, 0.11, 0.2, 'triangle', 0.2); },
    start() {
      [392, 523, 659, 784].forEach((n, i) => tone(n, i * 0.11, 0.18, 'sawtooth', 0.13));
      chord([523, 659, 784, 1047], 0.48, 0.7, 'sawtooth', 0.08);
      noise(0.48, 0.5, 0.12, 6000);
    },
    correct() { tone(659, 0, 0.12, 'triangle', 0.3); tone(988, 0.1, 0.14, 'triangle', 0.3); tone(1319, 0.2, 0.35, 'sine', 0.28); },
    wrong() { tone(196, 0, 0.22, 'sawtooth', 0.2, 150); tone(147, 0.2, 0.4, 'sawtooth', 0.2, 98); },
    timeout() { [0, 0.18, 0.36].forEach(d => tone(220, d, 0.13, 'square', 0.16)); },
    tick(urgent) { tone(urgent ? 1320 : 880, 0, 0.05, 'square', urgent ? 0.11 : 0.05); },
    drumroll() { for (let i = 0; i < 26; i++) noise(i * 0.05, 0.07, 0.08 + i * 0.006, 1400); },
    win() {
      [523, 523, 523, 659, 784, 659, 784].forEach((n, i) => tone(n, [0, .13, .26, .39, .6, .81, .94][i], 0.2, 'sawtooth', 0.13));
      chord([523, 659, 784, 1047], 1.14, 1.2, 'sawtooth', 0.08);
      noise(1.14, 1.1, 0.14, 7000);
    },
    lose() { [392, 370, 349].forEach((n, i) => tone(n, i * 0.32, 0.28, 'triangle', 0.2)); tone(330, 0.96, 0.8, 'triangle', 0.2, 294); },
    draw() { chord([440, 554], 0, 0.3, 'triangle', 0.16); chord([440, 554], 0.36, 0.3, 'triangle', 0.16); chord([494, 622, 740], 0.72, 0.9, 'triangle', 0.13); }
  };

  return {
    play(name, arg) { if (ready() && fx[name]) { try { fx[name](arg); } catch (e) { /* audio is optional */ } } },
    setEnabled(v) { enabled = !!v; if (!enabled && master) master.gain.value = 0; },
    setVolume(v) { volume = Math.min(1, Math.max(0, v)); if (master && enabled) master.gain.value = volume; }
  };
})();
