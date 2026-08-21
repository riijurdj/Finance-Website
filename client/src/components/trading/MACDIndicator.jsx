// The Signal model caches only the current MACD/signal-line values (not the
// full historical series), so this renders the current bullish/bearish state
// as a diverging histogram bar rather than a fabricated trend line — an honest
// read of the data actually available, not a true multi-day sparkline.
export default function MACDIndicator({ macd, macdSignal }) {
  if (macd == null || macdSignal == null) {
    return <p className="text-xs text-text-tertiary">MACD unavailable — not enough price history yet.</p>;
  }

  const histogram = macd - macdSignal;
  const isBullish = histogram > 0;
  const magnitude = Math.min(100, (Math.abs(histogram) / (Math.abs(macd) + Math.abs(macdSignal) || 1)) * 100);

  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs text-text-secondary">
        <span>MACD</span>
        <span className={`font-medium ${isBullish ? 'text-positive' : 'text-negative'}`}>
          {isBullish ? 'Bullish' : 'Bearish'}
        </span>
      </div>
      <div className="flex h-2 overflow-hidden rounded-full bg-border-subtle">
        <div className="flex w-1/2 justify-end">
          {!isBullish && <div className="h-full rounded-l-full bg-negative" style={{ width: `${magnitude}%` }} />}
        </div>
        <div className="w-1/2">
          {isBullish && <div className="h-full rounded-r-full bg-positive" style={{ width: `${magnitude}%` }} />}
        </div>
      </div>
      <div className="mt-1 flex justify-between text-[10px] tabular-nums text-text-tertiary">
        <span>MACD {macd.toFixed(2)}</span>
        <span>Signal {macdSignal.toFixed(2)}</span>
      </div>
    </div>
  );
}
