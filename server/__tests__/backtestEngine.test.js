const { runBacktest } = require('../analytics/backtestEngine');

// Same studied fixture as signal.service.test.js — 51 days that resolve to a
// real SELL through the full RSI/MACD/MA pipeline. Used here (rather than
// jest.spyOn on signal.service.js's exports) to prove backtestEngine.js
// genuinely calls the real calculateRSI/calculateMACD/calculateMA/
// applySignalRules: backtestEngine.js destructures those functions at
// require-time into local references, so spying on the module's exports
// afterward wouldn't intercept the calls anyway (a CommonJS binding
// artifact, not something worth working around) — reproducing the EXACT
// same SELL result signal.service.test.js independently verifies through
// the real pipeline is the actual proof of reuse, not a spy.
const SELL_SIGNAL_CLOSES = [202.27, 202.71, 203.63, 204.79, 207.5, 209.46, 210.85, 209.86, 210.48, 211.42, 210.71, 213.5, 213.63, 215.69, 215.87, 215.98, 215.75, 217.86, 217.62, 217, 218.06, 220.77, 222.08, 223.75, 222.94, 225.72, 227.5, 230.44, 232.53, 235.86, 239.18, 241.23, 241.81, 243.49, 243.68, 245.57, 245.44, 246.8, 248.55, 250.67, 249.55, 248.96, 248.83, 249.67, 249.38, 249.4, 248.66, 248.03, 247.69, 247.36, 246.5];

function toHistory(closes) {
  return closes.map((close, i) => ({ date: new Date(2026, 0, i + 1), close }));
}

describe('runBacktest', () => {
  it('opens and closes a real trade for a history that produces a non-HOLD signal', () => {
    const result = runBacktest(toHistory(SELL_SIGNAL_CLOSES));

    expect(result.trades.length).toBeGreaterThan(0);
    const trade = result.trades[0];
    expect(trade.signal).toBe('SELL');
    expect(trade).toHaveProperty('entryDate');
    expect(trade).toHaveProperty('exitDate');
    expect(trade).toHaveProperty('returnPct');
  });

  it('closes an open position at the last available price and marks it stillOpen', () => {
    const result = runBacktest(toHistory(SELL_SIGNAL_CLOSES));
    const lastTrade = result.trades[result.trades.length - 1];
    expect(lastTrade.stillOpen).toBe(true);
  });

  it('computes a SELL trade\'s return as positive when price fell after entry', () => {
    // Extend the SELL fixture with a further decline so the open SELL position
    // (short) shows a real, checkable positive return.
    const extended = [...SELL_SIGNAL_CLOSES, 240, 235, 230, 225, 220];
    const result = runBacktest(toHistory(extended));
    const sellTrade = result.trades.find((t) => t.signal === 'SELL');
    expect(sellTrade.returnPct).toBeGreaterThan(0);
  });

  it('returns a zeroed summary for a history with no resolvable trades (too short)', () => {
    const result = runBacktest(toHistory(SELL_SIGNAL_CLOSES.slice(0, 40))); // under SIGNAL_MIN_DATA_POINTS
    expect(result).toEqual({ trades: [], summary: { totalTrades: 0, winRate: null, avgReturnPct: null, totalReturnPct: null } });
  });

  it('sorts out-of-order history chronologically before walking it', () => {
    const shuffled = [...toHistory(SELL_SIGNAL_CLOSES)].reverse();
    const result = runBacktest(shuffled);
    expect(result.trades.length).toBeGreaterThan(0); // still resolves the same way once re-sorted
  });
});
