import { Suspense, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import AmbientGeometry from './AmbientGeometry';
import CameraRig from './CameraRig';
import { useReducedMotion } from '../../hooks/useReducedMotion';

// Genuine WebGL 3D background — real PerspectiveCamera, depth-separated
// layers, ambient geometry, GPU-instanced particles (drei's Sparkles),
// cyan+amber lighting, restrained pointer parallax. Per Updated Design.md's
// "3D Visual System" §Implementation Rule: this is the actual
// spatial-rendering layer the spec requires; a page's own glass cards
// supply their OWN CSS-transform tilt as the allowed "supporting effect"
// on top of this, not a substitute for it.
//
// `mode="absolute"` (default) fills its own positioned ancestor — used by
// Landing's single-viewport hero. `mode="fixed"` instead covers the whole
// browser viewport regardless of page scroll height and where in the DOM
// it's mounted — used by scrollable in-app pages (Dashboard/Portfolio/
// Expenses/Settings), each of which renders this once behind their own
// content. `density="full"|"reduced"` trims particle count/opacity for
// pages where the scene runs for as long as a work session, not a brief
// hero visit — same visual language, lighter footprint.
export default function LandingScene({ mode = 'absolute', density = 'full' }) {
  const reducedMotion = useReducedMotion();
  const reduced = density === 'reduced';
  // Performance §: pause the render loop entirely when the tab isn't
  // visible — a WebGL scene has no reason to keep animating in a
  // backgrounded tab.
  const [frameloop, setFrameloop] = useState('always');

  useEffect(() => {
    const handleVisibility = () => setFrameloop(document.hidden ? 'never' : 'always');
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  return (
    <Canvas
      className="pointer-events-none"
      camera={{ position: [0, 0, 8], fov: 45 }}
      dpr={[1, 1.5]}
      gl={{ alpha: true, antialias: true }}
      frameloop={frameloop}
      style={mode === 'fixed' ? { position: 'fixed', inset: 0, zIndex: 0 } : { position: 'absolute', inset: 0 }}
    >
      <ambientLight intensity={0.3} />
      <pointLight position={[4, 2, 3]} color="#00F0FF" intensity={reduced ? 1.6 : 2.2} distance={12} />
      <pointLight position={[-3, -2, 2]} color="#FFB020" intensity={reduced ? 0.7 : 1.1} distance={10} />

      <CameraRig reducedMotion={reducedMotion} />

      <Suspense fallback={null}>
        <AmbientGeometry reducedMotion={reducedMotion} />
        <Sparkles
          count={reducedMotion ? 20 : reduced ? 40 : 70}
          scale={[9, 6, 6]}
          size={2}
          speed={reducedMotion ? 0 : 0.25}
          opacity={reduced ? 0.35 : 0.55}
          color="#00F0FF"
          position={[0, 0, -4]}
        />
        <Sparkles
          count={reducedMotion ? 8 : reduced ? 14 : 24}
          scale={[8, 5, 5]}
          size={1.6}
          speed={reducedMotion ? 0 : 0.15}
          opacity={reduced ? 0.25 : 0.4}
          color="#FFB020"
          position={[0, 0, -5]}
        />
      </Suspense>
    </Canvas>
  );
}
