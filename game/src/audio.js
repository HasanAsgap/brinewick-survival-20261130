// BRINEWICK — audio.js
// All sound is synthesized WebAudio: no audio files, no network.
// Salt-wind ambience, kelp chimes, harpoon swishes, crab snaps, hulk slams.

export function makeAudio() {
  return { ctx: null, master: null, muted: false, windNodes: null, started: false };
}

function ensureCtx(audio) {
  if (audio.ctx) return audio.ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  audio.ctx = new AC();
  audio.master = audio.ctx.createGain();
  audio.master.gain.value = 0.4;
  audio.master.connect(audio.ctx.destination);
  return audio.ctx;
}

export function unlockAudio(audio) {
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  if (!audio.started) {
    audio.started = true;
    startWind(audio);
  }
}

function tone(audio, freq, dur, type, vol, slideTo) {
  const ctx = ensureCtx(audio);
  if (!ctx || audio.muted) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(g); g.connect(audio.master);
  osc.start(); osc.stop(ctx.currentTime + dur);
}

function noiseBurst(audio, dur, vol, filterFreq) {
  const ctx = ensureCtx(audio);
  if (!ctx || audio.muted) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = filterFreq || 1200;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(audio.master);
  src.start();
}

export function sfxPickup(audio) { tone(audio, 880, 0.12, 'sine', 0.25, 1320); }
export function sfxSwing(audio) { noiseBurst(audio, 0.14, 0.3, 2400); }
export function sfxHit(audio) { tone(audio, 180, 0.12, 'square', 0.3, 90); noiseBurst(audio, 0.08, 0.25, 900); }
export function sfxCrit(audio) { tone(audio, 520, 0.18, 'sawtooth', 0.3, 120); noiseBurst(audio, 0.12, 0.3, 1600); }
export function sfxHurt(audio) { tone(audio, 140, 0.25, 'sawtooth', 0.35, 60); }
export function sfxBuild(audio) { tone(audio, 320, 0.1, 'triangle', 0.3); setTimeout(() => tone(audio, 480, 0.12, 'triangle', 0.3), 90); }
export function sfxCook(audio) { tone(audio, 660, 0.2, 'sine', 0.2, 990); }
export function sfxDash(audio) { noiseBurst(audio, 0.18, 0.22, 700); }
export function sfxSlam(audio) { tone(audio, 70, 0.35, 'sine', 0.5, 38); noiseBurst(audio, 0.2, 0.35, 300); }
export function sfxRay(audio) { tone(audio, 1200, 0.3, 'sine', 0.15, 300); }
export function sfxDawn(audio) { tone(audio, 523, 0.5, 'sine', 0.2); setTimeout(() => tone(audio, 784, 0.6, 'sine', 0.2), 200); }

function startWind(audio) {
  const ctx = audio.ctx;
  if (!ctx) return;
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = 320;
  const g = ctx.createGain(); g.gain.value = 0.05;
  src.connect(f); f.connect(g); g.connect(audio.master);
  src.start();
  audio.windNodes = { src, g };
  // Slow swell so the wind breathes.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain); lfoGain.connect(g.gain);
  lfo.start();
}
