import { useState } from 'react';
import { Pencil, Check, X, Trash2 } from 'lucide-react';
import Card from '../common/Card';
import { formatINR } from '../../utils/currency';
import { formatIST } from '../../utils/date';
import { CADENCE_LABEL } from '../../constants/cadence';
import { useUpdateRecurringItem, useDeleteRecurringItem } from '../../hooks/useRecurring';
import { useUpdateSubscription, useDeleteSubscription } from '../../hooks/useSubscriptions';

// Shared by Recurring and Subscriptions — mirrors GoalCard's inline-edit
// pattern for the amount field.
export default function ConfirmedItemCard({ item, isSubscription }) {
  const { _id, name, category, amount, cadence, nextDate, account, active } = item;

  const updateRecurring = useUpdateRecurringItem();
  const deleteRecurring = useDeleteRecurringItem();
  const updateSubscription = useUpdateSubscription();
  const deleteSubscription = useDeleteSubscription();
  const updateMutation = isSubscription ? updateSubscription : updateRecurring;
  const deleteMutation = isSubscription ? deleteSubscription : deleteRecurring;

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(amount);

  const handleSave = async () => {
    const value = parseFloat(draft);
    if (!Number.isFinite(value) || value <= 0) return;
    await updateMutation.mutateAsync({ id: _id, data: { amount: value } });
    setEditing(false);
  };

  const handleToggleActive = () => {
    updateMutation.mutate({ id: _id, data: { active: !active } });
  };

  const handleDelete = () => {
    if (window.confirm(`Remove "${name}"?`)) {
      deleteMutation.mutate(_id);
    }
  };

  return (
    <Card tier="hero" className={active ? '' : 'opacity-60'}>
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-sm font-semibold text-text-primary">{name}</h3>
          <p className="mt-0.5 text-xs text-text-tertiary">
            {category && `${category} · `}{CADENCE_LABEL[cadence] || cadence}
            {account && ` · ${account}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleActive}
            className={`rounded-sm px-2 py-1 text-[11px] font-medium uppercase tracking-wide transition-colors duration-fast ${
              active ? 'bg-positive-bg text-positive' : 'bg-border-subtle text-text-tertiary'
            }`}
          >
            {active ? 'Active' : 'Paused'}
          </button>
          <button
            type="button"
            onClick={handleDelete}
            aria-label={`Delete ${name}`}
            className="rounded-md p-1 text-text-tertiary transition-colors duration-fast hover:text-negative"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs">
        {editing ? (
          <div className="flex items-center gap-1">
            <input
              type="number" min="0.01" step="1" autoFocus value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="w-28 rounded border border-border-subtle bg-bg-elevated px-1.5 py-0.5 text-xs text-text-primary focus:border-accent focus:outline-none"
            />
            <button type="button" onClick={handleSave} aria-label="Save" className="text-positive"><Check size={14} /></button>
            <button type="button" onClick={() => setEditing(false)} aria-label="Cancel" className="text-text-tertiary"><X size={14} /></button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => { setDraft(amount); setEditing(true); }}
            className="tabular-nums inline-flex items-center gap-1 text-text-secondary transition-colors duration-fast hover:text-accent"
          >
            {formatINR(amount)} <Pencil size={11} />
          </button>
        )}
        {nextDate && <span className="text-text-tertiary">Next: {formatIST(nextDate)}</span>}
      </div>
    </Card>
  );
}
