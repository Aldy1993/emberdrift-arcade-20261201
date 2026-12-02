// EMBERDRIFT — game/src/audio.js
// One job: every sound in the game, synthesised live with WebAudio. No audio
// files, no network. Each effect is one small oscillator/noise recipe.

/** Lazily created on the first user gesture (browsers block audio before it). */
export function createAudio() {
  return {
    ctx: null,
    muted: false,
    master: null,
  };
}

function ensure(audio) {
  if (audio.ctx) return true;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.22;
    audio.master.connect(audio.ctx.destination);
    return true;
  } catch {
    return false;
  }
}

export function resumeAudio(audio) {
  if (ensure(audio) && audio.ctx.state === 'suspended') audio.ctx.resume();
}

function tone(audio, freq, dur, type, vol, slideTo) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(audio, dur, vol, filterFreq) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime;
  const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
  const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audio.ctx.createBufferSource();
  src.buffer = buf;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.master);
  src.start(t);
}

export const sfx = {
  shoot(audio) { tone(audio, 880, 0.08, 'square', 0.10, 320); },
  pickup(audio, combo) {
    const base = 520 + Math.min(combo, 5) * 70;
    tone(audio, base, 0.12, 'sine', 0.16, base * 1.6);
    tone(audio, base * 2, 0.1, 'sine', 0.07, base * 2.4);
  },
  explode(audio) { noise(audio, 0.28, 0.30, 900); tone(audio, 160, 0.25, 'sawtooth', 0.12, 40); },
  hit(audio) { noise(audio, 0.35, 0.35, 600); tone(audio, 220, 0.3, 'sawtooth', 0.18, 50); },
  dash(audio) { noise(audio, 0.16, 0.18, 2400); tone(audio, 300, 0.14, 'sine', 0.10, 900); },
  waveClear(audio) {
    tone(audio, 523, 0.12, 'triangle', 0.14);
    setTimeout(() => tone(audio, 659, 0.12, 'triangle', 0.14), 110);
    setTimeout(() => tone(audio, 784, 0.2, 'triangle', 0.16), 220);
  },
  waveStart(audio) { tone(audio, 392, 0.15, 'triangle', 0.12, 523); },
  gameOver(audio) {
    tone(audio, 330, 0.3, 'sawtooth', 0.14, 220);
    setTimeout(() => tone(audio, 220, 0.4, 'sawtooth', 0.14, 110), 280);
    setTimeout(() => tone(audio, 147, 0.7, 'sawtooth', 0.14, 55), 560);
  },
  click(audio) { tone(audio, 660, 0.06, 'sine', 0.12); },
};

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
