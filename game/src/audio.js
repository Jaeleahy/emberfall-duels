// Tiny synthesized sound effects with WebAudio: no audio files, no network.
// Layered for impact feel — a soft noise transient under a pitched body,
// everything low-passed and kept quiet so hits thump instead of sting.

let ctx = null;
let noiseBuffer = null;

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
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(slideTo, 1), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// Filtered noise burst: the "thock" under hits, whoosh under spells.
function noise(dur, gain = 0.05, cutoff = 900, when = 0, sweepTo = null) {
  const ac = ensureContext();
  if (!ac) return;
  if (!noiseBuffer) {
    noiseBuffer = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t0 = ac.currentTime + when;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff, t0);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

export const sfx = {
  // Card lands on the table: paper snap + soft thud.
  play() { noise(0.09, 0.035, 2400); tone(210, 0.14, 'triangle', 0.07, 0.01, 130); tone(420, 0.1, 'sine', 0.03, 0.02, 560); },
  draw() { noise(0.07, 0.02, 3200); tone(660, 0.07, 'sine', 0.035); },
  // Attack connects. Heavy hits drop lower and longer.
  hit(heavy = false) {
    noise(heavy ? 0.22 : 0.13, heavy ? 0.09 : 0.055, heavy ? 650 : 950);
    tone(heavy ? 120 : 155, heavy ? 0.26 : 0.17, 'triangle', heavy ? 0.11 : 0.08, 0, 55);
    if (heavy) tone(72, 0.34, 'sine', 0.1, 0.01, 42);
  },
  crit() { noise(0.16, 0.06, 1600); tone(880, 0.16, 'triangle', 0.055, 0, 520); tone(1320, 0.2, 'sine', 0.04, 0.03, 760); },
  death() {
    noise(0.34, 0.06, 700, 0, 180);
    tone(300, 0.38, 'triangle', 0.06, 0, 82);
    tone(150, 0.44, 'sine', 0.055, 0.04, 52);
  },
  spell(kind = '') {
    if (kind === 'inferno') {
      noise(0.55, 0.085, 500, 0, 2400);
      tone(98, 0.5, 'triangle', 0.09, 0, 196);
      tone(392, 0.4, 'sine', 0.04, 0.12, 784);
    } else if (kind === 'bolt') {
      noise(0.18, 0.06, 2800, 0, 700);
      tone(1047, 0.18, 'triangle', 0.055, 0, 392);
    } else if (kind === 'snare') {
      tone(1568, 0.28, 'sine', 0.045, 0, 784);
      tone(2093, 0.22, 'sine', 0.028, 0.07, 1047);
      noise(0.2, 0.025, 4200);
    } else if (kind === 'rally') {
      [392, 523, 659].forEach((f, i) => tone(f, 0.22, 'triangle', 0.06, i * 0.07));
      noise(0.16, 0.03, 1400, 0.02);
    } else {
      tone(880, 0.2, 'sine', 0.055, 0, 1320);
      tone(1320, 0.24, 'sine', 0.035, 0.06, 1760);
      noise(0.18, 0.02, 3000, 0, 1200);
    }
  },
  heal() { tone(523, 0.2, 'sine', 0.05); tone(659, 0.24, 'sine', 0.05, 0.09); tone(784, 0.3, 'sine', 0.045, 0.18); },
  shield() { tone(659, 0.18, 'triangle', 0.05); tone(988, 0.26, 'sine', 0.045, 0.07); noise(0.14, 0.018, 2600); },
  combo() { [659, 880, 1175].forEach((f, i) => tone(f, 0.18, 'triangle', 0.055, i * 0.06)); },
  freeze() { tone(1760, 0.3, 'sine', 0.04, 0, 880); noise(0.22, 0.02, 5000, 0, 1800); },
  select() { tone(740, 0.05, 'triangle', 0.035); },
  error() { tone(196, 0.14, 'triangle', 0.04, 0, 164); },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.075, i * 0.13));
    tone(1319, 0.5, 'sine', 0.05, 0.55);
    noise(0.4, 0.02, 3600, 0.5);
  },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.38, 'triangle', 0.065, i * 0.16)); },
  turn(foe = false) {
    if (foe) { tone(330, 0.12, 'triangle', 0.045); tone(262, 0.16, 'triangle', 0.045, 0.09); }
    else { tone(440, 0.1, 'triangle', 0.045); tone(587, 0.15, 'triangle', 0.05, 0.09); }
  },
};
