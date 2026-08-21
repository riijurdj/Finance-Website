import { useState } from 'react';
import Modal from '../common/Modal';
import StockAutocomplete from '../common/StockAutocomplete';
import { useAddStock } from '../../hooks/useWatchlist';

export default function AddToWatchlistModal({ onClose }) {
  const addStock = useAddStock();
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!selected) {
      setError('Search and select a stock first.');
      return;
    }
    try {
      await addStock.mutateAsync({ ticker: selected.ticker, name: selected.name, exchange: selected.exchange });
      onClose();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to add stock to watchlist.');
    }
  };

  return (
    <Modal title="Add to Watchlist" onClose={onClose}>
      {error && <p role="alert" className="mb-3 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">{error}</p>}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <StockAutocomplete selected={selected} onSelect={setSelected} />

        <button
          type="submit"
          disabled={addStock.isPending}
          className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
        >
          {addStock.isPending ? 'Adding…' : 'Add to Watchlist'}
        </button>
      </form>
    </Modal>
  );
}
