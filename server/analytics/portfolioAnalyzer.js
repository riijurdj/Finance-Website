// Pure — see savingsAnalyzer.js header comment for the module convention.

const { standardDeviation } = require('./mathUtils');

/**
 * Return + a dispersion metric. "Volatility" here is the standard deviation
 * of each holding's own P&L% at a single point in time (how spread out the
 * portfolio's winners/losers are), NOT true price-history volatility — that
 * would need a full daily price time-series per holding, which isn't fetched
 * in bulk for cost/latency reasons. Documented simplification, per the
 * sprint's own "return, volatility basics" scope.
 * @param {Array<{ticker: string, currentValue: number, pnl: number, pnlPct: number}>} holdings
 */
function analyzePortfolioReturns(holdings) {
  if (holdings.length === 0) {
    return { totalInvested: 0, totalCurrentValue: 0, totalReturn: 0, totalReturnPct: 0, bestPerformer: null, worstPerformer: null, dispersion: 0 };
  }

  const totalCurrentValue = holdings.reduce((sum, h) => sum + h.currentValue, 0);
  const totalInvested = totalCurrentValue - holdings.reduce((sum, h) => sum + h.pnl, 0);
  const totalReturn = totalCurrentValue - totalInvested;
  const totalReturnPct = totalInvested > 0 ? (totalReturn / totalInvested) * 100 : 0;

  const sorted = [...holdings].sort((a, b) => b.pnlPct - a.pnlPct);
  const bestPerformer = { ticker: sorted[0].ticker, pnlPct: sorted[0].pnlPct };
  const worstPerformer = { ticker: sorted[sorted.length - 1].ticker, pnlPct: sorted[sorted.length - 1].pnlPct };

  const dispersion = standardDeviation(holdings.map((h) => h.pnlPct));

  return { totalInvested, totalCurrentValue, totalReturn, totalReturnPct, bestPerformer, worstPerformer, dispersion };
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;
// stock.service.js's getPriceHistory only accepts these preset windows —
// Sprint 8's benchmark comparison snaps a portfolio's actual (arbitrary)
// holding period to the nearest one rather than fetching a fully custom
// date range, per the sprint's own "use getPriceHistory, don't rebuild it"
// scope. Documented simplification, same spirit as this module's own
// "dispersion, not true volatility" note above.
const PERIOD_DAY_THRESHOLDS = [
  { period: '1m', maxDays: 45 },
  { period: '3m', maxDays: 180 },
];
const DEFAULT_PERIOD = '1y';

/**
 * Earliest transaction/creation date across all holdings -> the nearest
 * preset benchmark window ('1m'/'3m'/'1y').
 * @param {Array<{transactions?: Array<{date: string|Date}>, createdAt: string|Date}>} holdings
 */
function resolveBenchmarkPeriod(holdings, now = new Date()) {
  if (holdings.length === 0) return DEFAULT_PERIOD;

  const earliestTimes = holdings.map((h) => {
    const firstBuyDate = h.transactions?.[0]?.date || h.createdAt;
    return new Date(firstBuyDate).getTime();
  });
  const earliest = Math.min(...earliestTimes);
  const daysHeld = (now.getTime() - earliest) / MS_PER_DAY;

  const match = PERIOD_DAY_THRESHOLDS.find((t) => daysHeld <= t.maxDays);
  return match ? match.period : DEFAULT_PERIOD;
}

/**
 * % return from a chronological price-history array (first close -> last
 * close). Returns null when there isn't enough data to compute a return.
 * @param {Array<{close: number}>} priceHistory
 */
function computeBenchmarkReturn(priceHistory) {
  if (!priceHistory || priceHistory.length < 2) return null;
  const first = priceHistory[0].close;
  const last = priceHistory[priceHistory.length - 1].close;
  if (!first) return null;
  return ((last - first) / first) * 100;
}

module.exports = { analyzePortfolioReturns, resolveBenchmarkPeriod, computeBenchmarkReturn };
