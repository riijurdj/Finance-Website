import { useState } from 'react';
import { Pencil, Check, X } from 'lucide-react';
import Card from '../common/Card';
import { formatINR } from '../../utils/currency';
import { useSetBudget } from '../../hooks/useExpenses';

// §7 Budget Manager spec: green < 70%, yellow 70-90%, red > 90%.
function progressColor(pct) {
  if (pct > 90) return { bar: 'bg-negative', text: 'text-negative' };
  if (pct > 70) return { bar: 'bg-warning', text: 'text-warning' };
  return { bar: 'bg-positive', text: 'text-positive' };
}

export default function BudgetCard({ category, limit, spent }) {
  const setBudget = useSetBudget();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(limit);

  // A ₹0 budget with real spending against it is the worst-case overspend
  // (any spend at all blows a zero-tolerance budget) — must read as maxed
  // out/red, not as "0%, nothing to worry about" (a real bug: spending ₹450
  // against a ₹0 budget rendered a green, empty bar before this fix).
  const pct = limit > 0 ? (spent / limit) * 100 : (spent > 0 ? 100 : 0);
  const { bar, text } = progressColor(pct);

  const handleSave = async () => {
    const value = parseFloat(draft);
    if (!Number.isFinite(value) || value < 0) return;
    await setBudget.mutateAsync({ category, limit: value });
    setEditing(false);
  };

  return (
    <Card tier="hero">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-text-primary">{category}</h3>
        {!editing && (
          <button
            type="button"
            onClick={() => { setDraft(limit); setEditing(true); }}
            aria-label={`Edit ${category} budget`}
            className="rounded-md p-1 text-text-tertiary transition-colors duration-fast hover:text-accent"
          >
            <Pencil size={13} />
          </button>
        )}
      </div>

      <div className="mt-3 h-2 overflow-hidden rounded-full bg-border-subtle">
        <div
          className={`h-full rounded-full transition-[width] duration-standard ease-standard ${bar}`}
          style={{ width: `${Math.min(pct, 100)}%` }}
        />
      </div>

      <div className="mt-2 flex items-center justify-between text-xs">
        <span className="tabular-nums text-text-secondary">{formatINR(spent)} spent</span>
        {editing ? (
          <div className="flex items-center gap-1">
            <input
              type="number" min="0" step="1" autoFocus value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="w-20 rounded border border-border-subtle bg-bg-elevated px-1.5 py-0.5 text-xs text-text-primary focus:border-accent focus:outline-none"
            />
            <button type="button" onClick={handleSave} aria-label="Save" className="text-positive"><Check size={14} /></button>
            <button type="button" onClick={() => setEditing(false)} aria-label="Cancel" className="text-text-tertiary"><X size={14} /></button>
          </div>
        ) : (
          <span className={`tabular-nums font-medium ${text}`}>of {formatINR(limit)} ({pct.toFixed(0)}%)</span>
        )}
      </div>
    </Card>
  );
}
