// audio.mjs — every sound is synthesized WebAudio: no audio files, nothing loaded.
// Thocks and knocks for work, ticks for pickups, a low sting when the Hollow are
// near, the dawn chime, and a soft noise wash for wind and sea that follows weather.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientGain = null;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; data[i] = last * 3.2; }
      const src = this.ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 420;
      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.05;
      src.connect(filter).connect(this.ambientGain).connect(this.ctx.destination);
      src.start();
    } catch { this.ctx = null; }
  }
  setAmbient(level) { // 0 calm .. 1 storm
    if (this.ambientGain && this.ctx) this.ambientGain.gain.setTargetAtTime(this.muted ? 0 : 0.03 + level * 0.1, this.ctx.currentTime, 0.6);
  }
  tone(freq, dur, type = 'sine', vol = 0.16, slide = 0, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  noise(dur, vol = 0.2, freq = 900, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, (dur * this.ctx.sampleRate) | 0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(this.ctx.destination);
    src.start(t0);
  }
  thock() { this.noise(0.09, 0.25, 500); this.tone(140, 0.08, 'triangle', 0.12, -60); }
  crack() { this.noise(0.14, 0.3, 2400); }
  knock() { this.tone(220, 0.09, 'square', 0.08, -40); this.noise(0.05, 0.12, 800, 0.02); }
  tick() { this.tone(880, 0.06, 'sine', 0.1, 220); }
  thud() { this.tone(90, 0.16, 'sine', 0.3, -40); this.noise(0.1, 0.15, 300); }
  hurt() { this.tone(160, 0.2, 'sawtooth', 0.14, -70); }
  sting() { this.tone(1180, 0.5, 'sine', 0.05, -500); this.tone(1244, 0.5, 'sine', 0.04, -520, 0.03); }
  chime() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.09, 0, i * 0.13)); }
  splash() { this.noise(0.25, 0.14, 1200); }
  place() { this.tone(180, 0.1, 'triangle', 0.16, -30); this.noise(0.06, 0.1, 600); }
  toggleMute() { this.muted = !this.muted; if (this.ambientGain) this.ambientGain.gain.value = this.muted ? 0 : 0.05; return this.muted; }
}
