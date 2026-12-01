// Ember Isle — tiny WebAudio bleeps. Everything is guarded: if the browser blocks
// audio (headless, no gesture yet) the game keeps playing in silence.
let ctx = null;
let muted = false;

function audioContext() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

/** Unlock audio on the first user gesture; safe to call any time. */
export function unlockAudio() {
  const ac = audioContext();
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
}

export function setMuted(m) {
  muted = !!m;
}

/** One short oscillator blip. `freq` in Hz, `dur` in seconds, `type` waveform. */
export function blip(freq, dur = 0.09, type = 'sine', volume = 0.12, slideTo = 0) {
  if (muted) return;
  const ac = audioContext();
  if (!ac || ac.state !== 'running') return;
  try {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    gain.gain.setValueAtTime(volume, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur + 0.02);
  } catch {
    // Audio must never break the game.
  }
}

export const sfx = {
  gather() { blip(660, 0.08, 'triangle', 0.14, 880); },
  chop() { blip(190, 0.07, 'square', 0.08, 120); },
  build() { blip(330, 0.12, 'triangle', 0.15, 520); blip(520, 0.14, 'sine', 0.1, 780); },
  eat() { blip(520, 0.07, 'sine', 0.13, 700); blip(700, 0.07, 'sine', 0.1, 900); },
  hurt() { blip(140, 0.18, 'sawtooth', 0.14, 70); },
  swing() { blip(300, 0.08, 'square', 0.06, 150); },
  wolfDie() { blip(220, 0.25, 'sawtooth', 0.1, 55); },
  wolfHowl() { blip(420, 0.5, 'sine', 0.05, 640); },
  thunder() { blip(90, 0.5, 'sawtooth', 0.16, 38); blip(58, 0.7, 'triangle', 0.12, 30); },
  deerHit() { blip(240, 0.1, 'square', 0.1, 140); },
  boarGrunt() { blip(130, 0.13, 'sawtooth', 0.11, 75); blip(95, 0.1, 'square', 0.07, 60); },
  boarCharge() { blip(85, 0.32, 'sawtooth', 0.14, 48); blip(64, 0.4, 'square', 0.09, 40); },
  bark() { blip(320, 0.07, 'square', 0.13, 210); setTimeout(() => blip(300, 0.07, 'square', 0.12, 200), 110); },
  snap() { blip(1500, 0.03, 'square', 0.07, 900); setTimeout(() => blip(1200, 0.04, 'square', 0.06, 800), 45); },
  crate() { blip(170, 0.16, 'triangle', 0.12, 85); setTimeout(() => blip(523, 0.1, 'sine', 0.09, 784), 95); },
  treasure() { blip(1046, 0.07, 'sine', 0.09, 1046); setTimeout(() => blip(1568, 0.13, 'sine', 0.09, 2093), 60); },
  gull() { blip(1240, 0.15, 'sawtooth', 0.032, 860); setTimeout(() => blip(1150, 0.12, 'sawtooth', 0.027, 800), 165); },
  cluck() { blip(880, 0.05, 'square', 0.05, 620); setTimeout(() => blip(990, 0.06, 'square', 0.045, 700), 75); },
  yip() { blip(740, 0.07, 'triangle', 0.12, 990); setTimeout(() => blip(880, 0.09, 'triangle', 0.11, 1180), 80); },
  golden() { blip(880, 0.1, 'sine', 0.1, 880); blip(1174, 0.12, 'sine', 0.1, 1174); blip(1568, 0.2, 'sine', 0.11, 2093); },
  trophy() { blip(659, 0.09, 'triangle', 0.11, 659); setTimeout(() => blip(880, 0.09, 'triangle', 0.11, 880), 70); setTimeout(() => blip(1318, 0.16, 'triangle', 0.11, 1568), 140); },
  dig() { blip(120, 0.09, 'square', 0.1, 70); setTimeout(() => blip(100, 0.09, 'square', 0.09, 60), 120); setTimeout(() => blip(1568, 0.14, 'sine', 0.08, 2093), 230); },
  quest() { blip(523, 0.1, 'sine', 0.1, 523); blip(659, 0.1, 'sine', 0.1, 659); blip(784, 0.18, 'sine', 0.11, 1046); },
  dawn() { blip(440, 0.15, 'sine', 0.1, 660); blip(660, 0.2, 'sine', 0.08, 880); },
  gameOver() { blip(330, 0.3, 'triangle', 0.12, 165); blip(220, 0.45, 'triangle', 0.1, 110); },
};
