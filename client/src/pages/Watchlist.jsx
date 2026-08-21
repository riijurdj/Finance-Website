import { useState } from 'react';
import { Plus, ListPlus } from 'lucide-react';
import Card from '../components/common/Card';
import Skeleton from '../components/common/Skeleton';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import WatchlistTable from '../components/trading/WatchlistTable';
import AddToWatchlistModal from '../components/trading/AddToWatchlistModal';
import { useWatchlist } from '../hooks/useWatchlist';

export default function Watchlist() {
  const { data: stocks, isLoading, isError, refetch } = useWatchlist();
  const [showAddModal, setShowAddModal] = useState(false);

  if (isError) {
    return <ErrorState message="Couldn't load your watchlist." onRetry={refetch} />;
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-text-primary">Watchlist</h1>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="hidden items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] md:inline-flex"
        >
          <Plus size={16} /> Add Stock
        </button>
      </div>

      <div className="mt-6">
        <Card tier="hero">
          {isLoading ? (
            <div className="flex flex-col gap-2">
              {[1, 2, 3].map((i) => <Skeleton key={i} shape="row" />)}
            </div>
          ) : stocks.length === 0 ? (
            <EmptyState
              icon={ListPlus}
              message="No stocks in your watchlist yet — add one to start tracking signals and price alerts."
              actionLabel="Add Stock"
              onAction={() => setShowAddModal(true)}
            />
          ) : (
            <WatchlistTable stocks={stocks} />
          )}
        </Card>
      </div>

      <button
        type="button"
        onClick={() => setShowAddModal(true)}
        aria-label="Add Stock"
        className="glass-thick fixed bottom-20 left-1/2 -translate-x-1/2 z-30 flex h-14 w-14 items-center justify-center rounded-full text-accent shadow-lg transition-transform duration-fast hover:-translate-y-0.5 active:scale-[0.97] md:hidden"
      >
        <Plus size={24} />
      </button>

      {showAddModal && <AddToWatchlistModal onClose={() => setShowAddModal(false)} />}
    </div>
  );
}
