// Sprint 9 — historical simulation for POST /signals/backtest. Reuses Day 9's
// EXISTING calculateRSI/calculateMACD/calculateMA/applySignalRules verbatim
// (imported from signal.service.js, never reimplemented) — the only new code
// here is the day-by-day historical walk and trade-log bookkeeping. Pure —
// no DB access, no Gemini call.
const { calculateRSI, calculateMACD, calculateMA, applySignalRules } = require('../services/signal.service');
const { SIGNAL_THRESHOLDS, SIGNAL_MIN_DATA_POINTS } = require('../config/constants');

const { MA_SHORT_PERIOD, MA_LONG_PERIOD } = SIGNAL_THRESHOLDS;

function closeTrade(position, exitDate, exitPrice, stillOpen = false) {
  const returnPct =
    position.signal === 'BUY'
      ? ((exitPrice - position.entryPrice) / position.entryPrice) * 100
      : ((position.entryPrice - exitPrice) / position.entryPrice) * 100;
  return { ...position, exitDate, exitPrice, returnPct, stillOpen };
}

function summarizeTrades(trades) {
  const totalTrades = trades.length;
  if (totalTrades === 0) return { totalTrades: 0, winRate: null, avgReturnPct: null, totalReturnPct: null };

  const wins = trades.filter((t) => t.returnPct > 0).length;
  const totalReturnPct = trades.reduce((sum, t) => sum + t.returnPct, 0);
  return {
    totalTrades,
    winRate: (wins / totalTrades) * 100,
    avgReturnPct: totalReturnPct / totalTrades,
    totalReturnPct,
  };
}

/**
 * Walks `history` day by day, applying the exact same live-signal rules at
 * each point (using only data available up to that day — no lookahead), and
 * simulates entering/exiting a position on each BUY/SELL flip.
 * @param {Array<{date: string|Date, close: number}>} history - chronological OHLCV rows
 */
function runBacktest(history) {
  const sorted = [...history].sort((a, b) => new Date(a.date) - new Date(b.date));
  const trades = [];
  let position = null;

  for (let i = SIGNAL_MIN_DATA_POINTS; i < sorted.length; i += 1) {
    const closes = sorted.slice(0, i + 1).map((h) => h.close);
    const rsi = calculateRSI(closes);
    const macdResult = calculateMACD(closes);
    const ma20 = calculateMA(closes, MA_SHORT_PERIOD);
    const ma50 = calculateMA(closes, MA_LONG_PERIOD);
    if (rsi === null || macdResult === null || ma20 === null || ma50 === null) continue;

    const currentPrice = closes[closes.length - 1];
    const currentDate = sorted[i].date;
    const signal = applySignalRules(rsi, currentPrice, ma20, ma50, macdResult.histogram);

    if (!position && signal !== 'HOLD') {
      position = { signal, entryDate: currentDate, entryPrice: currentPrice };
    } else if (position && signal !== 'HOLD' && signal !== position.signal) {
      trades.push(closeTrade(position, currentDate, currentPrice));
      position = { signal, entryDate: currentDate, entryPrice: currentPrice };
    }
  }

  if (position) {
    const last = sorted[sorted.length - 1];
    trades.push(closeTrade(position, last.date, last.close, true));
  }

  return { trades, summary: summarizeTrades(trades) };
}

module.exports = { runBacktest };
