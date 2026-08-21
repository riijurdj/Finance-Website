const defaultStockService = require('./stock.service');
const defaultSignalRepo = require('../repositories/signal.repository');
const defaultWatchlistRepo = require('../repositories/watchlist.repository');
const defaultSignalHistoryRepo = require('../repositories/signalHistory.repository');
const defaultGeminiAdapter = require('../adapters/gemini.adapter');
const logger = require('../utils/logger');
const { ValidationError } = require('../utils/errors');
const {
  SIGNAL_THRESHOLDS, SIGNAL_HISTORY_PERIOD, SIGNAL_MIN_DATA_POINTS,
  SIGNAL_FORWARD_RETURN_HORIZONS, BACKTEST_MAX_RANGE_DAYS,
} = require('../config/constants');
// Required lazily inside runBacktest(), not here — backtestEngine.js itself
// requires THIS file (to reuse calculateRSI/calculateMACD/calculateMA/
// applySignalRules verbatim, per the sprint's "do not rebuild them"
// instruction), so a top-level require here would be circular and would see
// this module's exports before they're populated.

const {
  RSI_PERIOD, RSI_OVERSOLD, RSI_OVERBOUGHT,
  MA_SHORT_PERIOD, MA_LONG_PERIOD,
  MACD_FAST_PERIOD, MACD_SLOW_PERIOD, MACD_SIGNAL_PERIOD,
  VOLUME_SPIKE_LOOKBACK, VOLUME_SPIKE_MULTIPLIER,
} = SIGNAL_THRESHOLDS;

