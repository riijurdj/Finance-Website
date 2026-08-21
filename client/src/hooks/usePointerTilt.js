import { useEffect, useRef } from 'react';
import { useReducedMotion } from './useReducedMotion';

const MAX_TILT_DEG = 4; // Updated Design.md's 3D Glass Card Behavior cap — "do not use excessive tilt"

// The CSS-transform "supporting effect" the spec explicitly allows on top
// of the genuine WebGL scene — restrained ±4° X/Y tilt + a highlight that
// tracks pointer position across the glass surface. Mutates the DOM
// directly via refs (no per-frame React state) and lets the existing
// --ease-standard CSS transition provide the spring-back, rather than
// hand-rolling a rAF lerp loop for a single element.
export function usePointerTilt() {
  const cardRef = useRef(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const el = cardRef.current;
    if (!el || reducedMotion) return undefined;

    const handleMove = (e) => {
      const rect = el.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width; // 0..1
      const py = (e.clientY - rect.top) / rect.height;
      const rotateY = (px - 0.5) * 2 * MAX_TILT_DEG;
      const rotateX = -(py - 0.5) * 2 * MAX_TILT_DEG;
      el.style.transform = `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
      el.style.setProperty('--tilt-highlight-x', `${px * 100}%`);
      el.style.setProperty('--tilt-highlight-y', `${py * 100}%`);
    };

    const handleLeave = () => {
      el.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)';
      el.style.setProperty('--tilt-highlight-x', '50%');
      el.style.setProperty('--tilt-highlight-y', '50%');
    };

    el.addEventListener('pointermove', handleMove);
    el.addEventListener('pointerleave', handleLeave);
    return () => {
      el.removeEventListener('pointermove', handleMove);
      el.removeEventListener('pointerleave', handleLeave);
    };
  }, [reducedMotion]);

  return cardRef;
}
