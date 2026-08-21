// Tiny synthesized HUD-style chirps for the chat widget (listen start/stop,
// message received) — Web Audio oscillators, zero audio assets, zero cost.
// Not a reproduction of any existing branded sound, just a sci-fi-HUD-style
// cue in the same spirit as the reference animation.
const AudioContextAPI = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
let sharedCtx = null;

function getContext() {
  if (!AudioContextAPI) return null;
  if (!sharedCtx) sharedCtx = new AudioContextAPI();
  if (sharedCtx.state === 'suspended') sharedCtx.resume().catch(() => {});
  return sharedCtx;
}

function tone(ctx, { freqFrom, freqTo, startTime, duration, gain = 0.06 }) {
  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freqFrom, startTime);
  osc.frequency.exponentialRampToValueAtTime(freqTo, startTime + duration);
  gainNode.gain.setValueAtTime(0, startTime);
  gainNode.gain.linearRampToValueAtTime(gain, startTime + 0.01);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  osc.connect(gainNode).connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

export function playListenStart() {
  const ctx = getContext();
  if (!ctx) return;
  tone(ctx, { freqFrom: 520, freqTo: 880, startTime: ctx.currentTime, duration: 0.12 });
}

export function playListenStop() {
  const ctx = getContext();
  if (!ctx) return;
  tone(ctx, { freqFrom: 780, freqTo: 420, startTime: ctx.currentTime, duration: 0.12 });
}

export function playMessageTick() {
  const ctx = getContext();
  if (!ctx) return;
  tone(ctx, { freqFrom: 660, freqTo: 660, startTime: ctx.currentTime, duration: 0.06, gain: 0.04 });
}