/** Wilder's RSI. Returns null when there isn't enough history yet. */
function calculateRSI(closes, period = RSI_PERIOD) {
  if (closes.length < period + 1) return null;

  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i += 1) {
    const change = closes[i] - closes[i - 1];
    if (change > 0) avgGain += change;
    else avgLoss -= change;
  }
  avgGain /= period;
  avgLoss /= period;

  for (let i = period + 1; i < closes.length; i += 1) {
    const change = closes[i] - closes[i - 1];
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? -change : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function calculateEMASeries(values, period) {
  const k = 2 / (period + 1);
  const ema = [values[0]];
  for (let i = 1; i < values.length; i += 1) {
    ema.push(values[i] * k + ema[i - 1] * (1 - k));
  }
  return ema;
}

/**
 * Returns { macd, signal, histogram } — histogram > 0 means MACD is above its
 * signal line (bullish state), < 0 means bearish. This is a simplified "current
 * state" read, not true crossover-event detection (which needs the prior period's
 * histogram sign too) — a deliberate simplification for a rule engine, not a
 * full technical-analysis platform.
 */
function calculateMACD(closes, fastPeriod = MACD_FAST_PERIOD, slowPeriod = MACD_SLOW_PERIOD, signalPeriod = MACD_SIGNAL_PERIOD) {
  if (closes.length < slowPeriod + signalPeriod) return null;

  const emaFast = calculateEMASeries(closes, fastPeriod);
  const emaSlow = calculateEMASeries(closes, slowPeriod);
  const macdLine = closes.map((_, i) => emaFast[i] - emaSlow[i]);
  const signalLine = calculateEMASeries(macdLine, signalPeriod);

  const macd = macdLine[macdLine.length - 1];
  const signal = signalLine[signalLine.length - 1];
  return { macd, signal, histogram: macd - signal };
}

/** Simple moving average of the most recent `period` closes. Null if insufficient data. */
function calculateMA(closes, period) {
  if (closes.length < period) return null;
  const slice = closes.slice(-period);
  return slice.reduce((sum, c) => sum + c, 0) / period;
}

/** True when today's volume exceeds `multiplier`x the average of the prior `lookback` days. */
function detectVolumeSpike(volumes, lookback = VOLUME_SPIKE_LOOKBACK, multiplier = VOLUME_SPIKE_MULTIPLIER) {
  if (volumes.length < lookback + 1) return false;
  const priorDays = volumes.slice(-(lookback + 1), -1);
  const avg = priorDays.reduce((sum, v) => sum + v, 0) / priorDays.length;
  const today = volumes[volumes.length - 1];
  return avg > 0 && today > avg * multiplier;
}

// Page 8 spec: BUY when RSI oversold + price above the long MA + bullish MACD state;
// SELL is the symmetric opposite (RSI overbought + price below the short MA + bearish
// MACD). A pure function so the rule combinations are trivial to unit test directly.
function applySignalRules(rsi, currentPrice, ma20, ma50, histogram) {
  if (rsi < RSI_OVERSOLD && currentPrice > ma50 && histogram > 0) return 'BUY';
  if (rsi > RSI_OVERBOUGHT && currentPrice < ma20 && histogram < 0) return 'SELL';
  return 'HOLD';
}

/**
 * Sprint 9 — win rate / average return / profit factor for one forward-
 * return horizon across SignalHistory rows. Direction-aware: a BUY signal
 * wins on a positive forward return, a SELL signal wins on a NEGATIVE one
 * (the price actually fell, as predicted) — both count as a correct call.
 * The sprint's own spec describes win rate only via a BUY example, but
 * scoring SELL signals as always-losing would understate the track record
 * dishonestly, so both directions are credited symmetrically here.
 * @param {Array<{signal: 'BUY'|'SELL', [horizonField]: ?number}>} rows
 * @param {string} horizonField - e.g. 'forwardReturn5d'
 */
function computeTrackRecordStats(rows, horizonField) {
  const withReturn = rows.filter((r) => typeof r[horizonField] === 'number');
  const sampleSize = withReturn.length;
  if (sampleSize === 0) {
    return { sampleSize: 0, winRate: null, avgReturnPct: null, profitFactor: null };
  }

  let wins = 0;
  let grossProfit = 0;
  let grossLoss = 0;
  let totalReturn = 0;
  for (const row of withReturn) {
    const directionalReturn = row.signal === 'SELL' ? -row[horizonField] : row[horizonField];
    totalReturn += directionalReturn;
    if (directionalReturn > 0) {
      wins += 1;
      grossProfit += directionalReturn;
    } else if (directionalReturn < 0) {
      grossLoss += -directionalReturn;
    }
  }

  return {
    sampleSize,
    winRate: (wins / sampleSize) * 100,
    avgReturnPct: totalReturn / sampleSize,
    // Undefined (not Infinity) when there have been no losing trades yet to divide by.
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : null,
  };
}

class SignalService {
  constructor(
    stockService = defaultStockService,
    signalRepo = defaultSignalRepo,
    watchlistRepo = defaultWatchlistRepo,
    geminiAdapter = defaultGeminiAdapter,
    signalHistoryRepo = defaultSignalHistoryRepo
  ) {
    this.stockService = stockService;
    this.signalRepo = signalRepo;
    this.watchlistRepo = watchlistRepo;
    this.geminiAdapter = geminiAdapter;
    this.signalHistoryRepo = signalHistoryRepo;
  }

  // Best-effort plain-English explanation (FR-ALGO-04). Only public technical
  // indicator values are sent — no user data, so no anonymization concern here.
  // Failures degrade to null rather than blocking signal generation (NFR-REL-02).
  async #getCommentary(ticker, signalType, indicators) {
    try {
      const prompt =
        `In one plain-English sentence, explain why an Indian stock (${ticker}) shows a ` +
        `${signalType} signal given these technical indicators: RSI=${indicators.rsi.toFixed(1)}, ` +
        `current price is ${indicators.priceVsMa50 >= 0 ? 'above' : 'below'} its 50-day moving average, ` +
        `MACD trend is ${indicators.histogram > 0 ? 'bullish' : 'bearish'}. Keep it under 30 words, no disclaimers.`;
      return await this.geminiAdapter.generateText(prompt);
    } catch (err) {
      logger.warn('Signal AI commentary failed, continuing without it', { ticker, error: err.message });
      return null;
    }
  }

  async generateSignal(ticker) {
    const cached = await this.signalRepo.findByTicker(ticker);
    if (cached) return cached;

    const history = await this.stockService.getPriceHistory(ticker, SIGNAL_HISTORY_PERIOD);
    const closes = history.map((h) => h.close).filter((c) => typeof c === 'number');
    const volumes = history.map((h) => h.volume).filter((v) => typeof v === 'number');

    if (closes.length < SIGNAL_MIN_DATA_POINTS) {
      const result = {
        signal: 'HOLD',
        indicators: { rsi: null, macd: null, macdSignal: null, ma20: null, ma50: null, volumeSpike: false },
        aiCommentary: null,
      };
      return this.signalRepo.upsert(ticker, result);
    }

    const rsi = calculateRSI(closes);
    const macdResult = calculateMACD(closes);
    const ma20 = calculateMA(closes, MA_SHORT_PERIOD);
    const ma50 = calculateMA(closes, MA_LONG_PERIOD);
    const currentPrice = closes[closes.length - 1];
    const volumeSpike = detectVolumeSpike(volumes);

    const signalType = applySignalRules(rsi, currentPrice, ma20, ma50, macdResult.histogram);
    const indicators = {
      rsi,
      macd: macdResult.macd,
      macdSignal: macdResult.signal,
      ma20,
      ma50,
      volumeSpike,
    };

    // Only actionable signals get an AI explanation — HOLD needs no commentary
    // and this keeps Gemini calls proportional to signals that matter.
    const aiCommentary =
      signalType !== 'HOLD'
        ? await this.#getCommentary(ticker, signalType, { rsi, histogram: macdResult.histogram, priceVsMa50: currentPrice - ma50 })
        : null;

    // Sprint 9: append a PERMANENT SignalHistory row for every fresh BUY/SELL
    // (never HOLD — nothing to track a forward return against). Best-effort —
    // a history-write failure must never block returning the actual signal.
    if (signalType !== 'HOLD') {
      try {
        await this.signalHistoryRepo.create(ticker, signalType, currentPrice);
      } catch (err) {
        logger.warn('Failed to record signal history', { ticker, signalType, error: err.message });
      }
    }

    return this.signalRepo.upsert(ticker, { signal: signalType, indicators, aiCommentary });
  }

  async getSignal(ticker) {
    return this.generateSignal(ticker);
  }

  async getSignalsForWatchlist(userId) {
    const watchlist = await this.watchlistRepo.findByUser(userId);
    const tickers = (watchlist?.stocks || []).map((s) => s.ticker);
    if (tickers.length === 0) return [];

    const results = await Promise.allSettled(tickers.map((t) => this.generateSignal(t)));
    return results.map((r, i) => {
      if (r.status === 'fulfilled') return r.value;
      logger.warn('Signal generation failed for watchlist ticker', { ticker: tickers[i], error: r.reason?.message });
      return {
        ticker: tickers[i],
        signal: 'HOLD',
        indicators: null,
        aiCommentary: null,
        error: 'Signal temporarily unavailable',
      };
    });
  }

  // Sprint 9 — GET /signals/track-record. Aggregates ALL recorded
  // SignalHistory across every user (shared, ticker-keyed history — same
  // reasoning as the rest of this file's public-market-data posture), one
  // stat block per forward-return horizon.
  async getTrackRecord() {
    const rows = await this.signalHistoryRepo.findAll();
    const trackRecord = {};
    for (const { days, field } of SIGNAL_FORWARD_RETURN_HORIZONS) {
      trackRecord[`${days}d`] = computeTrackRecordStats(rows, field);
    }
    return trackRecord;
  }

  // Sprint 9 — POST /signals/backtest. Fetches historical price data for the
  // requested range and hands it to backtestEngine.js, which re-runs THIS
  // file's own calculateRSI/calculateMACD/calculateMA/applySignalRules day
  // by day — no signal logic is reimplemented here or there.
  async runBacktest(ticker, startDate, endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const rangeDays = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
    if (rangeDays <= 0) throw new ValidationError('endDate must be after startDate', 'endDate');
    if (rangeDays > BACKTEST_MAX_RANGE_DAYS) {
      throw new ValidationError(`Date range cannot exceed ${BACKTEST_MAX_RANGE_DAYS} days`, 'endDate');
    }

    const history = await this.stockService.getPriceHistoryRange(ticker, start, end);
    // Lazy require — backtestEngine.js requires this file back (to reuse the
    // pure functions below verbatim), so a top-level require here would be circular.
    const { runBacktest: simulateBacktest } = require('../analytics/backtestEngine'); // eslint-disable-line global-require
    return simulateBacktest(history);
  }
}

const signalService = new SignalService();
module.exports = signalService;
module.exports.SignalService = SignalService;
module.exports.calculateRSI = calculateRSI;
module.exports.calculateMACD = calculateMACD;
module.exports.calculateMA = calculateMA;
module.exports.detectVolumeSpike = detectVolumeSpike;
module.exports.applySignalRules = applySignalRules;
module.exports.computeTrackRecordStats = computeTrackRecordStats;
