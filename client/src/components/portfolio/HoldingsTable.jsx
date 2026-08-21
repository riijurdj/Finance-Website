import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, ArrowDown, ChevronUp, ChevronDown, Trash2 } from 'lucide-react';
import { formatINR } from '../../utils/currency';
import { useDeleteHolding } from '../../hooks/usePortfolio';
import { ROUTES } from '../../constants/routes';

const COLUMNS = [
  { key: 'name', label: 'Holding' },
  { key: 'quantity', label: 'Qty' },
  { key: 'avgBuyPrice', label: 'Avg. Price' },
  { key: 'currentPrice', label: 'LTP' },
  { key: 'currentValue', label: 'Value' },
  { key: 'pnl', label: 'P&L' },
];

function PnLCell({ pnl, pnlPct }) {
  const isUp = pnl >= 0;
  const Icon = isUp ? ArrowUp : ArrowDown;
  return (
    <span className={`tabular-nums inline-flex items-center gap-1 text-sm font-medium ${isUp ? 'text-positive' : 'text-negative'}`}>
      <Icon size={12} aria-hidden="true" />
      {formatINR(Math.abs(pnl))} ({Math.abs(pnlPct).toFixed(1)}%)
    </span>
  );
}

export default function HoldingsTable({ holdings }) {
  const [sortKey, setSortKey] = useState('currentValue');
  const [sortDir, setSortDir] = useState('desc');
  const deleteHolding = useDeleteHolding();

  const sorted = [...holdings].sort((a, b) => {
    const av = typeof a[sortKey] === 'string' ? a[sortKey].toLowerCase() : a[sortKey];
    const bv = typeof b[sortKey] === 'string' ? b[sortKey].toLowerCase() : b[sortKey];
    if (av < bv) return sortDir === 'asc' ? -1 : 1;
    if (av > bv) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  const toggleSort = (key) => {
    if (key === sortKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const handleDelete = (id, name) => {
    if (window.confirm(`Remove ${name} from your portfolio?`)) {
      deleteHolding.mutate(id);
    }
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-border-subtle">
            {COLUMNS.map((col) => (
              <th key={col.key} className="px-2 py-2 font-medium text-text-secondary">
                <button
                  type="button"
                  onClick={() => toggleSort(col.key)}
                  className="inline-flex items-center gap-0.5 transition-colors duration-fast hover:text-text-primary"
                >
                  {col.label}
                  {sortKey === col.key && (sortDir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />)}
                </button>
              </th>
            ))}
            <th className="px-2 py-2" />
          </tr>
        </thead>
        <tbody>
          {sorted.map((h) => (
            <tr key={h._id} className="border-b border-border-subtle transition-colors duration-fast hover:bg-border-subtle">
              <td className="px-2 py-3">
                <Link to={ROUTES.STOCK_DETAIL.replace(':stockId', h._id)} className="block hover:underline">
                  <p className="font-medium text-text-primary">
                    {h.ticker}
                    {h.assetClass === 'mutual_fund' && (
                      <span className="ml-1.5 rounded-sm bg-border-subtle px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-text-tertiary">
                        NAV
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-text-tertiary">{h.name}</p>
                </Link>
              </td>
              <td className="tabular-nums px-2 py-3 text-text-primary">{h.quantity}</td>
              <td className="tabular-nums px-2 py-3 text-text-primary">{formatINR(h.avgBuyPrice)}</td>
              <td className="tabular-nums px-2 py-3 text-text-primary">{formatINR(h.currentPrice)}</td>
              <td className="tabular-nums px-2 py-3 text-text-primary">{formatINR(h.currentValue)}</td>
              <td className="px-2 py-3"><PnLCell pnl={h.pnl} pnlPct={h.pnlPct} /></td>
              <td className="px-2 py-3 text-right">
                <button
                  type="button"
                  onClick={() => handleDelete(h._id, h.name)}
                  aria-label={`Remove ${h.name}`}
                  className="rounded-md p-1.5 text-text-tertiary transition-colors duration-fast hover:text-negative"
                >
                  <Trash2 size={14} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
