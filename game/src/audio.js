// Synthesized sound: every chime, step and fanfare is made with WebAudio
// oscillators at run time. No audio files, no network, nothing to load.

let context = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (typeof window === 'undefined') return null;
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone({ freq, end, type = 'sine', length = 0.16, gain = 0.12, delay = 0 }) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (end) osc.frequency.exponentialRampToValueAtTime(end, start + length);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.05);
}

export const sfx = {
  step() {
    tone({ freq: 220, end: 165, type: 'triangle', length: 0.06, gain: 0.025 });
  },
  bump() {
    tone({ freq: 110, end: 80, type: 'square', length: 0.09, gain: 0.04 });
  },
  shard() {
    tone({ freq: 880, type: 'sine', length: 0.18, gain: 0.1 });
    tone({ freq: 1318, type: 'sine', length: 0.24, gain: 0.08, delay: 0.06 });
  },
  gem() {
    [659, 880, 1108].forEach((freq, i) =>
      tone({ freq, type: 'triangle', length: 0.22, gain: 0.09, delay: i * 0.07 }));
  },
  key() {
    [523, 659, 784, 1046].forEach((freq, i) =>
      tone({ freq, type: 'sine', length: 0.26, gain: 0.1, delay: i * 0.08 }));
  },
  unlock() {
    tone({ freq: 392, type: 'triangle', length: 0.2, gain: 0.1 });
    tone({ freq: 587, type: 'triangle', length: 0.34, gain: 0.11, delay: 0.12 });
  },
  hurt() {
    tone({ freq: 320, end: 120, type: 'sawtooth', length: 0.28, gain: 0.07 });
  },
  click() {
    tone({ freq: 660, type: 'triangle', length: 0.07, gain: 0.06 });
  },
  win() {
    [523, 659, 784, 1046, 1318, 1568].forEach((freq, i) =>
      tone({ freq, type: 'triangle', length: 0.42, gain: 0.11, delay: i * 0.11 }));
  },
  lose() {
    [392, 330, 262, 196].forEach((freq, i) =>
      tone({ freq, type: 'sine', length: 0.36, gain: 0.09, delay: i * 0.16 }));
  },
};
