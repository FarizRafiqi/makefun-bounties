// Procedural Web Audio API soundscape for Turkey Escape.
// 100% offline, zero external audio assets, with master gain, white-noise generator, and mute toggle.

let audioCtx = null;
let masterGain = null;
let noiseBuffer = null;
let muted = false;

function getAudioContext() {
  if (!audioCtx && typeof window !== 'undefined') {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = muted ? 0 : 0.85;
      masterGain.connect(audioCtx.destination);
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getNoiseBuffer(ctx) {
  if (!noiseBuffer) {
    const length = ctx.sampleRate;
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
  }
  return noiseBuffer;
}

export function initAudio() {
  getAudioContext();
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (masterGain && audioCtx) {
    masterGain.gain.setValueAtTime(muted ? 0 : 0.85, audioCtx.currentTime);
  }
  return muted;
}

/** Expressive FM-warbled turkey gobble through a formant bandpass filter. */
export function playGobble() {
  const ctx = getAudioContext();
  if (!ctx || muted) return;
  const now = ctx.currentTime;

  const carrier = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  carrier.type = 'triangle';
  carrier.frequency.setValueAtTime(340, now);
  carrier.frequency.linearRampToValueAtTime(580, now + 0.06);
  carrier.frequency.linearRampToValueAtTime(310, now + 0.12);
  carrier.frequency.linearRampToValueAtTime(540, now + 0.20);
  carrier.frequency.linearRampToValueAtTime(260, now + 0.30);

  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(28, now);
  lfoGain.gain.setValueAtTime(48, now);
  lfo.connect(lfoGain);
  lfoGain.connect(carrier.frequency);

  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(920, now);
  filter.Q.setValueAtTime(2.2, now);

  gain.gain.setValueAtTime(0.32, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.32);

  carrier.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);

  lfo.start(now);
  carrier.start(now);
  lfo.stop(now + 0.33);
  carrier.stop(now + 0.33);
}

/** Crisp upward jump chirp. */
export function playJump() {
  const ctx = getAudioContext();
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(240, now);
  osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);

  gain.gain.setValueAtTime(0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.11);

  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.12);
}

/** Airy double jump chirp + feather burst noise. */
export function playDoubleJump() {
  const ctx = getAudioContext();
  if (!ctx || muted) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(380, now);
  osc.frequency.exponentialRampToValueAtTime(760, now + 0.10);
  gain.gain.setValueAtTime(0.20, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.13);

  playWingFlap();
}

/** Filtered white-noise wing beat for double jump and flutter glide. */
export function playWingFlap() {
  const ctx = getAudioContext();
  if (!ctx || muted) return;
  const now = ctx.currentTime;

  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(680, now);
  filter.frequency.exponentialRampToValueAtTime(320, now + 0.09);
  filter.Q.setValueAtTime(1.5, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.16, now);
  gain.gain.exponentialRampToValueAtTime(0.008, now + 0.10);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  noise.start(now);
  noise.stop(now + 0.11);
}

/** Soft downward whoosh when ducking/hiding. */
export function playDuck() {
  const ctx = getAudioContext();
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(280, now);
  osc.frequency.exponentialRampToValueAtTime(110, now + 0.08);
  gain.gain.setValueAtTime(0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.09);

  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.10);
}

/** Escalating Golden Corn harmonic chime scaled by combo multiplier. */
export function playCorn(combo = 1) {
  const ctx = getAudioContext();
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const baseFreq = 587.33 * Math.min(2.4, 1 + (combo - 1) * 0.12);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();

  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(baseFreq, now);
  osc1.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, now + 0.08);

  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(baseFreq * 2, now);

  gain.gain.setValueAtTime(0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

  osc1.connect(gain);
  osc2.connect(gain);
  gain.connect(masterGain);
  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + 0.19);
  osc2.stop(now + 0.19);
}

/** Golden Pumpkin shield arpeggio. */
export function playPowerup() {
  const ctx = getAudioContext();
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const notes = [440, 554.37, 659.25, 880];
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const time = now + i * 0.06;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.20, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.22);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(time);
    osc.stop(time + 0.23);
  });
}

/** Sharp farmer alert sting when spotted in search cone. */
export function playSpotted() {
  const ctx = getAudioContext();
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(660, now);
  osc.frequency.setValueAtTime(880, now + 0.08);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1900, now);

  gain.gain.setValueAtTime(0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.20);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.21);
}

/** Aerodynamic whoosh on close-call dodge. */
export function playDodge() {
  const ctx = getAudioContext();
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1700, now);
  filter.frequency.exponentialRampToValueAtTime(420, now + 0.13);
  filter.Q.setValueAtTime(2.0, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.14, now);
  gain.gain.exponentialRampToValueAtTime(0.008, now + 0.14);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  noise.start(now);
  noise.stop(now + 0.15);
}

/** Dual-layer collision thud + hot roasting sizzle! */
export function playHitSizzle(isOven = false) {
  const ctx = getAudioContext();
  if (!ctx || muted) return;
  const now = ctx.currentTime;

  // Low impact thud
  const osc = ctx.createOscillator();
  const oscGain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(210, now);
  osc.frequency.exponentialRampToValueAtTime(52, now + 0.22);
  oscGain.gain.setValueAtTime(0.28, now);
  oscGain.gain.exponentialRampToValueAtTime(0.01, now + 0.24);
  osc.connect(oscGain);
  oscGain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.25);

  // High-pass noise sizzle (stronger & longer on oven hits)
  const duration = isOven ? 0.48 : 0.30;
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(2600, now);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(isOven ? 0.30 : 0.18, now);
  nGain.gain.exponentialRampToValueAtTime(0.008, now + duration);

  noise.connect(hp);
  hp.connect(nGain);
  nGain.connect(masterGain);
  noise.start(now);
  noise.stop(now + duration + 0.02);
}

/** Somber descending dirge when caught for Thanksgiving dinner. */
export function playGameOverDirge() {
  const ctx = getAudioContext();
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const notes = [293.66, 277.18, 261.63, 196.0]; // D4, C#4, C4, G3
  notes.forEach((freq, idx) => {
    const time = now + idx * 0.22;
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(freq * 0.5, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(750, time);

    gain.gain.setValueAtTime(0.22, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.40);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    osc.start(time);
    sub.start(time);
    osc.stop(time + 0.42);
    sub.stop(time + 0.42);
  });
}

/** Triumphant major victory fanfare + celebratory gobble! */
export function playVictoryFanfare() {
  const ctx = getAudioContext();
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const time = now + idx * 0.09;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.22, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.36);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(time);
    osc.stop(time + 0.38);
  });
  setTimeout(() => playGobble(), 520);
}
