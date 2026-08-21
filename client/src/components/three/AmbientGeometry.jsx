import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

// Midground "holographic rings + technical geometry" layer (Updated Design.md's
// 3D Visual System §Ambient 3D Objects / §3D Layer Structure). Pure ref-mutation
// rotation inside useFrame — no React state, no re-renders — is the standard
// r3f performance pattern; reduced-motion freezes the rotation increment to 0
// rather than unmounting the meshes, so the static composition is preserved.
export default function AmbientGeometry({ reducedMotion }) {
  const ringOuter = useRef(null);
  const ringMiddle = useRef(null);
  const ringInner = useRef(null);
  const core = useRef(null);

  useFrame((_, delta) => {
    if (reducedMotion) return;
    const d = Math.min(delta, 0.05); // clamp on tab-refocus jumps
    if (ringOuter.current) ringOuter.current.rotation.z += d * 0.06;
    if (ringMiddle.current) ringMiddle.current.rotation.x += d * 0.09;
    if (ringInner.current) ringInner.current.rotation.y -= d * 0.14;
    if (core.current) {
      core.current.rotation.y += d * 0.1;
      core.current.rotation.x += d * 0.04;
    }
  });

  return (
    <group position={[1.6, 0.2, -3]}>
      <mesh ref={ringOuter} rotation={[Math.PI / 2.4, 0, 0]}>
        <torusGeometry args={[2.4, 0.012, 8, 96]} />
        <meshBasicMaterial color="#00F0FF" transparent opacity={0.35} />
      </mesh>
      <mesh ref={ringMiddle} rotation={[Math.PI / 3, Math.PI / 5, 0]}>
        <torusGeometry args={[1.85, 0.01, 8, 96]} />
        <meshBasicMaterial color="#00F0FF" transparent opacity={0.22} />
      </mesh>
      <mesh ref={ringInner} rotation={[Math.PI / 2, 0, Math.PI / 6]}>
        <torusGeometry args={[1.3, 0.014, 8, 64]} />
        <meshBasicMaterial color="#FFB020" transparent opacity={0.28} />
      </mesh>
      <mesh ref={core}>
        <icosahedronGeometry args={[0.55, 1]} />
        <meshStandardMaterial
          color="#00F0FF"
          wireframe
          emissive="#00F0FF"
          emissiveIntensity={0.4}
          transparent
          opacity={0.5}
        />
      </mesh>
    </group>
  );
}
