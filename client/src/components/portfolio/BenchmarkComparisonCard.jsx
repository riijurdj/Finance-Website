import { TrendingUp, ArrowUp, ArrowDown } from 'lucide-react';
import Card from '../common/Card';
import Skeleton from '../common/Skeleton';
import ErrorState from '../common/ErrorState';
import { useBenchmarkComparison } from '../../hooks/usePortfolio';

function Stat({ label, value }) {
  if (value === null || value === undefined) {
    return (
      <div>
        <p className="text-xs text-text-tertiary">{label}</p>
        <p className="mt-1 text-lg font-bold text-text-tertiary">—</p>
      </div>
    );
  }
  const isUp = value >= 0;
  return (
    <div>
      <p className="text-xs text-text-tertiary">{label}</p>
      <p className={`tabular-nums mt-1 flex items-center gap-1 text-lg font-bold ${isUp ? 'text-positive' : 'text-negative'}`}>
        {isUp ? <ArrowUp size={14} aria-hidden="true" /> : <ArrowDown size={14} aria-hidden="true" />}
        {Math.abs(value).toFixed(1)}%
      </p>
    </div>
  );
}

// Alpha = portfolio return - NIFTY50 return over the same (nearest-preset)
// holding period — both numbers come straight from portfolio.service.js's
// getBenchmarkComparison, never computed client-side.
export default function BenchmarkComparisonCard() {
  const { data, isLoading, isError, refetch } = useBenchmarkComparison();

  if (isError) {
    return (
      <Card tier="hero">
        <ErrorState message="Couldn't load your benchmark comparison." onRetry={refetch} />
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card tier="hero">
        <Skeleton shape="text" className="mb-3 w-40" />
        <Skeleton shape="text" className="h-10 w-full" />
      </Card>
    );
  }

  return (
    <Card tier="hero">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
        <TrendingUp size={16} className="text-text-tertiary" aria-hidden="true" /> vs. NIFTY50
      </h3>

      {data.portfolioReturnPct === null ? (
        <p className="mt-2 text-xs text-text-secondary">{data.message}</p>
      ) : (
        <div className="mt-3 grid grid-cols-3 gap-3">
          <Stat label="Your Portfolio" value={data.portfolioReturnPct} />
          <Stat label="NIFTY50" value={data.benchmarkReturnPct} />
          <Stat label="Alpha" value={data.alpha} />
        </div>
      )}
    </Card>
  );
}
