// RSI 0-100 as a horizontal gauge with oversold/overbought zones shaded and a
// marker at the current value — same progress-bar-with-inline-width pattern as
// BudgetCard's spend bar (Tailwind can't express an arbitrary computed %).
export default function RSIGauge({ rsi }) {
  if (rsi == null) return <p className="text-xs text-text-tertiary">RSI unavailable — not enough price history yet.</p>;

  const pct = Math.min(100, Math.max(0, rsi));
  const zoneColor = rsi < 35 ? 'bg-positive' : rsi > 70 ? 'bg-negative' : 'bg-accent';

  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs text-text-secondary">
        <span>RSI (14)</span>
        <span className="tabular-nums font-medium text-text-primary">{rsi.toFixed(1)}</span>
      </div>
      <div className="relative h-2 overflow-hidden rounded-full bg-border-subtle">
        {/* Oversold (<35) and overbought (>70) reference zones */}
        <div className="absolute inset-y-0 left-0 w-[35%] bg-positive-bg" />
        <div className="absolute inset-y-0 right-0 w-[30%] bg-negative-bg" />
        <div className={`absolute inset-y-0 left-0 w-0.5 rounded-full ${zoneColor}`} style={{ left: `${pct}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-text-tertiary">
        <span>0 · Oversold</span>
        <span>70 · Overbought</span>
        <span>100</span>
      </div>
    </div>
  );
}
