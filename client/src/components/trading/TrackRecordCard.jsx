import { BarChart3 } from 'lucide-react';
import Card from '../common/Card';
import Skeleton from '../common/Skeleton';
import ErrorState from '../common/ErrorState';
import { useTrackRecord } from '../../hooks/useSignals';

const HORIZON_LABELS = { '1d': '1 Day', '5d': '5 Days', '20d': '20 Days' };

function Stat({ label, value, suffix = '', decimals = 1 }) {
  const hasValue = value !== null && value !== undefined;
  return (
    <div>
      <p className="text-[11px] text-text-tertiary">{label}</p>
      <p className="tabular-nums mt-0.5 text-sm font-semibold text-text-primary">
        {hasValue ? `${value.toFixed(decimals)}${suffix}` : '—'}
      </p>
    </div>
  );
}

// Per 17_product_strategy.md §12: this is what makes the BUY/SELL badges
// credible instead of decorative — a real, checkable win rate computed from
// SignalHistory rows whose forward returns actually resolved (never a
// hand-picked number). Shown prominently, above the live signal cards.
export default function TrackRecordCard() {
  const { data, isLoading, isError, refetch } = useTrackRecord();

  if (isError) {
    return (
      <Card tier="hero">
        <ErrorState message="Couldn't load the track record." onRetry={refetch} />
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card tier="hero">
        <Skeleton shape="text" className="mb-3 w-40" />
        <Skeleton shape="text" className="h-16 w-full" />
      </Card>
    );
  }

  return (
    <Card tier="hero">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
        <BarChart3 size={16} className="text-text-tertiary" aria-hidden="true" /> Track Record
      </h3>
      <p className="mt-1 text-xs text-text-secondary">
        Real performance of every past BUY/SELL signal, measured against what actually happened afterward.
      </p>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Object.entries(data).map(([horizon, stats]) => (
          <div key={horizon} className="rounded-md border border-border-subtle p-3">
            <p className="text-xs font-medium text-text-primary">{HORIZON_LABELS[horizon] || horizon}</p>
            {stats.sampleSize === 0 ? (
              <p className="mt-2 text-xs text-text-tertiary">Not enough history yet.</p>
            ) : (
              <div className="mt-2 grid grid-cols-3 gap-2">
                <Stat label="Win Rate" value={stats.winRate} suffix="%" />
                <Stat label="Avg Return" value={stats.avgReturnPct} suffix="%" />
                <Stat label="Profit Factor" value={stats.profitFactor} decimals={2} />
              </div>
            )}
            <p className="mt-2 text-[11px] text-text-tertiary">{stats.sampleSize} signal{stats.sampleSize === 1 ? '' : 's'} recorded</p>
          </div>
        ))}
      </div>
    </Card>
  );
}
