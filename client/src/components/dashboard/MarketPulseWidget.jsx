import { TrendingUp, TrendingDown } from 'lucide-react';
import Card from '../common/Card';
import Skeleton from '../common/Skeleton';
import ErrorState from '../common/ErrorState';
import { useMarketOverview } from '../../hooks/useStocks';

function ChangeBadge({ change }) {
  const isUp = change >= 0;
  const Icon = isUp ? TrendingUp : TrendingDown;
  return (
    <span className={`tabular-nums inline-flex items-center gap-0.5 text-xs font-medium ${isUp ? 'text-positive' : 'text-negative'}`}>
      <Icon size={12} aria-hidden="true" />
      {isUp ? '+' : ''}{change.toFixed(2)}%
    </span>
  );
}

function IndexRow({ label, index }) {
  if (!index) return <p className="text-xs text-text-tertiary">{label} unavailable</p>;
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-text-secondary">{label}</span>
      <div className="flex items-center gap-2">
        <span className="tabular-nums text-sm font-medium text-text-primary">{index.value.toLocaleString('en-IN')}</span>
        <ChangeBadge change={index.change} />
      </div>
    </div>
  );
}

export default function MarketPulseWidget() {
  const { data, isLoading, isError, refetch } = useMarketOverview();

  if (isLoading) {
    return (
      <Card tier="hero">
        <Skeleton shape="text" className="mb-3 w-28" />
        <Skeleton shape="row" className="mb-2" />
        <Skeleton shape="row" />
      </Card>
    );
  }

  if (isError) {
    return (
      <Card tier="hero">
        <ErrorState message="Market data unavailable." onRetry={refetch} />
      </Card>
    );
  }

  return (
    <Card tier="hero">
      <h3 className="mb-3 text-sm font-semibold text-text-primary">Market Pulse</h3>
      <div className="flex flex-col gap-2">
        <IndexRow label="Nifty 50" index={data.nifty50} />
        <IndexRow label="Sensex" index={data.sensex} />
      </div>

      {data.topGainers?.length > 0 && (
        <div className="mt-4 border-t border-border-subtle pt-3">
          <p className="mb-2 text-xs font-medium text-text-tertiary">Top Movers</p>
          <div className="flex flex-col gap-1.5">
            {[...data.topGainers.slice(0, 2), ...data.topLosers.slice(0, 2)].map((m) => (
              <div key={m.ticker} className="flex items-center justify-between text-xs">
                <span className="text-text-secondary">{m.ticker.replace('.NS', '')}</span>
                <ChangeBadge change={m.changePercent} />
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
