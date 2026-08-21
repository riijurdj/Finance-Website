import { useState, useMemo, useRef } from 'react';
import { Plus } from 'lucide-react';
import Card from '../components/common/Card';
import KPICard from '../components/common/KPICard';
import Skeleton from '../components/common/Skeleton';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import HoldingsTable from '../components/portfolio/HoldingsTable';
import AddHoldingModal from '../components/portfolio/AddHoldingModal';
import AllocationPieChart from '../components/charts/AllocationPieChart';
import PortfolioAnalysisPanel from '../components/portfolio/PortfolioAnalysisPanel';
import PortfolioHealthWidget from '../components/portfolio/PortfolioHealthWidget';
import BenchmarkComparisonCard from '../components/portfolio/BenchmarkComparisonCard';
import ImportCsvCard from '../components/portfolio/ImportCsvCard';
import { useHoldings, usePortfolioSummary } from '../hooks/usePortfolio';
import { formatINR } from '../utils/currency';

function groupBy(holdings, key) {
  const groups = {};
  for (const h of holdings) {
    const label = h[key] || 'Other';
    groups[label] = (groups[label] || 0) + h.currentValue;
  }
  return Object.entries(groups).map(([name, value]) => ({ name, value }));
}

export default function Portfolio() {
  const { data: holdings, isLoading: holdingsLoading, isError: holdingsError, refetch: refetchHoldings } = useHoldings();
  const { data: summary, isLoading: summaryLoading } = usePortfolioSummary();
  const [showAddModal, setShowAddModal] = useState(false);
  const themeRef = useRef(null);

  const sectorData = useMemo(() => (holdings ? groupBy(holdings, 'sector') : []), [holdings]);
  const assetClassData = useMemo(() => (holdings ? groupBy(holdings, 'assetClass') : []), [holdings]);

  if (holdingsError) {
    return <ErrorState message="Couldn't load your portfolio." onRetry={refetchHoldings} />;
  }

  return (
    <div ref={themeRef}>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-text-primary">Portfolio</h1>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="hidden items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] md:inline-flex"
        >
          <Plus size={16} /> Add Holding
        </button>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
        <KPICard tier="hero" label="Invested" loading={summaryLoading} value={summary && formatINR(summary.invested)} />
        <KPICard tier="hero" label="Current Value" loading={summaryLoading} value={summary && formatINR(summary.currentValue)} />
        <KPICard
          tier="hero"
          label="P&L"
          loading={summaryLoading}
          value={summary && `${formatINR(summary.pnl)} (${summary.pnlPct.toFixed(1)}%)`}
          trend={summary && summary.pnl >= 0 ? 'positive' : 'negative'}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <PortfolioHealthWidget />
        <BenchmarkComparisonCard />
      </div>

      <div className="mt-6">
        <ImportCsvCard />
      </div>

      <div className="mt-6">
        <Card tier="hero">
          <h3 className="mb-3 text-sm font-semibold text-text-primary">Holdings</h3>
          {holdingsLoading ? (
            <div className="flex flex-col gap-2">
              {[1, 2, 3].map((i) => <Skeleton key={i} shape="row" />)}
            </div>
          ) : holdings.length === 0 ? (
            <EmptyState message="No holdings yet — add your first investment." actionLabel="Add Holding" onAction={() => setShowAddModal(true)} />
          ) : (
            <HoldingsTable holdings={holdings} />
          )}
        </Card>
      </div>

      {!holdingsLoading && holdings.length > 0 && (
        <>
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card tier="hero">
              <h3 className="mb-2 text-sm font-semibold text-text-primary">By Sector</h3>
              <AllocationPieChart data={sectorData} colorScopeRef={themeRef} />
            </Card>
            <Card tier="hero">
              <h3 className="mb-2 text-sm font-semibold text-text-primary">By Asset Class</h3>
              <AllocationPieChart data={assetClassData} colorScopeRef={themeRef} />
            </Card>
          </div>

          <div className="mt-6">
            <PortfolioAnalysisPanel />
          </div>
        </>
      )}

      {/* Mobile-only FAB (desktop uses the header "Add Holding" button instead)
          — bottom-center per §6 spec, same fix as the shared FAB.jsx: a
          right-anchored FAB collides with whatever's in the right column as
          the page scrolls (found live during Dashboard QA, same bug existed
          here since this is a page-local hand-rolled duplicate, not the
          shared component). */}
      <button
        type="button"
        onClick={() => setShowAddModal(true)}
        aria-label="Add Holding"
        className="glass-thick fixed bottom-20 left-1/2 -translate-x-1/2 z-30 flex h-14 w-14 items-center justify-center rounded-full text-accent shadow-lg transition-transform duration-fast hover:-translate-y-0.5 active:scale-[0.97] md:hidden"
      >
        <Plus size={24} />
      </button>

      {showAddModal && <AddHoldingModal onClose={() => setShowAddModal(false)} />}
    </div>
  );
}
