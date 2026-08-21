import { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import Card from '../common/Card';
import StockAutocomplete from '../common/StockAutocomplete';
import SignalBadge from './SignalBadge';
import { formatINR } from '../../utils/currency';
import { formatIST } from '../../utils/date';
import { useBacktest } from '../../hooks/useSignals';

function todayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

// Reuses signal.service.js's EXISTING calculateRSI/calculateMACD/calculateMA/
// applySignalRules verbatim (server-side, see backtestEngine.js) — this
// panel is just the form + result display around that.
export default function BacktestPanel() {
  const [stock, setStock] = useState(null);
  const [startDate, setStartDate] = useState(todayISO(-180));
  const [endDate, setEndDate] = useState(todayISO());
  const backtest = useBacktest();

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!stock) return;
    backtest.mutate({ ticker: stock.ticker, startDate, endDate });
  };

  return (
    <Card tier="hero">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
        <FlaskConical size={16} className="text-text-tertiary" aria-hidden="true" /> Backtest
      </h3>
      <p className="mt-1 text-xs text-text-secondary">
        Simulate this same signal engine against a stock's historical prices over any date range.
      </p>

      <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:flex-wrap">
        <div className="sm:w-56">
          <StockAutocomplete selected={stock} onSelect={setStock} label="Stock" />
        </div>
        <div>
          <label htmlFor="backtest-start" className="mb-1 block text-sm font-medium text-text-secondary">Start</label>
          <input
            id="backtest-start" type="date" value={startDate} max={endDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="backtest-end" className="mb-1 block text-sm font-medium text-text-secondary">End</label>
          <input
            id="backtest-end" type="date" value={endDate} min={startDate} max={todayISO()}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={!stock || backtest.isPending}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
        >
          {backtest.isPending ? 'Running…' : 'Run Backtest'}
        </button>
      </form>

      {backtest.isError && (
        <p role="alert" className="mt-3 text-xs text-negative">
          {backtest.error?.response?.data?.error?.message || 'Backtest failed — try a shorter date range.'}
        </p>
      )}

      {backtest.isSuccess && (
        <div className="mt-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <p className="text-[11px] text-text-tertiary">Trades</p>
              <p className="tabular-nums text-sm font-semibold text-text-primary">{backtest.data.summary.totalTrades}</p>
            </div>
            <div>
              <p className="text-[11px] text-text-tertiary">Win Rate</p>
              <p className="tabular-nums text-sm font-semibold text-text-primary">
                {backtest.data.summary.winRate !== null ? `${backtest.data.summary.winRate.toFixed(1)}%` : '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-text-tertiary">Avg Return</p>
              <p className="tabular-nums text-sm font-semibold text-text-primary">
                {backtest.data.summary.avgReturnPct !== null ? `${backtest.data.summary.avgReturnPct.toFixed(1)}%` : '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-text-tertiary">Total Return</p>
              <p className={`tabular-nums text-sm font-semibold ${backtest.data.summary.totalReturnPct >= 0 ? 'text-positive' : 'text-negative'}`}>
                {backtest.data.summary.totalReturnPct !== null ? `${backtest.data.summary.totalReturnPct.toFixed(1)}%` : '—'}
              </p>
            </div>
          </div>

          {backtest.data.trades.length === 0 ? (
            <p className="mt-4 text-xs text-text-tertiary">No trades were triggered in this date range.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-xs">
                <thead>
                  <tr className="border-b border-border-subtle text-text-secondary">
                    <th className="px-2 py-1.5 font-medium">Signal</th>
                    <th className="px-2 py-1.5 font-medium">Entry</th>
                    <th className="px-2 py-1.5 font-medium">Exit</th>
                    <th className="px-2 py-1.5 font-medium">Return</th>
                  </tr>
                </thead>
                <tbody>
                  {backtest.data.trades.map((t, i) => (
                    <tr key={i} className="border-b border-border-subtle">
                      <td className="px-2 py-2"><SignalBadge signal={t.signal} /></td>
                      <td className="tabular-nums px-2 py-2 text-text-primary">
                        {formatIST(t.entryDate)} · {formatINR(t.entryPrice)}
                      </td>
                      <td className="tabular-nums px-2 py-2 text-text-primary">
                        {formatIST(t.exitDate)} · {formatINR(t.exitPrice)}{t.stillOpen && <span className="ml-1 text-text-tertiary">(open)</span>}
                      </td>
                      <td className={`tabular-nums px-2 py-2 font-medium ${t.returnPct >= 0 ? 'text-positive' : 'text-negative'}`}>
                        {t.returnPct >= 0 ? '+' : ''}{t.returnPct.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
