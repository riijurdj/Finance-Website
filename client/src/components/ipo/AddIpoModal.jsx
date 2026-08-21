import { useState } from 'react';
import { Search, Plus } from 'lucide-react';
import Modal from '../common/Modal';
import { useIpoSearch, useWatchIpo } from '../../hooks/useIpo';

// Manual add is a dynamic search-and-pick over real Finnhub IPO calendar
// data, never free-text typing — per the sprint's decided IPO Tracker design
// (see finance-dashboard/19_sprint6_actions_reports_ipo_plan.md).
export default function AddIpoModal({ onClose }) {
  const [query, setQuery] = useState('');
  const { data: results, isFetching } = useIpoSearch(query);
  const watchIpo = useWatchIpo();
  const [error, setError] = useState(null);

  const handlePick = async (ipo) => {
    setError(null);
    try {
      await watchIpo.mutateAsync({
        name: ipo.name, symbol: ipo.symbol, expectedDate: ipo.date, priceRange: ipo.priceRange, status: ipo.status, source: 'manual',
      });
      onClose();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to track this IPO.');
    }
  };

  return (
    <Modal title="Track an IPO" onClose={onClose}>
      {error && <p role="alert" className="mb-3 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">{error}</p>}

      <label htmlFor="ipo-search" className="mb-1 block text-sm font-medium text-text-secondary">Search IPOs</label>
      <div className="relative">
        <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary" />
        <input
          id="ipo-search" type="text" placeholder="Search by company name or symbol"
          value={query} onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-md border border-border-subtle bg-bg-elevated py-2 pl-9 pr-3 text-sm text-text-primary focus:border-accent focus:outline-none"
        />
      </div>

      {query.length > 1 && (
        <div className="mt-2 max-h-64 overflow-y-auto rounded-md border border-border-subtle">
          {isFetching && <p className="px-3 py-2 text-xs text-text-tertiary">Searching…</p>}
          {!isFetching && results?.length === 0 && <p className="px-3 py-2 text-xs text-text-tertiary">No matching IPOs found.</p>}
          {results?.map((ipo) => (
            <button
              key={`${ipo.symbol || ipo.name}-${ipo.date}`}
              type="button"
              onClick={() => handlePick(ipo)}
              disabled={watchIpo.isPending}
              className="flex w-full items-center justify-between gap-2 border-b border-border-subtle px-3 py-2 text-left text-sm last:border-0 transition-colors duration-fast hover:bg-border-subtle disabled:opacity-50"
            >
              <span>
                <span className="text-text-primary">{ipo.name}</span>
                {ipo.symbol && <span className="text-text-tertiary"> ({ipo.symbol})</span>}
                <span className="block text-xs text-text-tertiary">{ipo.date}{ipo.priceRange ? ` · ₹${ipo.priceRange}` : ''}</span>
              </span>
              <Plus size={14} className="shrink-0 text-accent" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
