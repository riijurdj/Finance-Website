import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ListPlus } from 'lucide-react';
import Card from '../components/common/Card';
import Skeleton from '../components/common/Skeleton';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import DisclaimerBanner from '../components/trading/DisclaimerBanner';
import SignalFilterBar from '../components/trading/SignalFilterBar';
import SignalCard from '../components/trading/SignalCard';
import TrackRecordCard from '../components/trading/TrackRecordCard';
import BacktestPanel from '../components/trading/BacktestPanel';
import { useSignals } from '../hooks/useSignals';
import { ROUTES } from '../constants/routes';

export default function Trading() {
  const { data: signals, isLoading, isError, refetch } = useSignals();
  const [filter, setFilter] = useState('ALL');
  const navigate = useNavigate();

  const filtered = useMemo(() => {
    if (!signals) return [];
    return filter === 'ALL' ? signals : signals.filter((s) => s.signal === filter);
  }, [signals, filter]);

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-text-primary">Market Signals</h1>
        <Link
          to={ROUTES.WATCHLIST}
          className="hidden items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] md:inline-flex"
        >
          <ListPlus size={16} /> Manage Watchlist
        </Link>
      </div>

      <div className="mt-4">
        <DisclaimerBanner />
      </div>

      <div className="mt-4 mb-20 md:mb-0">
        <TrackRecordCard />
      </div>

      {isError ? (
        <div className="mt-6"><ErrorState message="Couldn't load signals." onRetry={refetch} /></div>
      ) : isLoading ? (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} shape="card" className="h-40" />)}
        </div>
      ) : signals.length === 0 ? (
        <div className="mt-6">
          <Card>
            <EmptyState
              icon={ListPlus}
              message="Your watchlist is empty — add stocks to start generating signals."
              actionLabel="Manage Watchlist"
              onAction={() => navigate(ROUTES.WATCHLIST)}
            />
          </Card>
        </div>
      ) : (
        <>
          <div className="mt-6">
            <SignalFilterBar active={filter} onChange={setFilter} />
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((signal) => <SignalCard key={signal.ticker} signal={signal} />)}
          </div>
          {filtered.length === 0 && (
            <p className="mt-6 text-center text-sm text-text-tertiary">No {filter.toLowerCase()} signals right now.</p>
          )}
        </>
      )}

      <div className="mt-6">
        <BacktestPanel />
      </div>

      <Link
        to={ROUTES.WATCHLIST}
        aria-label="Manage Watchlist"
        className="glass-thick fixed bottom-20 left-1/2 -translate-x-1/2 z-30 flex h-14 w-14 items-center justify-center rounded-full text-accent shadow-lg transition-transform duration-fast hover:-translate-y-0.5 active:scale-[0.97] md:hidden"
      >
        <ListPlus size={24} />
      </Link>
    </div>
  );
}
