import { useState } from 'react';
import { Pencil, Check, X, Trash2 } from 'lucide-react';
import Card from '../common/Card';
import GoalStatusBadge from './GoalStatusBadge';
import { formatINR } from '../../utils/currency';
import { formatIST } from '../../utils/date';
import { useUpdateGoal, useDeleteGoal } from '../../hooks/useGoals';

export default function GoalCard({
  _id, name, category, targetAmount, currentAmount, targetDate,
  monthlyContribution, remaining, progressPct, requiredMonthlyContribution,
  projectedCompletionDate, status,
}) {
  const updateGoal = useUpdateGoal();
  const deleteGoal = useDeleteGoal();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(currentAmount);

  const handleSave = async () => {
    const value = parseFloat(draft);
    if (!Number.isFinite(value) || value < 0) return;
    await updateGoal.mutateAsync({ id: _id, data: { currentAmount: value } });
    setEditing(false);
  };

  const handleDelete = () => {
    if (window.confirm(`Remove the "${name}" goal?`)) {
      deleteGoal.mutate(_id);
    }
  };

  return (
    <Card tier="hero">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-sm font-semibold text-text-primary">{name}</h3>
          {category && <p className="mt-0.5 text-xs text-text-tertiary">{category}</p>}
        </div>
        <div className="flex items-center gap-2">
          <GoalStatusBadge status={status} />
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

      <div className="mt-3 h-2 overflow-hidden rounded-full bg-border-subtle">
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-standard ease-standard"
          style={{ width: `${Math.min(progressPct, 100)}%` }}
        />
      </div>

      <div className="mt-2 flex items-center justify-between text-xs">
        {editing ? (
          <div className="flex items-center gap-1">
            <input
              type="number" min="0" step="1" autoFocus value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="w-28 rounded border border-border-subtle bg-bg-elevated px-1.5 py-0.5 text-xs text-text-primary focus:border-accent focus:outline-none"
            />
            <button type="button" onClick={handleSave} aria-label="Save" className="text-positive"><Check size={14} /></button>
            <button type="button" onClick={() => setEditing(false)} aria-label="Cancel" className="text-text-tertiary"><X size={14} /></button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => { setDraft(currentAmount); setEditing(true); }}
            className="tabular-nums inline-flex items-center gap-1 text-text-secondary transition-colors duration-fast hover:text-accent"
          >
            {formatINR(currentAmount)} <Pencil size={11} />
          </button>
        )}
        <span className="tabular-nums font-medium text-text-secondary">
          of {formatINR(targetAmount)} ({progressPct.toFixed(0)}%)
        </span>
      </div>

      {remaining > 0 && (targetDate || monthlyContribution > 0) && (
        <div className="mt-3 flex flex-col gap-1 border-t border-border-subtle pt-3 text-xs">
          {targetDate && (
            <div className="flex items-center justify-between">
              <span className="text-text-tertiary">Target date</span>
              <span className="text-text-secondary">{formatIST(targetDate)}</span>
            </div>
          )}
          {requiredMonthlyContribution !== null && requiredMonthlyContribution !== undefined && (
            <div className="flex items-center justify-between">
              <span className="text-text-tertiary">Required pace</span>
              <span className="tabular-nums text-text-secondary">{formatINR(requiredMonthlyContribution)}/mo</span>
            </div>
          )}
          {monthlyContribution > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-text-tertiary">Your pace</span>
              <span className="tabular-nums text-text-secondary">{formatINR(monthlyContribution)}/mo</span>
            </div>
          )}
          {!targetDate && projectedCompletionDate && (
            <div className="flex items-center justify-between">
              <span className="text-text-tertiary">Est. completion</span>
              <span className="text-text-secondary">{formatIST(projectedCompletionDate)}</span>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
