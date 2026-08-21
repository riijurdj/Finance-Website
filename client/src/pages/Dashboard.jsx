import { useState, useRef } from 'react';
import { TrendingUp, PiggyBank, ArrowUpCircle, Download } from 'lucide-react';
import KPICard from '../components/common/KPICard';
import Card from '../components/common/Card';
import ErrorState from '../components/common/ErrorState';
import FAB from '../components/common/FAB';
import AddTransactionModal from '../components/common/AddTransactionModal';
import PeriodSelector from '../components/common/PeriodSelector';
import CashFlowChart from '../components/charts/CashFlowChart';
import MarketPulseWidget from '../components/dashboard/MarketPulseWidget';
import FinancialBriefCard from '../components/dashboard/FinancialBriefCard';
import NetWorthCard from '../components/dashboard/NetWorthCard';
import HealthScoreWidget from '../components/dashboard/HealthScoreWidget';
import MonthExpensesCard from '../components/dashboard/MonthExpensesCard';
import ComingUpWidget from '../components/dashboard/ComingUpWidget';
import RecentActivityWidget from '../components/dashboard/RecentActivityWidget';
import { useAuth } from '../hooks/useAuth';
import { useDashboardSummary, useExportDashboard } from '../hooks/useDashboard';
import { formatINR } from '../utils/currency';
import { calculateSavingsRate } from '../utils/finance';
import { PERIOD_OPTIONS } from '../constants/periods';

export default function Dashboard() {
  const { user } = useAuth();
  const period = user?.selectedPeriod || 'all-time';
  const { data, isLoading, isError, refetch } = useDashboardSummary(period);
  const [showAddModal, setShowAddModal] = useState(false);
  const exportDashboard = useExportDashboard();
  const themeRef = useRef(null);

  if (isError) {
    return <ErrorState message="Couldn't load your dashboard." onRetry={refetch} />;
  }

  const savingsRate = data ? calculateSavingsRate(data.thisMonthIncome, data.thisMonthExpenses) : 0;
  const periodLabel = PERIOD_OPTIONS.find((opt) => opt.value === period)?.label || 'Last 6 Months';

  return (
    <div ref={themeRef}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-text-primary">Dashboard</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportDashboard.mutate('xlsx')}
            disabled={exportDashboard.isPending}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle px-3 py-1.5 text-sm font-medium text-text-secondary transition-colors duration-fast hover:bg-border-subtle disabled:opacity-50"
          >
            <Download size={14} aria-hidden="true" /> Excel
          </button>
          <button
            type="button"
            onClick={() => exportDashboard.mutate('pdf')}
            disabled={exportDashboard.isPending}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle px-3 py-1.5 text-sm font-medium text-text-secondary transition-colors duration-fast hover:bg-border-subtle disabled:opacity-50"
          >
            <Download size={14} aria-hidden="true" /> PDF
          </button>
          <PeriodSelector />
        </div>
      </div>

      <div className="mt-4">
        <FinancialBriefCard />
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        <NetWorthCard
          loading={isLoading}
          netWorth={data?.netWorth}
          netWorthIsSet={data?.netWorthIsSet}
          assetsBreakdown={data?.assetsBreakdown}
          liabilitiesTotal={data?.liabilitiesTotal}
        />
        <KPICard tier="hero" label="Portfolio Value" icon={TrendingUp} loading={isLoading} value={data && formatINR(data.portfolioValue)} />
        <KPICard tier="hero" label="This Month Income" icon={ArrowUpCircle} loading={isLoading} value={data && formatINR(data.thisMonthIncome)} trend="positive" />
        <MonthExpensesCard loading={isLoading} thisMonthExpenses={data?.thisMonthExpenses} />
        <KPICard
          tier="hero"
          label="Savings Rate"
          icon={PiggyBank}
          loading={isLoading}
          value={!isLoading && `${savingsRate.toFixed(0)}%`}
          trend={savingsRate >= 0 ? 'positive' : 'negative'}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card tier="hero">
            <h3 className="mb-3 text-sm font-semibold text-text-primary">Cash Flow ({periodLabel})</h3>
            {isLoading ? (
              <div className="h-[260px] animate-shimmer rounded-md bg-border-subtle" />
            ) : data.cashFlowChart.length === 0 ? (
              <p className="py-16 text-center text-sm text-text-tertiary">No transactions yet — add one to see your cash flow.</p>
            ) : (
              <CashFlowChart data={data.cashFlowChart} colorScopeRef={themeRef} />
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <HealthScoreWidget />
          <ComingUpWidget comingUp={data?.comingUp} loading={isLoading} />
          <RecentActivityWidget recentActivity={data?.recentActivity} loading={isLoading} />
          <MarketPulseWidget />
        </div>
      </div>

      <FAB onClick={() => setShowAddModal(true)} />
      {showAddModal && <AddTransactionModal onClose={() => setShowAddModal(false)} />}
    </div>
  );
}
