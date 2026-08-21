import { usePointerTilt } from '../../hooks/usePointerTilt';

const GLASS_TIER_CLASS = {
  ultrathin: 'glass-ultrathin',
  thin: 'glass-thin',
  regular: 'glass-regular',
  thick: 'glass-thick',
  // Translucent + glow-bordered — only meaningful inside a `.theme-blue-glass`
  // scope (tokens.css); a plain, harmless glass-regular fallback elsewhere
  // since `hero` alone wouldn't resolve any background otherwise.
  hero: 'glass-hero',
};

// The workhorse card — §3.2's "regular" tier is the default for most surfaces.
export default function Card({ tier = 'regular', className = '', children, ...props }) {
  // Called unconditionally per rules-of-hooks; the ref is only attached
  // (and its pointermove/pointerleave listeners only wired up) for hero
  // cards below, so this is a no-op for every other tier.
  const tiltRef = usePointerTilt();
  const isHero = tier === 'hero';
  return (
    <div
      ref={isHero ? tiltRef : undefined}
      className={`rounded-lg p-5 md:p-6 ${GLASS_TIER_CLASS[tier]} ${isHero ? 'glass-tilt-card' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
