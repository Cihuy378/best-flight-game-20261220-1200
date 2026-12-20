// All sound is synthesised with WebAudio — no audio files. A puttering
// piston engine (two detuned saws through a low-pass), slipstream wind from
// filtered noise, a post-horn chime for each ring, and soft thuds and
// splashes for arrivals good and bad. Starts on the first user gesture.

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.windGain = null;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(ctx.destination);

    // Engine: fundamental + octave, wobbling like a real radial at idle.
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    filter.Q.value = 2.2;
    this.engineFilter = filter;
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;
    this.engineGain = engineGain;
    this.oscA = ctx.createOscillator(); this.oscA.type = "sawtooth";
    this.oscB = ctx.createOscillator(); this.oscB.type = "square";
    const gainB = ctx.createGain(); gainB.gain.value = 0.4;
    this.oscA.connect(filter);
    this.oscB.connect(gainB); gainB.connect(filter);
    filter.connect(engineGain); engineGain.connect(this.master);
    this.oscA.start(); this.oscB.start();

    // Wind: looping noise through a band-pass that follows airspeed.
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = noise;
    const src = ctx.createBufferSource();
    src.buffer = noise; src.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = "bandpass";
    this.windFilter.frequency.value = 700;
    this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    src.connect(this.windFilter); this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    src.start();
  }

  // Called every frame with the flight state; smooths toward targets.
  update(throttle, speedKnots, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = flying ? 34 + throttle * 74 : 0;
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.oscB.frequency.setTargetAtTime(rpm * 2.02, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(300 + throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(flying ? 0.05 + throttle * 0.075 : 0, t, 0.12);
    this.windFilter.frequency.setTargetAtTime(420 + speedKnots * 6, t, 0.15);
    this.windGain.gain.setTargetAtTime(flying ? Math.min(0.14, speedKnots / 1400) : 0, t, 0.15);
  }

  tone(freq, when, dur, type = "sine", vol = 0.16) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(when); osc.stop(when + dur + 0.05);
  }

  // A little post-horn arpeggio when a ring is threaded.
  ringChime(streak) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const base = 523.25 * Math.pow(2, Math.min(streak, 7) / 12);
    this.tone(base, t, 0.5, "triangle", 0.2);
    this.tone(base * 1.5, t + 0.09, 0.55, "triangle", 0.18);
    this.tone(base * 2, t + 0.18, 0.7, "sine", 0.14);
  }

  missedBuzz() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(196, t, 0.32, "sawtooth", 0.06);
    this.tone(185, t + 0.1, 0.4, "sawtooth", 0.06);
  }

  stallBeep() {
    if (!this.ctx) return;
    this.tone(880, this.ctx.currentTime, 0.12, "square", 0.045);
  }

  thud(hard = false) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = hard ? 300 : 180;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(hard ? 0.5 : 0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (hard ? 0.7 : 0.4));
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t); src.stop(t + 0.8);
    this.tone(hard ? 58 : 74, t, 0.5, "sine", 0.3);
  }

  splash() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(320, t + 0.8);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t); src.stop(t + 1);
  }

  fanfare() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      this.tone(f, t + i * 0.13, 0.8, "triangle", 0.18));
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
    return this.muted;
  }
}
