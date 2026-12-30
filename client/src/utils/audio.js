// Cheerful synthesized Web Audio sound effects including playful laugh/giggle, boing, slide whistle, tickle & party horn

let audioCtx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration = 0.14, type = 'sine', volume = 0.14, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

// Bouncy rubber cartoon boing!
function playBoing() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(190, now);
  osc.frequency.exponentialRampToValueAtTime(540, now + 0.18);
  osc.frequency.exponentialRampToValueAtTime(280, now + 0.42);
  lfo.frequency.setValueAtTime(18, now);
  lfoGain.gain.setValueAtTime(38, now);
  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  lfo.start(now);
  osc.stop(now + 0.48);
  lfo.stop(now + 0.48);
}

// Silly fast tickle giggle!
function playTickle() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  for (let i = 0; i < 6; i++) {
    const t = now + i * 0.065;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const base = 640 + (i % 2) * 140 + i * 35;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.32, t + 0.05);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.18, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.065);
  }
}

// Happy slide whistle up!
function playSlideUp() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(360, now);
  osc.frequency.exponentialRampToValueAtTime(1180, now + 0.28);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.15, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.32);
}

// Joyful belly-giggle burst ("hee-hee-ha-ha-hee!")
function playLaughBurst() {
  const ctx = getCtx();
  if (!ctx) return;
  const base = ctx.currentTime;
  const syllables = [
    { t: 0.0, f0: 520, f1: 740, d: 0.11, v: 0.18 },
    { t: 0.13, f0: 600, f1: 840, d: 0.11, v: 0.2 },
    { t: 0.27, f0: 670, f1: 920, d: 0.12, v: 0.22 },
    { t: 0.42, f0: 590, f1: 780, d: 0.12, v: 0.18 },
    { t: 0.56, f0: 700, f1: 980, d: 0.17, v: 0.2 },
  ];

  syllables.forEach(({ t, f0, f1, d, v }) => {
    const osc = ctx.createOscillator();
    const over = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    over.type = 'sine';
    osc.frequency.setValueAtTime(f0, base + t);
    osc.frequency.exponentialRampToValueAtTime(f1, base + t + d * 0.45);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.92, base + t + d);

    over.frequency.setValueAtTime(f0 * 2, base + t);
    over.frequency.exponentialRampToValueAtTime(f1 * 1.9, base + t + d * 0.45);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.06, base + t);

    gain.gain.setValueAtTime(0.001, base + t);
    gain.gain.exponentialRampToValueAtTime(v, base + t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, base + t + d);

    osc.connect(gain);
    over.connect(overGain);
    overGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(base + t);
    over.start(base + t);
    osc.stop(base + t + d + 0.02);
    over.stop(base + t + d + 0.02);
  });
}

function playQuickGiggle() {
  const ctx = getCtx();
  if (!ctx) return;
  const base = ctx.currentTime;
  const hops = [
    { t: 0.0, f0: 620, f1: 880, d: 0.09 },
    { t: 0.1, f0: 710, f1: 990, d: 0.1 },
    { t: 0.21, f0: 680, f1: 920, d: 0.11 },
  ];
  hops.forEach(({ t, f0, f1, d }) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f0, base + t);
    osc.frequency.exponentialRampToValueAtTime(f1, base + t + d * 0.5);
    osc.frequency.exponentialRampToValueAtTime(f0, base + t + d);
    gain.gain.setValueAtTime(0.001, base + t);
    gain.gain.exponentialRampToValueAtTime(0.18, base + t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, base + t + d);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(base + t);
    osc.stop(base + t + d + 0.02);
  });
}

function playPartyFanfare() {
  playTone(523.25, 0.1, 'triangle', 0.16, 0);
  playTone(659.25, 0.1, 'triangle', 0.16, 0.08);
  playTone(783.99, 0.1, 'triangle', 0.16, 0.16);
  playTone(1046.5, 0.26, 'sine', 0.2, 0.24);
  window.setTimeout(() => playLaughBurst(), 320);
}

export const FUNNY_PHRASES = [
  'Hee hee! That tickles!',
  'Ha ha ha! Catch me again!',
  'Woohoo! Super silly!',
  'Boing boing! You got me!',
  'Yay! High five!',
  'Hehehe! Dance party!',
];

