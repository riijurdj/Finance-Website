import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet, ChevronDown, ChevronUp, ArrowUp, ArrowDown } from 'lucide-react';
import Card from '../common/Card';
import Skeleton from '../common/Skeleton';
import { formatINR } from '../../utils/currency';
import { formatIST } from '../../utils/date';
import { useNetWorthChange } from '../../hooks/useAnalytics';
import { ROUTES } from '../../constants/routes';

function BreakdownRow({ label, value, negative }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-text-tertiary">{label}</span>
      <span className={`tabular-nums font-medium ${negative ? 'text-negative' : 'text-text-secondary'}`}>
        {negative ? '−' : ''}{formatINR(value)}
      </span>
    </div>
  );
}

// "Why did this change?" — fetched lazily, only once expanded, against the
// most recent prior day's snapshot (server/services/analytics.service.js).
function WhyDidThisChange({ enabled }) {
  const { data, isLoading } = useNetWorthChange(enabled);
  if (!enabled || isLoading || !data) return null;

  if (data.previousNetWorth === null) {
    return <p className="mt-3 border-t border-border-subtle pt-3 text-xs text-text-tertiary">{data.message}</p>;
  }

  const isUp = data.change >= 0;
  const Icon = isUp ? ArrowUp : ArrowDown;
  return (
    <div className="mt-3 border-t border-border-subtle pt-3">
      <p className={`inline-flex items-center gap-1 text-xs font-medium ${isUp ? 'text-positive' : 'text-negative'}`}>
        <Icon size={12} aria-hidden="true" />
        {formatINR(Math.abs(data.change))} ({Math.abs(data.changePct).toFixed(1)}%) since {formatIST(data.previousDate)}
      </p>
    </div>
  );
}

// Net Worth is the one KPI card with a click-to-expand breakdown (§9: never
// show a single number without the ability to see what it's made of) — the
// other 3 dashboard KPIs are single derived values with nothing to expand into.
export default function NetWorthCard({ netWorth, netWorthIsSet, assetsBreakdown, liabilitiesTotal, loading }) {
  const [expanded, setExpanded] = useState(false);

  if (loading) {
    return (
      <Card tier="hero">
        <Skeleton shape="text" className="mb-3 w-24" />
        <Skeleton shape="text" className="h-8 w-32" />
      </Card>
    );
  }

  // "Not set" distinguishes a genuinely-zero net worth from a user who
  // hasn't added any accounts/liabilities/holdings yet — showing ₹0 in the
  // latter case reads as a real (and alarming) balance rather than an
  // empty state.
  if (netWorthIsSet === false) {
    return (
      <Card tier="hero">
        <p className="flex items-center gap-1.5 text-sm text-text-secondary">
          <Wallet size={18} className="text-text-tertiary" aria-hidden="true" /> Net Worth
        </p>
        <p className="mt-2 text-2xl font-bold text-text-tertiary">Not set</p>
        <Link to={ROUTES.ACCOUNTS} className="mt-1 inline-block text-xs font-medium text-accent transition-colors duration-fast hover:underline">
          Add an account to get started
        </Link>
      </Card>
    );
  }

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
            <Wallet size={18} className="text-text-tertiary" aria-hidden="true" /> Net Worth
          </p>
          <p className="tabular-nums mt-2 text-2xl font-bold text-text-primary">{formatINR(netWorth)}</p>
        </div>
        {expanded ? <ChevronUp size={16} className="mt-1 text-text-tertiary" /> : <ChevronDown size={16} className="mt-1 text-text-tertiary" />}
      </button>

      {expanded && assetsBreakdown && (
        <div className="mt-3 flex flex-col gap-1.5 border-t border-border-subtle pt-3">
          <BreakdownRow label="Cash & Bank" value={assetsBreakdown.cash} />
          <BreakdownRow label="Investments" value={assetsBreakdown.investments} />
          <BreakdownRow label="Other Assets" value={assetsBreakdown.other} />
          <BreakdownRow label="Liabilities" value={liabilitiesTotal} negative />
        </div>
      )}

      <WhyDidThisChange enabled={expanded} />
    </Card>
  );
}
