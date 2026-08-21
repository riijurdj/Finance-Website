import { useState } from 'react';
import Modal from '../common/Modal';
import { CADENCE_OPTIONS } from '../../constants/cadence';
import { useAddRecurringItem } from '../../hooks/useRecurring';
import { useAddSubscription } from '../../hooks/useSubscriptions';

// Shared by Recurring and Subscriptions for manually adding a confirmed
// item — isSubscription picks which mutation (and therefore which
// collection/page) the new item belongs to.
export default function AddRecurringItemModal({ isSubscription, onClose }) {
  const addRecurring = useAddRecurringItem();
  const addSubscription = useAddSubscription();
  const addMutation = isSubscription ? addSubscription : addRecurring;

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [cadence, setCadence] = useState('monthly');
  const [nextDate, setNextDate] = useState('');
  const [account, setAccount] = useState('');
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await addMutation.mutateAsync({
        name,
        category: category || undefined,
        amount: parseFloat(amount),
        cadence,
        nextDate: nextDate || undefined,
        account: account || undefined,
      });
      onClose();
    } catch (err) {
      setError(err.response?.data?.error?.message || `Failed to add ${isSubscription ? 'subscription' : 'recurring bill'}.`);
    }
  };

  return (
    <Modal title={isSubscription ? 'Add Subscription' : 'Add Recurring Bill'} onClose={onClose}>
      {error && <p role="alert" className="mb-3 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">{error}</p>}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="ri-name" className="mb-1 block text-xs font-medium text-text-secondary">Name</label>
          <input
            id="ri-name" type="text" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)}
            placeholder={isSubscription ? 'e.g. Netflix' : 'e.g. Rent'}
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <div className="flex gap-3">
          <div className="flex-1">
            <label htmlFor="ri-amount" className="mb-1 block text-xs font-medium text-text-secondary">Amount (₹)</label>
            <input
              id="ri-amount" type="number" required min="0.01" step="1" value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
            />
          </div>
          <div className="flex-1">
            <label htmlFor="ri-cadence" className="mb-1 block text-xs font-medium text-text-secondary">Cadence</label>
            <select
              id="ri-cadence" value={cadence} onChange={(e) => setCadence(e.target.value)}
              className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
            >
              {CADENCE_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex gap-3">
          <div className="flex-1">
            <label htmlFor="ri-next-date" className="mb-1 block text-xs font-medium text-text-secondary">
              Next date <span className="text-text-tertiary">(optional)</span>
            </label>
            <input
              id="ri-next-date" type="date" value={nextDate}
              onChange={(e) => setNextDate(e.target.value)}
              className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
            />
          </div>
          <div className="flex-1">
            <label htmlFor="ri-category" className="mb-1 block text-xs font-medium text-text-secondary">
              Category <span className="text-text-tertiary">(optional)</span>
            </label>
            <input
              id="ri-category" type="text" maxLength={50} value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Entertainment"
              className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="ri-account" className="mb-1 block text-xs font-medium text-text-secondary">
            Account <span className="text-text-tertiary">(optional)</span>
          </label>
          <input
            id="ri-account" type="text" maxLength={100} value={account}
            onChange={(e) => setAccount(e.target.value)}
            placeholder="e.g. HDFC Savings"
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={addMutation.isPending || !name || !amount}
          className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
        >
          {addMutation.isPending ? 'Adding…' : `Add ${isSubscription ? 'Subscription' : 'Recurring Bill'}`}
        </button>
      </form>
    </Modal>
  );
}
