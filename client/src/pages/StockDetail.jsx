import { useState, useMemo, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ArrowUp, ArrowDown } from 'lucide-react';
import Card from '../components/common/Card';
import KPICard from '../components/common/KPICard';
import Skeleton from '../components/common/Skeleton';
import ErrorState from '../components/common/ErrorState';
import EmptyState from '../components/common/EmptyState';
import PriceChart from '../components/charts/PriceChart';
import StockAnalysisPanel from '../components/portfolio/StockAnalysisPanel';
import { useHoldings } from '../hooks/usePortfolio';
import { useStockHistory, useStockFundamentals } from '../hooks/useStocks';
import { formatINR } from '../utils/currency';
import { formatIST } from '../utils/date';
import { ROUTES } from '../constants/routes';

const PERIODS = [
  { value: '1m', label: '1M' },
  { value: '3m', label: '3M' },
  { value: '1y', label: '1Y' },
];

const FUNDAMENTAL_FIELDS = [
  { key: 'pe', label: 'P/E Ratio', format: (v) => (v != null ? v.toFixed(2) : '—') },
  { key: 'eps', label: 'EPS', format: (v) => (v != null ? formatINR(v) : '—') },
  { key: 'marketCap', label: 'Market Cap', format: (v) => (v != null ? formatINR(v) : '—') },
  { key: 'high52w', label: '52W High', format: (v) => (v != null ? formatINR(v) : '—') },
  { key: 'low52w', label: '52W Low', format: (v) => (v != null ? formatINR(v) : '—') },
  { key: 'dividendYield', label: 'Dividend Yield', format: (v) => (v != null ? `${(v * 100).toFixed(2)}%` : '—') },
];

export default function StockDetail() {
  const { stockId } = useParams();
  const [period, setPeriod] = useState('3m');
  const themeRef = useRef(null);
  const { data: holdings, isLoading: holdingsLoading, isError, refetch } = useHoldings();

  const holding = useMemo(() => holdings?.find((h) => h._id === stockId), [holdings, stockId]);

  const { data: history, isLoading: historyLoading } = useStockHistory(holding?.ticker, period);
  const { data: fundamentals, isLoading: fundamentalsLoading } = useStockFundamentals(holding?.ticker);

  if (isError) {
    return <ErrorState message="Couldn't load your portfolio." onRetry={refetch} />;
  }

  if (!holdingsLoading && !holding) {
    return (
      <div>
        <Link to={ROUTES.PORTFOLIO} className="inline-flex items-center gap-1 text-sm text-text-secondary hover:text-text-primary">
          <ArrowLeft size={14} /> Back to Portfolio
        </Link>
        <div className="mt-6">
          <Card tier="hero">
            <EmptyState message="This holding doesn't exist, or has been removed from your portfolio." />
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div ref={themeRef}>
      <Link to={ROUTES.PORTFOLIO} className="inline-flex items-center gap-1 text-sm text-text-secondary transition-colors duration-fast hover:text-text-primary">
        <ArrowLeft size={14} /> Back to Portfolio
      </Link>

      <div className="mt-3">
        {holdingsLoading ? (
          <Skeleton shape="text" className="h-8 w-48" />
        ) : (
          <>
            <h1 className="text-2xl font-semibold text-text-primary">{holding.ticker}</h1>
            <p className="text-sm text-text-tertiary">{holding.name}</p>
          </>
        )}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <KPICard tier="hero" label="LTP" loading={holdingsLoading} value={holding && formatINR(holding.currentPrice)} />
        <KPICard tier="hero" label="Quantity" loading={holdingsLoading} value={holding && holding.quantity} />
        <KPICard tier="hero" label="Avg. Buy Price" loading={holdingsLoading} value={holding && formatINR(holding.avgBuyPrice)} />
        <KPICard
          tier="hero"
          label="P&L"
          loading={holdingsLoading}
          value={holding && `${formatINR(holding.pnl)} (${holding.pnlPct.toFixed(1)}%)`}
          trend={holding && (holding.pnl >= 0 ? 'positive' : 'negative')}
        />
      </div>

      <div className="mt-6">
        <Card tier="hero">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-text-primary">Price Chart</h3>
            <div className="flex gap-1">
              {PERIODS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPeriod(p.value)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-fast ${
                    period === p.value ? 'bg-accent text-white' : 'text-text-secondary hover:bg-border-subtle'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3">
            {historyLoading ? (
              <Skeleton shape="card" className="h-[280px]" />
            ) : history?.length > 0 ? (
              <PriceChart data={history} colorScopeRef={themeRef} />
            ) : (
              <p className="py-16 text-center text-sm text-text-tertiary">No price history available.</p>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6">
        <StockAnalysisPanel ticker={holding?.ticker} />
      </div>

      <div className="mt-6">
        <Card tier="hero">
          <h3 className="mb-3 text-sm font-semibold text-text-primary">Fundamentals</h3>
          {fundamentalsLoading ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
              {FUNDAMENTAL_FIELDS.map((f) => <Skeleton key={f.key} shape="text" className="h-10" />)}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
              {FUNDAMENTAL_FIELDS.map((f) => (
                <div key={f.key}>
                  <p className="text-xs text-text-tertiary">{f.label}</p>
                  <p className="tabular-nums text-sm font-medium text-text-primary">{f.format(fundamentals?.[f.key])}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="mt-6">
        <Card tier="hero">
          <h3 className="mb-3 text-sm font-semibold text-text-primary">Transaction History</h3>
          {holdingsLoading ? (
            <div className="flex flex-col gap-2">
              {[1, 2].map((i) => <Skeleton key={i} shape="row" />)}
            </div>
          ) : !holding.transactions?.length ? (
            <p className="text-sm text-text-tertiary">No recorded transactions for this holding.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border-subtle">
                    <th className="px-2 py-2 font-medium text-text-secondary">Type</th>
                    <th className="px-2 py-2 font-medium text-text-secondary">Qty</th>
                    <th className="px-2 py-2 font-medium text-text-secondary">Price</th>
                    <th className="px-2 py-2 font-medium text-text-secondary">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {holding.transactions.map((t, i) => (
                    <tr key={i} className="border-b border-border-subtle">
                      <td className="px-2 py-3">
                        <span className={`inline-flex items-center gap-1 text-xs font-medium uppercase ${t.type === 'buy' ? 'text-positive' : 'text-negative'}`}>
                          {t.type === 'buy' ? <ArrowDown size={12} /> : <ArrowUp size={12} />}
                          {t.type}
                        </span>
                      </td>
                      <td className="tabular-nums px-2 py-3 text-text-primary">{t.qty}</td>
                      <td className="tabular-nums px-2 py-3 text-text-primary">{formatINR(t.price)}</td>
                      <td className="px-2 py-3 text-text-secondary">{formatIST(t.date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
