import { useState } from 'react';
import { ArrowUp, ArrowDown, Bell, BellRing, Trash2 } from 'lucide-react';
import { formatINR } from '../../utils/currency';
import { useRemoveStock } from '../../hooks/useWatchlist';
import AlertModal from './AlertModal';

function ChangeCell({ changePercent }) {
  if (changePercent == null) return <span className="text-text-tertiary">—</span>;
  const isUp = changePercent >= 0;
  const Icon = isUp ? ArrowUp : ArrowDown;
  return (
    <span className={`tabular-nums inline-flex items-center gap-1 text-sm font-medium ${isUp ? 'text-positive' : 'text-negative'}`}>
      <Icon size={12} aria-hidden="true" />
      {Math.abs(changePercent).toFixed(2)}%
    </span>
  );
}

export default function WatchlistTable({ stocks }) {
  const removeStock = useRemoveStock();
  const [alertTarget, setAlertTarget] = useState(null);

  const handleRemove = (ticker, name) => {
    if (window.confirm(`Remove ${name} from your watchlist?`)) {
      removeStock.mutate(ticker);
    }
  };

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead>
            <tr className="border-b border-border-subtle">
              <th className="px-2 py-2 font-medium text-text-secondary">Stock</th>
              <th className="px-2 py-2 font-medium text-text-secondary">Price</th>
              <th className="px-2 py-2 font-medium text-text-secondary">Change</th>
              <th className="px-2 py-2 font-medium text-text-secondary">Alert</th>
              <th className="px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {stocks.map((s) => (
              <tr key={s.ticker} className="border-b border-border-subtle transition-colors duration-fast hover:bg-border-subtle">
                <td className="px-2 py-3">
                  <p className="font-medium text-text-primary">{s.ticker}</p>
                  <p className="text-xs text-text-tertiary">{s.name}</p>
                </td>
                <td className="tabular-nums px-2 py-3 text-text-primary">
                  {s.currentPrice != null ? formatINR(s.currentPrice) : '—'}
                </td>
                <td className="px-2 py-3"><ChangeCell changePercent={s.changePercent} /></td>
                <td className="px-2 py-3">
                  <button
                    type="button"
                    onClick={() => setAlertTarget(s)}
                    aria-label={`Set price alert for ${s.name}`}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors duration-fast ${
                      s.alertTriggered
                        ? 'bg-warning-bg text-warning'
                        : s.alertAbove != null || s.alertBelow != null
                          ? 'text-accent hover:bg-border-subtle'
                          : 'text-text-tertiary hover:bg-border-subtle'
                    }`}
                  >
                    {s.alertTriggered ? <BellRing size={13} /> : <Bell size={13} />}
                    {s.alertAbove != null || s.alertBelow != null ? 'Set' : 'None'}
                  </button>
                </td>
                <td className="px-2 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleRemove(s.ticker, s.name)}
                    aria-label={`Remove ${s.name}`}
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

      {alertTarget && <AlertModal stock={alertTarget} onClose={() => setAlertTarget(null)} />}
    </>
  );
}
