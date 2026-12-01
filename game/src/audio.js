// Emberfall Vale — sound. One job: tiny synthesized blips (WebAudio, no
// audio files), started only after the player's first click.

let audioCtx = null;

export function ensureAudio() {
  if (audioCtx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AC();
  } catch {
    audioCtx = null;
  }
}

function blip(freq, dur, type, gain) {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  osc.connect(g);
  g.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + dur);
}

export const sfx = {
  chop() { blip(180, 0.09, 'square', 0.08); blip(90, 0.12, 'triangle', 0.1); },
  pickup() { blip(660, 0.08, 'sine', 0.09); blip(880, 0.1, 'sine', 0.07); },
  build() { blip(220, 0.1, 'triangle', 0.1); blip(330, 0.14, 'triangle', 0.09); },
  hurt() { blip(140, 0.2, 'sawtooth', 0.12); },
  wolfDie() { blip(320, 0.25, 'sawtooth', 0.08); blip(160, 0.3, 'sawtooth', 0.07); },
  night() { blip(98, 0.6, 'sine', 0.1); blip(147, 0.6, 'sine', 0.06); },
  eat() { blip(520, 0.07, 'sine', 0.08); },
};
