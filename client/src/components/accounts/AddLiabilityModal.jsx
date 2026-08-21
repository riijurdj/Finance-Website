import { useState } from 'react';
import Modal from '../common/Modal';
import { useAddLiability } from '../../hooks/useLiabilities';

const LIABILITY_TYPES = [
  { value: 'credit_card', label: 'Credit Card' },
  { value: 'personal_loan', label: 'Personal Loan' },
  { value: 'emi', label: 'EMI' },
  { value: 'other', label: 'Other' },
];

export default function AddLiabilityModal({ onClose }) {
  const addLiability = useAddLiability();
  const [name, setName] = useState('');
  const [type, setType] = useState('credit_card');
  const [balance, setBalance] = useState('');
  const [minimumPayment, setMinimumPayment] = useState('');
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await addLiability.mutateAsync({
        name, type, balance: parseFloat(balance),
        minimumPayment: minimumPayment ? parseFloat(minimumPayment) : undefined,
      });
      onClose();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to add liability.');
    }
  };

  return (
    <Modal title="Add Liability" onClose={onClose}>
      {error && <p role="alert" className="mb-3 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">{error}</p>}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="liability-name" className="mb-1 block text-xs font-medium text-text-secondary">Name</label>
          <input
            id="liability-name" type="text" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)}
            placeholder="e.g. HDFC Credit Card"
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="liability-type" className="mb-1 block text-xs font-medium text-text-secondary">Type</label>
          <select
            id="liability-type" value={type} onChange={(e) => setType(e.target.value)}
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          >
            {LIABILITY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="liability-balance" className="mb-1 block text-xs font-medium text-text-secondary">Balance owed (₹)</label>
          <input
            id="liability-balance" type="number" required min="0" step="1" value={balance}
            onChange={(e) => setBalance(e.target.value)}
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="liability-min-payment" className="mb-1 block text-xs font-medium text-text-secondary">
            Minimum payment (₹) <span className="text-text-tertiary">(optional)</span>
          </label>
          <input
            id="liability-min-payment" type="number" min="0" step="1" value={minimumPayment}
            onChange={(e) => setMinimumPayment(e.target.value)}
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={addLiability.isPending || !name || !balance}
          className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
        >
          {addLiability.isPending ? 'Adding…' : 'Add Liability'}
        </button>
      </form>
    </Modal>
  );
}
