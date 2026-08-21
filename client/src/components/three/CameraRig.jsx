import { useFrame, useThree } from '@react-three/fiber';

// Restrained pointer parallax (Updated Design.md: "camera movement must
// remain restrained and cinematic... do not rotate the entire interface
// aggressively"). r3f tracks normalized pointer position (-1..1) on
// state.pointer automatically — no extra event listeners needed. Lerped,
// not snapped, and clamped to a small offset so it reads as presence, not
// cursor-chasing.
const MAX_OFFSET = 0.6;
const LERP = 0.04;

export default function CameraRig({ reducedMotion }) {
  const { camera, pointer } = useThree();

  useFrame(() => {
    if (reducedMotion) {
      camera.position.x = 0;
      camera.position.y = 0;
      camera.lookAt(0, 0, 0);
      return;
    }
    const targetX = pointer.x * MAX_OFFSET;
    const targetY = pointer.y * MAX_OFFSET * 0.5;
    camera.position.x += (targetX - camera.position.x) * LERP;
    camera.position.y += (targetY - camera.position.y) * LERP;
    camera.lookAt(0, 0, 0);
  });

  return null;
}