export function playSound(name, enabled = true) {
  if (!enabled) return;
  switch (name) {
    case 'laugh':
      playLaughBurst();
      break;
    case 'giggle':
      playQuickGiggle();
      break;
    case 'tickle':
      playTickle();
      break;
    case 'boing':
      playBoing();
      break;
    case 'slide':
      playSlideUp();
      break;
    case 'party':
      playPartyFanfare();
      break;
    case 'pop':
      playTone(520, 0.09, 'sine', 0.18);
      playTone(760, 0.07, 'triangle', 0.12, 0.04);
      break;
    case 'click':
      playTone(620, 0.06, 'triangle', 0.1);
      break;
    case 'correct':
    case 'star':
      playTone(523.25, 0.12, 'triangle', 0.15, 0);
      playTone(659.25, 0.12, 'triangle', 0.15, 0.07);
      playTone(783.99, 0.18, 'sine', 0.16, 0.14);
      break;
    case 'win':
      playPartyFanfare();
      break;
    case 'oops':
    case 'bump':
      playBoing();
      break;
    case 'jump':
      playSlideUp();
      break;
    case 'honk':
      playTone(420, 0.13, 'square', 0.065, 0);
      playTone(520, 0.18, 'square', 0.065, 0.16);
      break;
    case 'splash':
      playTone(780, 0.08, 'sine', 0.08, 0);
      playTone(980, 0.07, 'sine', 0.07, 0.05);
      playTone(1240, 0.06, 'sine', 0.06, 0.09);
      break;
    case 'match':
      playTone(587.33, 0.11, 'sine', 0.15, 0);
      playTone(880, 0.18, 'triangle', 0.15, 0.08);
      window.setTimeout(() => playQuickGiggle(), 160);
      break;
    case 'flip':
      playTone(440, 0.05, 'triangle', 0.09);
      break;
    case 'brake':
      playTone(280, 0.12, 'triangle', 0.08);
      break;
    default:
      playTone(520, 0.08, 'sine', 0.1);
  }
}

export function speakText(text, enabled = true) {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.96;
    utter.pitch = 1.25;
    utter.volume = 1;
    utter.lang = 'en-US';
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech errors on unsupported devices
  }
}

export function speakFunny(enabled = true) {
  const line = FUNNY_PHRASES[Math.floor(Math.random() * FUNNY_PHRASES.length)];
  speakText(line, enabled);
  return line;
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

// Realistic 3D gate-climbing & arcade sounds (synthesized Web Audio)
export function playClimbSound(name, enabled = true) {
  if (!enabled) return;
  switch (name) {
    case 'clang':
      // Metallic iron bar hand-grip clank
      playTone(460, 0.07, 'triangle', 0.14, 0);
      playTone(920, 0.09, 'sine', 0.08, 0.01);
      break;
    case 'bell':
      // Resonant golden temple/victory bell ring!
      playTone(880, 0.75, 'sine', 0.22, 0);
      playTone(1320, 0.55, 'sine', 0.12, 0.01);
      playTone(1760, 0.4, 'triangle', 0.08, 0.02);
      playTone(1174.66, 0.6, 'sine', 0.1, 0.26);
      window.setTimeout(() => playLaughBurst(), 380);
      break;
    case 'slip':
      // Cartoon wet-bar slip slide down + gentle boing
      {
        const ctx = getCtx();
        if (ctx) {
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(760, now);
          osc.frequency.exponentialRampToValueAtTime(220, now + 0.34);
          g.gain.setValueAtTime(0.001, now);
          g.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.38);
        }
      }
      window.setTimeout(() => playBoing(), 240);
      break;
    case 'bird':
      // Playful bird chirp
      playTone(1450, 0.08, 'sine', 0.09, 0);
      playTone(1920, 0.09, 'sine', 0.09, 0.09);
      playTone(1650, 0.08, 'sine', 0.07, 0.19);
      break;
    case 'wind':
      {
        const ctx = getCtx();
        if (ctx) {
          const dur = 0.5;
          const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
          const data = buf.getChannelData(0);
          for (let i = 0; i < data.length; i++) {
            data[i] = (Math.random() * 2 - 1) * 0.18;
          }
          const src = ctx.createBufferSource();
          src.buffer = buf;
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(420, ctx.currentTime);
          filter.frequency.exponentialRampToValueAtTime(980, ctx.currentTime + dur * 0.6);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.001, ctx.currentTime);
          g.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 0.12);
          g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
          src.connect(filter);
          filter.connect(g);
          g.connect(ctx.destination);
          src.start();
        }
      }
      break;
    case 'checkpoint':
      playTone(523.25, 0.1, 'triangle', 0.15, 0);
      playTone(659.25, 0.1, 'triangle', 0.15, 0.08);
      playTone(1046.5, 0.22, 'sine', 0.16, 0.16);
      break;
    case 'flap':
      playTone(340, 0.08, 'triangle', 0.12, 0);
      playTone(510, 0.09, 'sine', 0.1, 0.03);
      break;
    default:
      playSound(name, enabled);
  }
}
