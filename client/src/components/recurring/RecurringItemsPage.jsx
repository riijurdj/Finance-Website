import { useState } from 'react';
import { Repeat } from 'lucide-react';
import Card from '../common/Card';
import KPICard from '../common/KPICard';
import Skeleton from '../common/Skeleton';
import EmptyState from '../common/EmptyState';
import ErrorState from '../common/ErrorState';
import FAB from '../common/FAB';
import SuggestionCard from './SuggestionCard';
import ConfirmedItemCard from './ConfirmedItemCard';
import AddRecurringItemModal from './AddRecurringItemModal';
import { formatINR } from '../../utils/currency';
import { formatIST } from '../../utils/date';

// Shared page body for Recurring (isSubscription=false) and Subscriptions
// (isSubscription=true) — mirrors the backend's controller-factory pattern:
// same shape, different data source and copy.
export default function RecurringItemsPage({
  title, emptyMessage, addLabel, isSubscription, useDataHook,
}) {
  const { data, isLoading, isError, refetch } = useDataHook();
  const [showAddModal, setShowAddModal] = useState(false);

  if (isError) {
    return <ErrorState message={`Couldn't load your ${title.toLowerCase()}.`} onRetry={refetch} />;
  }

  const confirmed = data?.confirmed || [];
  const suggestions = data?.suggestions || [];
  const totals = data?.totals;

  return (
    <div>
      <h1 className="text-2xl font-semibold text-text-primary">{title}</h1>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KPICard tier="hero" label="Monthly total" value={formatINR(totals?.monthly || 0)} loading={isLoading} />
        <KPICard tier="hero" label="Annual total" value={formatINR(totals?.annual || 0)} loading={isLoading} />
        <KPICard
          tier="hero"
          label="Next due"
          value={totals?.nextExpected ? formatIST(totals.nextExpected.nextDate) : '—'}
          trendLabel={totals?.nextExpected?.name}
          loading={isLoading}
        />
      </div>

      {isLoading ? (
        <div className="mt-6 flex flex-col gap-4">
          {[1, 2, 3].map((i) => <Skeleton key={i} shape="card" />)}
        </div>
      ) : (
        <>
          {suggestions.length > 0 && (
            <div className="mt-6">
              <h2 className="mb-3 text-sm font-semibold text-text-secondary">Suggestions</h2>
              <div className="flex flex-col gap-3">
                {suggestions.map((s) => (
                  <SuggestionCard key={s.patternKey} suggestion={s} isSubscription={isSubscription} />
                ))}
              </div>
            </div>
          )}

          <div className="mt-6">
            {confirmed.length === 0 ? (
              <Card tier="hero">
                <EmptyState
                  icon={Repeat}
                  message={emptyMessage}
                  actionLabel={addLabel}
                  onAction={() => setShowAddModal(true)}
                />
              </Card>
            ) : (
              <>
                <h2 className="mb-3 text-sm font-semibold text-text-secondary">Confirmed</h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {confirmed.map((item) => (
                    <ConfirmedItemCard key={item._id} item={item} isSubscription={isSubscription} />
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      )}

      <FAB onClick={() => setShowAddModal(true)} label={addLabel} />
      {showAddModal && <AddRecurringItemModal isSubscription={isSubscription} onClose={() => setShowAddModal(false)} />}
    </div>
  );
}
