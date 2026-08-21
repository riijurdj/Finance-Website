# compressed/phase2-landing-3d.md
Scope: Landing page (`/`) ONLY — Login/Register unchanged this round, every other page unaffected
Files: client/src/components/three/{LandingScene,AmbientGeometry,CameraRig}.jsx (new), client/src/hooks/{usePointerTilt,useReducedMotion}.js (new), client/src/pages/Landing.jsx (rewritten), client/src/styles/authTheme.css (+.auth-tilt-card)
Deps: three, @react-three/fiber@8, @react-three/drei@9 (free, MIT) — installed but only imported from Landing's own lazy-loaded chunk
Source: user-supplied "3D Visual System" spec, appended into Updated Design.md (repo root) as a new section after "Elevation & Depth"
Pattern: r3f's built-in state.pointer for parallax (no extra event listeners); useFrame ref-mutation for all animation (no React state, no re-renders); usePointerTilt does the card's own CSS-transform tilt via direct DOM refs — the spec's explicitly-allowed "supporting effect" on top of the genuine WebGL scene, not a replacement for it
Performance: dpr capped [1,1.5]; frameloop toggled 'never'/'always' on document.visibilitychange; useReducedMotion (matchMedia) freezes rotation/parallax/particles without unmounting
Gotcha: Landing's JS chunk grew ~2.5kB → 878.97kB (237.12kB gzipped) from Three.js — real, expected cost of genuine WebGL per the spec's own "no CSS/SVG fakes" rule, isolated to Landing's chunk only, not paid by any other route
