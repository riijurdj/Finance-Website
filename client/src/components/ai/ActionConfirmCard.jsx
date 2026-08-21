import { useEffect, useState } from 'react';
import { Check, X, RotateCcw, Sparkles } from 'lucide-react';
import { useConfirmAction, useUndoAction } from '../../hooks/useActions';

// Sprint 7 — renders the propose → confirm → undo cycle inline in the AI
// Advisor's message stream (17_product_strategy.md §10's "confirm/audit/undo,
// never let it write anything the user didn't explicitly ask for"). Local
// state only tracks what the USER sees; the server's AuditLog is the actual
// source of truth for whether anything executed.
function useCountdown(expiresAt) {
  const [secondsLeft, setSecondsLeft] = useState(() => Math.max(0, Math.round((new Date(expiresAt) - Date.now()) / 1000)));

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const interval = setInterval(() => {
      setSecondsLeft(Math.max(0, Math.round((new Date(expiresAt) - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(interval);
  }, [expiresAt, secondsLeft]);

  return secondsLeft;
}

export default function ActionConfirmCard({ action }) {
  const [status, setStatus] = useState(action.status); // 'proposed' | 'cancelled' | 'executed' | 'undone'
  const [undoExpiresAt, setUndoExpiresAt] = useState(action.undoExpiresAt);
  const confirmAction = useConfirmAction();
  const undoAction = useUndoAction();
  const secondsLeft = useCountdown(undoExpiresAt);

  const handleConfirm = () => {
    confirmAction.mutate(action._id, {
      onSuccess: (updated) => {
        setStatus('executed');
        setUndoExpiresAt(updated.undoExpiresAt);
      },
    });
  };

  const handleUndo = () => {
    undoAction.mutate(action._id, { onSuccess: () => setStatus('undone') });
  };

  if (status === 'cancelled') {
    return <p className="text-xs text-text-tertiary">Cancelled — nothing changed.</p>;
  }

  if (status === 'undone') {
    return <p className="text-xs text-text-tertiary">Undone — reverted to how it was.</p>;
  }

  if (status === 'executed') {
    const canUndo = secondsLeft > 0;
    return (
      <div className="glass-ultrathin glass-glow rounded-lg px-3 py-2.5">
        <p className="flex items-center gap-1.5 text-xs font-medium text-positive">
          <Check size={13} aria-hidden="true" /> Done.
        </p>
        {canUndo && (
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoAction.isPending}
            className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-accent transition-colors duration-fast hover:underline disabled:opacity-50"
          >
            <RotateCcw size={12} aria-hidden="true" /> Undo ({secondsLeft}s)
          </button>
        )}
        {undoAction.isError && <p className="mt-1 text-xs text-negative">Couldn't undo — the window may have expired.</p>}
      </div>
    );
  }

  return (
    <div className="glass-ultrathin rounded-lg px-3 py-2.5">
      <p className="flex items-start gap-1.5 text-xs text-text-primary">
        <Sparkles size={13} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" /> {action.humanReadable}
      </p>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={confirmAction.isPending}
          className="inline-flex items-center gap-1 rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
        >
          <Check size={12} aria-hidden="true" /> Confirm
        </button>
        <button
          type="button"
          onClick={() => setStatus('cancelled')}
          disabled={confirmAction.isPending}
          className="inline-flex items-center gap-1 rounded-md border border-border-subtle px-2.5 py-1 text-xs font-medium text-text-secondary transition-colors duration-fast hover:bg-border-subtle disabled:opacity-50"
        >
          <X size={12} aria-hidden="true" /> Cancel
        </button>
      </div>
      {confirmAction.isError && <p className="mt-1.5 text-xs text-negative">Couldn't confirm — try again.</p>}
    </div>
  );
}
