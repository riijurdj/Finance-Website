import { useState } from 'react';
import { ArrowDownCircle, ChevronDown, ChevronUp } from 'lucide-react';
import Card from '../common/Card';
import Skeleton from '../common/Skeleton';
import { formatINR } from '../../utils/currency';
import { useSpendingBreakdown } from '../../hooks/useAnalytics';

function CategoryDeltaRow({ category, current, delta, deltaPct }) {
  const isUp = delta > 0;
  const sign = delta === 0 ? '' : isUp ? '+' : '−';
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-text-tertiary">{category}</span>
      <span className="tabular-nums text-right">
        <span className="text-text-secondary">{formatINR(current)}</span>
        {delta !== 0 && (
          <span className={`ml-1.5 ${isUp ? 'text-negative' : 'text-positive'}`}>
            ({sign}{formatINR(Math.abs(delta))}{deltaPct !== null ? `, ${sign}${Math.abs(deltaPct).toFixed(0)}%` : ''})
          </span>
        )}
      </span>
    </div>
  );
}

// "Why did this change?" — the category month-over-month delta table,
// fetched lazily only once expanded (server/analytics/spendingAnalyzer.js).
export default function MonthExpensesCard({ thisMonthExpenses, loading }) {
  const [expanded, setExpanded] = useState(false);
  const { data, isLoading } = useSpendingBreakdown(expanded);

  if (loading) {
    return (
      <Card tier="hero">
        <Skeleton shape="text" className="mb-3 w-24" />
        <Skeleton shape="text" className="h-8 w-32" />
      </Card>
    );
  }

  const topMovers = (data?.categories || []).filter((c) => c.delta !== 0).slice(0, 5);

  return (
    <Card tier="hero">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="flex w-full items-start justify-between text-left"
        aria-expanded={expanded}
      >
        <div>
          <p className="flex items-center gap-1.5 text-sm text-text-secondary">
            <ArrowDownCircle size={18} className="text-text-tertiary" aria-hidden="true" /> Month Expenses
          </p>
          <p className="tabular-nums mt-2 text-2xl font-bold text-text-primary">{formatINR(thisMonthExpenses)}</p>
        </div>
        {expanded ? <ChevronUp size={16} className="mt-1 text-text-tertiary" /> : <ChevronDown size={16} className="mt-1 text-text-tertiary" />}
      </button>

      {expanded && (
        <div className="mt-3 flex flex-col gap-1.5 border-t border-border-subtle pt-3">
          {isLoading ? (
            <Skeleton shape="text" className="h-12 w-full" />
          ) : topMovers.length === 0 ? (
            <p className="text-xs text-text-tertiary">No change from last month yet.</p>
          ) : (
            topMovers.map((c) => <CategoryDeltaRow key={c.category} {...c} />)
          )}
        </div>
      )}
    </Card>
  );
}
