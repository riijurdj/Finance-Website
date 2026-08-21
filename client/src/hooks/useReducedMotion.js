import { useEffect, useState } from 'react';

// Shared by the CSS-level reduced-motion rule in tokens.css AND anything
// that needs to know it in JS (WebGL scenes can't be silenced by a CSS
// media query — the render loop itself has to check this).
export function useReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = (e) => setReduced(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return reduced;
}
