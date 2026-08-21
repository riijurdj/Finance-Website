import { useCallback, useRef, useState } from 'react';

const AudioContextAPI = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
const isSupported = Boolean(AudioContextAPI && navigator.mediaDevices?.getUserMedia);

// Drives the HUD orb's "reacts to your voice while listening" glow — a
// SEPARATE mic tap from SpeechRecognition (which never exposes raw audio),
// via a plain getUserMedia + AnalyserNode. Client-side only, no server
// round-trip, no cost. `level` is a smoothed 0..1 value, updated at ~30fps
// (not every animation frame) to keep re-renders cheap for a small widget.
export function useVoiceLevel() {
  const [level, setLevel] = useState(0);
  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const rafRef = useRef(null);
  const lastUpdateRef = useRef(0);
  const smoothedRef = useRef(0);

  const stop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    analyserRef.current = null;
    smoothedRef.current = 0;
    setLevel(0);
  }, []);

  const start = useCallback(async () => {
    if (!isSupported || audioCtxRef.current) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const audioCtx = new AudioContextAPI();
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      audioCtx.createMediaStreamSource(stream).connect(analyser);
      audioCtxRef.current = audioCtx;
      analyserRef.current = analyser;

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = (now) => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((sum, v) => sum + v, 0) / data.length / 255;
        // Exponential smoothing so the orb pulses instead of jittering frame-to-frame.
        smoothedRef.current = smoothedRef.current * 0.7 + avg * 0.3;
        if (now - lastUpdateRef.current > 33) {
          setLevel(smoothedRef.current);
          lastUpdateRef.current = now;
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // Mic permission denied or unavailable — the orb just stays idle-styled.
    }
  }, []);

  return { level, isSupported, start, stop };
}
