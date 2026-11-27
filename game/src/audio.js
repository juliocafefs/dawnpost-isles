// Dawnpost Isles — a tiny WebAudio synth: engine hum that follows the
// throttle, wind that follows the airspeed, and soft chimes for objectives.
// No audio files; everything is oscillators and filtered noise.
export function createAudio() {
  let ctx = null, master, engineOsc, engineOsc2, engineGain, windGain, muted = false;

  function start() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);

    // Engine: two detuned oscillators through a lowpass.
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 2;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 52;
    engineOsc2 = ctx.createOscillator(); engineOsc2.type = 'square'; engineOsc2.frequency.value = 26.5;
    const g2 = ctx.createGain(); g2.gain.value = 0.5;
    engineOsc.connect(lp); engineOsc2.connect(g2); g2.connect(lp);
    lp.connect(engineGain); engineGain.connect(master);
    engineOsc.start(); engineOsc2.start();

    // Wind: looped noise through a bandpass.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buf; noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 640; bp.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(bp); bp.connect(windGain); windGain.connect(master);
    noise.start();
  }

  function blip(freq, t0, dur, type = 'sine', vol = 0.16) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, ctx.currentTime + t0);
    g.gain.linearRampToValueAtTime(vol, ctx.currentTime + t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t0 + dur);
    o.connect(g); g.connect(master);
    o.start(ctx.currentTime + t0);
    o.stop(ctx.currentTime + t0 + dur + 0.05);
  }

  return {
    start,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.9;
      return muted;
    },
    chime() { blip(880, 0, 0.35); blip(1318, 0.09, 0.45); },
    dropSound() { blip(320, 0, 0.22, 'square', 0.1); blip(190, 0.08, 0.3, 'square', 0.08); },
    thud() { blip(72, 0, 0.3, 'sine', 0.3); },
    update(flight) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const running = flight.mode !== 'crashed' && flight.mode !== 'done';
      const rpm = running ? 0.25 + flight.throttle * 0.75 : 0;
      engineOsc.frequency.setTargetAtTime(38 + rpm * 68, t, 0.08);
      engineOsc2.frequency.setTargetAtTime(19 + rpm * 34, t, 0.08);
      engineGain.gain.setTargetAtTime(running ? 0.015 + flight.throttle * 0.05 : 0, t, 0.1);
      windGain.gain.setTargetAtTime(Math.min(0.14, flight.speed * 0.0016) * (flight.mode === 'air' ? 1 : 0.3), t, 0.15);
    },
  };
}
