import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Upload } from 'lucide-react';
import Card from '../components/common/Card';
import KPICard from '../components/common/KPICard';
import Skeleton from '../components/common/Skeleton';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import Pagination from '../components/common/Pagination';
import FAB from '../components/common/FAB';
import AddTransactionModal from '../components/common/AddTransactionModal';
import PeriodSelector from '../components/common/PeriodSelector';
import ExpenseFilterBar from '../components/expenses/ExpenseFilterBar';
import TransactionList from '../components/expenses/TransactionList';
import CategoryBreakdownChart from '../components/charts/CategoryBreakdownChart';
import ExpenseAISuggestions from '../components/expenses/ExpenseAISuggestions';
import CsvImportModal from '../components/expenses/CsvImportModal';
import { useAuth } from '../hooks/useAuth';
import { useTransactions, useBudgets } from '../hooks/useExpenses';
import { useDashboardSummary } from '../hooks/useDashboard';
import { formatINR } from '../utils/currency';
import { getPeriodRange } from '../utils/date';
import { ROUTES } from '../constants/routes';

const EMPTY_FILTERS = { search: '', category: '' };

export default function Expenses() {
  const { user } = useAuth();
  const period = user?.selectedPeriod || 'all-time';
  const [tab, setTab] = useState('expense');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCsvImportModal, setShowCsvImportModal] = useState(false);
  const themeRef = useRef(null);

  const { dateFrom, dateTo } = getPeriodRange(period);
  const activeFilters = { ...filters, type: tab, dateFrom, dateTo };
  // Strip empty/null filters — the backend treats an empty string as a real
  // (non-matching) value, not "no filter".
  Object.keys(activeFilters).forEach((k) => !activeFilters[k] && delete activeFilters[k]);

  const { data, isLoading, isError, refetch } = useTransactions(activeFilters, page);
  const { data: budgets } = useBudgets();
  const { data: dashboardSummary } = useDashboardSummary();

  // Changing the period elsewhere (this page or Dashboard) shouldn't leave
  // the user stranded on a page number that no longer exists once the
  // filtered result set shrinks.
  useEffect(() => setPage(1), [period]);

  const handleFilterChange = (next) => {
    setFilters(next);
    setPage(1);
  };

  const handleTabChange = (next) => {
    setTab(next);
    setPage(1);
  };

  return (
    <div ref={themeRef}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-text-primary">Expenses</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCsvImportModal(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle px-3 py-2 text-sm font-medium text-text-secondary transition-colors duration-fast hover:bg-border-subtle"
          >
            <Upload size={14} aria-hidden="true" /> Import CSV
          </button>
          <PeriodSelector />
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        {['expense', 'income'].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => handleTabChange(t)}
            className={`rounded-md px-4 py-2 text-sm font-medium capitalize transition-colors duration-fast ${
              tab === t ? 'bg-accent-subtle text-accent' : 'text-text-secondary hover:bg-border-subtle'
            }`}
          >
            {t === 'expense' ? 'Expenses' : 'Income'}
          </button>
        ))}
        <Link
          to={ROUTES.BUDGETS}
          className="rounded-md px-4 py-2 text-sm font-medium text-text-secondary transition-colors duration-fast hover:bg-border-subtle"
        >
          Budgets
        </Link>
      </div>

      {tab === 'income' && (
        <div className="mt-4">
          <KPICard tier="hero" label="This Month's Income" value={dashboardSummary && formatINR(dashboardSummary.thisMonthIncome)} loading={!dashboardSummary} />
        </div>
      )}

      {tab === 'expense' && budgets?.budgets?.length > 0 && (
        <div className="mt-4">
          <Card tier="hero">
            <h3 className="mb-3 text-sm font-semibold text-text-primary">Budget vs Actual</h3>
            <CategoryBreakdownChart data={budgets.budgets} colorScopeRef={themeRef} />
          </Card>
        </div>
      )}

      <div className="mt-4">
        <ExpenseFilterBar filters={filters} onChange={handleFilterChange} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card tier="hero">
            {isError ? (
              <ErrorState message="Couldn't load transactions." onRetry={refetch} />
            ) : isLoading ? (
              <div className="flex flex-col gap-2">
                {[1, 2, 3, 4].map((i) => <Skeleton key={i} shape="row" />)}
              </div>
            ) : data.transactions.length === 0 ? (
              <EmptyState message="No transactions match your filters." actionLabel="Add one" onAction={() => setShowAddModal(true)} />
            ) : (
              <>
                <TransactionList transactions={data.transactions} />
                <Pagination page={page} totalPages={data.meta.totalPages} onChange={setPage} />
              </>
            )}
          </Card>
        </div>

        {tab === 'expense' && (
          <div>
            <ExpenseAISuggestions />
          </div>
        )}
      </div>

      <FAB onClick={() => setShowAddModal(true)} />
      {showAddModal && <AddTransactionModal onClose={() => setShowAddModal(false)} />}
      {showCsvImportModal && <CsvImportModal onClose={() => setShowCsvImportModal(false)} />}
    </div>
  );
}
