// EMBERWAKE v2 — audio.mjs: every sound is synthesized with WebAudio. No files, no network.
let ctx = null, muted = false;
function ac() { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; }
function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0) {
  if (muted) return;
  try {
    const a = ac(), o = a.createOscillator(), gn = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, a.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), a.currentTime + dur);
    gn.gain.setValueAtTime(gain, a.currentTime);
    gn.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
    o.connect(gn).connect(a.destination); o.start(); o.stop(a.currentTime + dur);
  } catch { /* headless or blocked: stay silent */ }
}
function noise(dur, gain = 0.08, freq = 800) {
  if (muted) return;
  try {
    const a = ac(), len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate);
    const ch = buf.getChannelData(0); for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource(); src.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const gn = a.createGain(); gn.gain.value = gain;
    src.connect(f).connect(gn).connect(a.destination); src.start();
  } catch { /* stay silent */ }
}
export const sfx = {
  swing() { noise(0.12, 0.05, 1600); },
  hit() { tone(140, 0.1, 'square', 0.08, -60); noise(0.08, 0.06, 500); },
  pickup() { tone(660, 0.08, 'sine', 0.07); setTimeout(() => tone(880, 0.1, 'sine', 0.07), 50); },
  craft() { tone(420, 0.09, 'triangle', 0.1); setTimeout(() => tone(560, 0.12, 'triangle', 0.1), 70); },
  place() { tone(180, 0.15, 'triangle', 0.12, -40); noise(0.1, 0.05, 300); },
  eat() { tone(300, 0.1, 'sine', 0.06, -80); },
  hurt() { tone(110, 0.18, 'sawtooth', 0.1, -40); },
  bell() { tone(1240, 0.7, 'sine', 0.06); tone(1860, 0.5, 'sine', 0.03); },
  dawn() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.08), i * 110)); },
  night() { tone(196, 0.8, 'sine', 0.09, -60); tone(98, 1.0, 'sine', 0.07, -20); },
  lord() { tone(65, 1.4, 'sawtooth', 0.12, 20); noise(1.0, 0.04, 200); },
  beacon() { [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.09), i * 130)); },
  feat() { tone(784, 0.12, 'square', 0.05); setTimeout(() => tone(1174, 0.2, 'square', 0.05), 90); },
  toggleMute() { muted = !muted; return muted; },
};
