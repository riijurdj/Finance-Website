import { useState } from 'react';
import { Trash2, ArrowUpCircle, ArrowDownCircle, X, Plus } from 'lucide-react';
import { formatINR } from '../../utils/currency';
import { formatIST } from '../../utils/date';
import { useDeleteTransaction, useUpdateTransaction } from '../../hooks/useExpenses';
import TagPickerModal from './TagPickerModal';

function TagRow({ transaction }) {
  const updateTransaction = useUpdateTransaction();
  const [editingId, setEditingId] = useState(null);
  const tags = transaction.tags || [];

  const removeTag = (name) => {
    updateTransaction.mutate({ id: transaction._id, data: { tags: tags.filter((t) => t !== name) } });
  };

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
      {tags.map((name) => (
        <span
          key={name}
          className="inline-flex items-center gap-1 rounded-full bg-border-subtle px-2 py-0.5 text-[11px] font-medium text-text-secondary"
        >
          {name}
          <button
            type="button"
            onClick={() => removeTag(name)}
            aria-label={`Remove tag ${name}`}
            className="text-text-tertiary transition-colors duration-fast hover:text-negative"
          >
            <X size={10} />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={() => setEditingId(transaction._id)}
        aria-label="Edit tags"
        className="inline-flex items-center rounded-full border border-border-subtle p-0.5 text-text-tertiary transition-colors duration-fast hover:bg-border-subtle hover:text-text-primary"
      >
        <Plus size={10} />
      </button>
      {editingId && (
        <TagPickerModal transactionId={transaction._id} currentTags={tags} onClose={() => setEditingId(null)} />
      )}
    </div>
  );
}

export default function TransactionList({ transactions }) {
  const deleteTransaction = useDeleteTransaction();

  const handleDelete = (id, description) => {
    if (window.confirm(`Delete "${description || 'this transaction'}"?`)) {
      deleteTransaction.mutate(id);
    }
  };

  return (
    <div className="flex flex-col divide-y divide-border-subtle">
      {transactions.map((t) => {
        const Icon = t.type === 'income' ? ArrowUpCircle : ArrowDownCircle;
        return (
          <div key={t._id} className="flex items-center gap-3 py-3">
            <Icon size={20} className={t.type === 'income' ? 'text-positive' : 'text-negative'} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-text-primary">{t.description || t.category || 'Uncategorized'}</p>
              <p className="text-xs text-text-tertiary">
                {t.category ? `${t.category} · ` : ''}{formatIST(t.date)}
                {t.aiCategorized && <span className="ml-1 text-accent">· auto</span>}
              </p>
              <TagRow transaction={t} />
            </div>
            <span className={`tabular-nums text-sm font-medium ${t.type === 'income' ? 'text-positive' : 'text-text-primary'}`}>
              {t.type === 'income' ? '+' : '-'}{formatINR(t.amount)}
            </span>
            <button
              type="button"
              onClick={() => handleDelete(t._id, t.description)}
              aria-label="Delete transaction"
              className="rounded-md p-1.5 text-text-tertiary transition-colors duration-fast hover:text-negative"
            >
              <Trash2 size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
