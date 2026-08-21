import { Plus } from 'lucide-react';

// §6 FAB spec — bottom-center above the mobile tab bar on mobile. On
// desktop it sits bottom-LEFT at the same `bottom-6` offset as the global
// ChatWidget orb (bottom-right) for left/right symmetry — originally both
// were right-anchored (`right-8`/`right-6`) with the same 56px footprint,
// which nearly fully overlapped and let the orb's higher z-index hide this
// button underneath it entirely; moving to the opposite corner at a
// matching offset both fixes the collision and reads as a deliberate
// mirrored pair. `left-64` (not `left-6`) — this button is `fixed` to the
// viewport, not the content column, so a small left offset landed it
// directly on top of the Sidebar's own account footer (name/log out link);
// `left-64` clears the Sidebar's `w-56` (224px) width with a matching
// visual margin instead.
export default function FAB({ onClick, label = 'Quick add' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="glass-thick glass-glow glass-glow-pulse fixed bottom-20 left-1/2 -translate-x-1/2 z-30 flex h-14 w-14 items-center justify-center rounded-full text-accent transition-transform duration-fast hover:-translate-y-0.5 active:scale-[0.97] md:bottom-6 md:left-64 md:translate-x-0"
    >
      <Plus size={24} />
    </button>
  );
}
