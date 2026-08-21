import { useState } from 'react';
import Modal from '../common/Modal';
import { useSetAlert } from '../../hooks/useWatchlist';

export default function AlertModal({ stock, onClose }) {
  const setAlert = useSetAlert();
  const [alertAbove, setAlertAbove] = useState(stock.alertAbove ?? '');
  const [alertBelow, setAlertBelow] = useState(stock.alertBelow ?? '');
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await setAlert.mutateAsync({
        ticker: stock.ticker,
        data: {
          alertAbove: alertAbove === '' ? null : parseFloat(alertAbove),
          alertBelow: alertBelow === '' ? null : parseFloat(alertBelow),
        },
      });
      onClose();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to update alert.');
    }
  };

  return (
    <Modal title={`Price Alert — ${stock.ticker}`} onClose={onClose}>
      {error && <p role="alert" className="mb-3 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">{error}</p>}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="text-xs text-text-tertiary">
          Get an in-app badge and an email when the price crosses either threshold (checked every 30 minutes
          during market hours). Leave a field blank to clear it.
        </p>

        <div>
          <label htmlFor="alertAbove" className="mb-1 block text-sm font-medium text-text-secondary">Alert above (₹)</label>
          <input
            id="alertAbove" type="number" min="0" step="0.01"
            value={alertAbove} onChange={(e) => setAlertAbove(e.target.value)}
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="alertBelow" className="mb-1 block text-sm font-medium text-text-secondary">Alert below (₹)</label>
          <input
            id="alertBelow" type="number" min="0" step="0.01"
            value={alertBelow} onChange={(e) => setAlertBelow(e.target.value)}
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={setAlert.isPending}
          className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
        >
          {setAlert.isPending ? 'Saving…' : 'Save Alert'}
        </button>
      </form>
    </Modal>
  );
}
