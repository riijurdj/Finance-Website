import { useEffect } from 'react';
import { X } from 'lucide-react';

// Centered on desktop, full-width bottom sheet on mobile (§6) — thumb-reach
// beats a centered box wasting edge space on a narrow viewport.
export default function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKeyDown = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-center">
      <div
        className="glass-thick animate-modal-in w-full rounded-t-xl p-6 md:max-w-md md:rounded-xl"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-text-primary">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1 text-text-secondary transition-colors duration-fast hover:bg-border-subtle"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
