import { useState } from 'react';
import { Plus, Trash2, Rocket } from 'lucide-react';
import Card from '../components/common/Card';
import Skeleton from '../components/common/Skeleton';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import AddIpoModal from '../components/ipo/AddIpoModal';
import { useUpcomingIpos, useTrackedIpos, useWatchIpo, useUnwatchIpo } from '../hooks/useIpo';

const WINDOWS = [
  { value: '1m', label: '1M' },
  { value: '3m', label: '3M' },
  { value: '6m', label: '6M' },
  { value: '1y', label: '1Y' },
];

export default function IpoTracker() {
  const [window, setWindow] = useState('3m');
  const [showAddModal, setShowAddModal] = useState(false);
  const upcoming = useUpcomingIpos(window);
  const tracked = useTrackedIpos();
  const watchIpo = useWatchIpo();
  const unwatchIpo = useUnwatchIpo();

  const trackedNames = new Set((tracked.data || []).map((t) => t.name));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-text-primary">IPO Tracker</h1>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97]"
        >
          <Plus size={14} aria-hidden="true" /> Track an IPO
        </button>
      </div>

      <div className="mt-6">
        <Card tier="hero">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-text-primary">Upcoming IPOs</h3>
            <div className="flex gap-1">
              {WINDOWS.map((w) => (
                <button
                  key={w.value}
                  type="button"
                  onClick={() => setWindow(w.value)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-fast ${
                    window === w.value ? 'bg-accent text-white' : 'text-text-secondary hover:bg-border-subtle'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3">
            {upcoming.isLoading ? (
              <div className="flex flex-col gap-2">{[1, 2, 3].map((i) => <Skeleton key={i} shape="row" />)}</div>
            ) : upcoming.isError ? (
              <ErrorState
                message={upcoming.error?.response?.data?.error?.message || 'Could not load upcoming IPOs.'}
                onRetry={upcoming.refetch}
              />
            ) : upcoming.data.length === 0 ? (
              <EmptyState icon={Rocket} message={`No IPOs expected in the next ${WINDOWS.find((w) => w.value === window)?.label}.`} />
            ) : (
              <div className="flex flex-col gap-2">
                {upcoming.data.map((ipo) => (
                  <div key={`${ipo.symbol || ipo.name}-${ipo.date}`} className="flex items-center justify-between rounded-md border border-border-subtle px-3 py-2">
                    <div>
                      <p className="text-sm font-medium text-text-primary">{ipo.name}{ipo.symbol ? ` (${ipo.symbol})` : ''}</p>
                      <p className="text-xs text-text-tertiary">{ipo.date}{ipo.priceRange ? ` · ₹${ipo.priceRange}` : ''}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => watchIpo.mutate({ name: ipo.name, symbol: ipo.symbol, expectedDate: ipo.date, priceRange: ipo.priceRange, status: ipo.status, source: 'auto' })}
                      disabled={watchIpo.isPending || trackedNames.has(ipo.name)}
                      className="shrink-0 rounded-md border border-border-subtle px-2.5 py-1 text-xs font-medium text-text-secondary transition-colors duration-fast hover:bg-border-subtle disabled:opacity-50"
                    >
                      {trackedNames.has(ipo.name) ? 'Tracking' : 'Track'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6">
        <Card tier="hero">
          <h3 className="mb-3 text-sm font-semibold text-text-primary">My Tracked IPOs</h3>
          {tracked.isLoading ? (
            <div className="flex flex-col gap-2">{[1, 2].map((i) => <Skeleton key={i} shape="row" />)}</div>
          ) : tracked.isError ? (
            <ErrorState
              message={tracked.error?.response?.data?.error?.message || 'Could not load your tracked IPOs.'}
              onRetry={tracked.refetch}
            />
          ) : tracked.data.length === 0 ? (
            <EmptyState message="No IPOs tracked yet — add one from the list above or search for it." />
          ) : (
            <div className="flex flex-col gap-2">
              {tracked.data.map((ipo) => (
                <div key={ipo._id} className="flex items-center justify-between rounded-md border border-border-subtle px-3 py-2">
                  <div>
                    <p className="text-sm font-medium text-text-primary">{ipo.name}{ipo.symbol ? ` (${ipo.symbol})` : ''}</p>
                    <p className="text-xs text-text-tertiary">
                      {ipo.expectedDate ? new Date(ipo.expectedDate).toLocaleDateString('en-IN') : 'Date TBD'}
                      {ipo.priceRange ? ` · ₹${ipo.priceRange}` : ''} · {ipo.source === 'manual' ? 'Manually added' : 'Auto-detected'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => unwatchIpo.mutate(ipo._id)}
                    aria-label={`Stop tracking ${ipo.name}`}
                    className="rounded-md p-1.5 text-text-tertiary transition-colors duration-fast hover:text-negative"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {showAddModal && <AddIpoModal onClose={() => setShowAddModal(false)} />}
    </div>
  );
}
