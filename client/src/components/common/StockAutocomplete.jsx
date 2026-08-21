import { useState } from 'react';
import { Search } from 'lucide-react';
import { useStockSearch } from '../../hooks/useStocks';

// One shared implementation for "search a stock, pick one" — used by Portfolio's
// Add Holding modal and the Watchlist's Add Stock modal (design system §11: "one
// autocomplete implementation, not two").
export default function StockAutocomplete({ selected, onSelect, label = 'Stock', placeholder = 'Search e.g. Reliance' }) {
  const [query, setQuery] = useState('');
  const { data: results, isFetching } = useStockSearch(query);

  return (
    <div>
      <label htmlFor="stock-search" className="mb-1 block text-sm font-medium text-text-secondary">{label}</label>
      {selected ? (
        <div className="flex items-center justify-between rounded-md border border-accent bg-accent-subtle px-3 py-2 text-sm">
          <span className="text-text-primary">{selected.name} ({selected.ticker})</span>
          <button type="button" onClick={() => { onSelect(null); setQuery(''); }} className="text-xs text-accent">
            Change
          </button>
        </div>
      ) : (
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary" />
          <input
            id="stock-search" type="text" placeholder={placeholder}
            value={query} onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-md border border-border-subtle bg-bg-elevated py-2 pl-9 pr-3 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
          {query.length > 1 && (
            <div className="glass-thin absolute z-10 mt-1 max-h-48 w-full overflow-y-auto rounded-md">
              {isFetching && <p className="px-3 py-2 text-xs text-text-tertiary">Searching…</p>}
              {!isFetching && results?.length === 0 && <p className="px-3 py-2 text-xs text-text-tertiary">No matches.</p>}
              {results?.map((r) => (
                <button
                  key={r.ticker} type="button"
                  onClick={() => { onSelect(r); setQuery(''); }}
                  className="block w-full px-3 py-2 text-left text-sm text-text-primary transition-colors duration-fast hover:bg-border-subtle"
                >
                  {r.name} <span className="text-text-tertiary">({r.ticker})</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
