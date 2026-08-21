import { useState } from 'react';
import Modal from './Modal';
import { useAddTransaction } from '../../hooks/useExpenses';
import { useCategoryNames } from '../../hooks/useCategories';

const TODAY = new Date().toISOString().slice(0, 10);

export default function AddTransactionModal({ onClose }) {
  const addTransaction = useAddTransaction();
  const { data: categoryNames } = useCategoryNames();
  const [form, setForm] = useState({ type: 'expense', amount: '', category: '', description: '', date: TODAY });
  const [error, setError] = useState(null);

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await addTransaction.mutateAsync({
        type: form.type,
        amount: parseFloat(form.amount),
        category: form.category || undefined,
        description: form.description || undefined,
        date: new Date(form.date).toISOString(),
      });
      onClose();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to add transaction.');
    }
  };

  return (
    <Modal title="Quick Add" onClose={onClose}>
      {error && <p role="alert" className="mb-3 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">{error}</p>}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-2">
          {['expense', 'income'].map((t) => (
            <label
              key={t}
              className={`cursor-pointer rounded-md border px-3 py-2 text-center text-sm font-medium capitalize ${
                form.type === t ? 'border-accent bg-accent-subtle text-accent' : 'border-border-subtle text-text-secondary'
              }`}
            >
              <input type="radio" name="type" value={t} checked={form.type === t} onChange={handleChange} className="sr-only" />
              {t}
            </label>
          ))}
        </div>

        <div>
          <label htmlFor="amount" className="mb-1 block text-sm font-medium text-text-secondary">Amount (₹)</label>
          <input
            id="amount" name="amount" type="number" min="0.01" step="0.01" required
            value={form.amount} onChange={handleChange}
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="description" className="mb-1 block text-sm font-medium text-text-secondary">Description</label>
          <input
            id="description" name="description" type="text" maxLength={200}
            placeholder="e.g. Swiggy dinner order"
            value={form.description} onChange={handleChange}
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
          <p className="mt-1 text-xs text-text-tertiary">Leave category blank to auto-categorize from this.</p>
        </div>

        <div>
          <label htmlFor="category" className="mb-1 block text-sm font-medium text-text-secondary">Category (optional)</label>
          <select
            id="category" name="category" value={form.category} onChange={handleChange}
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          >
            <option value="">Auto-detect</option>
            {(categoryNames || []).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="date" className="mb-1 block text-sm font-medium text-text-secondary">Date</label>
          <input
            id="date" name="date" type="date" required value={form.date} onChange={handleChange}
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={addTransaction.isPending}
          className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
        >
          {addTransaction.isPending ? 'Adding…' : 'Add'}
        </button>
      </form>
    </Modal>
  );
}
