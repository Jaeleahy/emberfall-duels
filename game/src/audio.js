// Tiny synthesized sound effects with WebAudio: no audio files, no network.

let ctx = null;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0, slideTo = null) {
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  play() { tone(320, 0.12, 'triangle', 0.09, 0, 520); },
  draw() { tone(660, 0.07, 'sine', 0.05); },
  hit() { tone(160, 0.16, 'sawtooth', 0.07, 0, 70); },
  spell() { tone(880, 0.2, 'sine', 0.07, 0, 1320); tone(1320, 0.24, 'sine', 0.04, 0.06, 1760); },
  heal() { tone(523, 0.18, 'sine', 0.06); tone(784, 0.24, 'sine', 0.06, 0.1); },
  select() { tone(740, 0.05, 'triangle', 0.04); },
  error() { tone(196, 0.14, 'square', 0.04); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, 'triangle', 0.09, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'triangle', 0.08, i * 0.16)); },
  turn() { tone(440, 0.1, 'triangle', 0.05); tone(587, 0.14, 'triangle', 0.05, 0.09); },
};
