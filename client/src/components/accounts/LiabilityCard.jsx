import { useState } from 'react';
import { Pencil, Check, X, Trash2 } from 'lucide-react';
import Card from '../common/Card';
import { formatINR } from '../../utils/currency';
import { formatIST } from '../../utils/date';
import { useUpdateLiability, useDeleteLiability } from '../../hooks/useLiabilities';

const TYPE_LABELS = { credit_card: 'Credit Card', personal_loan: 'Personal Loan', emi: 'EMI', other: 'Other' };

export default function LiabilityCard({ _id, name, type, balance, minimumPayment, lastUpdated }) {
  const updateLiability = useUpdateLiability();
  const deleteLiability = useDeleteLiability();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(balance);

  const handleSave = async () => {
    const value = parseFloat(draft);
    if (!Number.isFinite(value) || value < 0) return;
    await updateLiability.mutateAsync({ id: _id, data: { balance: value } });
    setEditing(false);
  };

  const handleDelete = () => {
    if (window.confirm(`Remove ${name} from your liabilities?`)) {
      deleteLiability.mutate(_id);
    }
  };

  return (
    <Card tier="hero">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-sm font-semibold text-text-primary">{name}</h3>
          <p className="mt-0.5 text-xs text-text-tertiary">
            {TYPE_LABELS[type]}{minimumPayment ? ` · Min. ${formatINR(minimumPayment)}/mo` : ''}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {!editing && (
            <button
              type="button"
              onClick={() => { setDraft(balance); setEditing(true); }}
              aria-label={`Edit ${name} balance`}
              className="rounded-md p-1 text-text-tertiary transition-colors duration-fast hover:text-accent"
            >
              <Pencil size={13} />
            </button>
          )}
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

      <div className="mt-3 flex items-center justify-between">
        {editing ? (
          <div className="flex items-center gap-1">
            <input
              type="number" min="0" step="1" autoFocus value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="w-28 rounded border border-border-subtle bg-bg-elevated px-1.5 py-0.5 text-sm text-text-primary focus:border-accent focus:outline-none"
            />
            <button type="button" onClick={handleSave} aria-label="Save" className="text-positive"><Check size={16} /></button>
            <button type="button" onClick={() => setEditing(false)} aria-label="Cancel" className="text-text-tertiary"><X size={16} /></button>
          </div>
        ) : (
          <p className="tabular-nums text-xl font-bold text-negative">{formatINR(balance)}</p>
        )}
      </div>

      <p className="mt-2 text-xs text-text-tertiary">Updated {formatIST(lastUpdated)}</p>
    </Card>
  );
}
