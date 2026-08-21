import { useState } from 'react';
import Modal from '../common/Modal';
import { useAddAccount } from '../../hooks/useAccounts';

const ACCOUNT_TYPES = [
  { value: 'bank', label: 'Bank' },
  { value: 'cash', label: 'Cash' },
  { value: 'fd', label: 'Fixed Deposit' },
  { value: 'other_asset', label: 'Other Asset' },
];

export default function AddAccountModal({ onClose }) {
  const addAccount = useAddAccount();
  const [name, setName] = useState('');
  const [type, setType] = useState('bank');
  const [balance, setBalance] = useState('');
  const [institution, setInstitution] = useState('');
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await addAccount.mutateAsync({
        name, type, balance: parseFloat(balance), institution: institution || undefined,
      });
      onClose();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to add account.');
    }
  };

  return (
    <Modal title="Add Account" onClose={onClose}>
      {error && <p role="alert" className="mb-3 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">{error}</p>}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="account-name" className="mb-1 block text-xs font-medium text-text-secondary">Name</label>
          <input
            id="account-name" type="text" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)}
            placeholder="e.g. HDFC Savings"
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="account-type" className="mb-1 block text-xs font-medium text-text-secondary">Type</label>
          <select
            id="account-type" value={type} onChange={(e) => setType(e.target.value)}
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          >
            {ACCOUNT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="account-balance" className="mb-1 block text-xs font-medium text-text-secondary">Balance (₹)</label>
          <input
            id="account-balance" type="number" required min="0" step="1" value={balance}
            onChange={(e) => setBalance(e.target.value)}
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="account-institution" className="mb-1 block text-xs font-medium text-text-secondary">
            Institution <span className="text-text-tertiary">(optional)</span>
          </label>
          <input
            id="account-institution" type="text" maxLength={100} value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            placeholder="e.g. HDFC Bank"
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={addAccount.isPending || !name || !balance}
          className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
        >
          {addAccount.isPending ? 'Adding…' : 'Add Account'}
        </button>
      </form>
    </Modal>
  );
}
