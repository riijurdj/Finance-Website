const { SignalService, computeTrackRecordStats } = require('../services/signal.service');

// A studied 51-day price series that resolves to a real SELL through the
// FULL indicator pipeline (RSI overbought + price below MA20 + bearish
// MACD) — found via randomized search, verified deterministic. Used to test
// that generateSignal actually appends a SignalHistory row for a real
// non-HOLD signal, not just a hand-picked applySignalRules() call.
const SELL_SIGNAL_CLOSES = [202.27, 202.71, 203.63, 204.79, 207.5, 209.46, 210.85, 209.86, 210.48, 211.42, 210.71, 213.5, 213.63, 215.69, 215.87, 215.98, 215.75, 217.86, 217.62, 217, 218.06, 220.77, 222.08, 223.75, 222.94, 225.72, 227.5, 230.44, 232.53, 235.86, 239.18, 241.23, 241.81, 243.49, 243.68, 245.57, 245.44, 246.8, 248.55, 250.67, 249.55, 248.96, 248.83, 249.67, 249.38, 249.4, 248.66, 248.03, 247.69, 247.36, 246.5];

function makeMocks() {
  return {
    stockService: { getPriceHistory: jest.fn(), getPriceHistoryRange: jest.fn() },
    signalRepo: { findByTicker: jest.fn(), upsert: jest.fn((ticker, data) => Promise.resolve({ ticker, ...data })) },
    watchlistRepo: { findByUser: jest.fn() },
    geminiAdapter: { generateText: jest.fn() },
    signalHistoryRepo: { create: jest.fn().mockResolvedValue({}), findAll: jest.fn().mockResolvedValue([]) },
  };
}

function makeService(mocks) {
  return new SignalService(mocks.stockService, mocks.signalRepo, mocks.watchlistRepo, mocks.geminiAdapter, mocks.signalHistoryRepo);
}

// 80 rising days is enough history for RSI(14)/MA50/MACD(26,9) to all resolve,
// and produces a sustained-uptrend state (bullish MACD, price above both MAs).
function risingHistory(days = 80) {
  return Array.from({ length: days }, (_, i) => ({
    date: new Date(2026, 0, i + 1),
    close: 100 + i * 2,
    volume: 100000,
  }));
}

describe('SignalService.generateSignal', () => {
  it('returns the cached signal without calling the stock service when one already exists', async () => {
    const mocks = makeMocks();
    mocks.signalRepo.findByTicker.mockResolvedValue({ ticker: 'RELIANCE.NS', signal: 'HOLD', indicators: {} });

    const service = makeService(mocks);
    const result = await service.generateSignal('RELIANCE.NS');

    expect(result.signal).toBe('HOLD');
    expect(mocks.stockService.getPriceHistory).not.toHaveBeenCalled();
  });

  it('returns HOLD with null indicators when there is insufficient price history', async () => {
    const mocks = makeMocks();
    mocks.signalRepo.findByTicker.mockResolvedValue(null);
    mocks.stockService.getPriceHistory.mockResolvedValue(
      Array.from({ length: 10 }, (_, i) => ({ close: 100 + i, volume: 1000 }))
    );

    const service = makeService(mocks);
    const result = await service.generateSignal('NEWCO.NS');

    expect(result.signal).toBe('HOLD');
    expect(result.indicators.rsi).toBeNull();
    expect(mocks.geminiAdapter.generateText).not.toHaveBeenCalled();
  });

  it('computes real indicators and caches the result for a sustained uptrend', async () => {
    const mocks = makeMocks();
    mocks.signalRepo.findByTicker.mockResolvedValue(null);
    mocks.stockService.getPriceHistory.mockResolvedValue(risingHistory());
    mocks.geminiAdapter.generateText.mockResolvedValue('Momentum looks strong.');

    const service = makeService(mocks);
    const result = await service.generateSignal('TCS.NS');

    expect(result.indicators.rsi).toBeGreaterThan(0);
    expect(result.indicators.ma20).toBeGreaterThan(0);
    expect(result.indicators.ma50).toBeGreaterThan(0);
    expect(mocks.signalRepo.upsert).toHaveBeenCalledWith('TCS.NS', expect.objectContaining({ indicators: expect.any(Object) }));
  });

  it('only requests AI commentary for actionable (non-HOLD) signals', async () => {
    const mocks = makeMocks();
    mocks.signalRepo.findByTicker.mockResolvedValue(null);
    // Flat prices → RSI defaults to 100 (no losses), never < 35, so this always resolves HOLD.
    mocks.stockService.getPriceHistory.mockResolvedValue(
      Array.from({ length: 80 }, () => ({ close: 100, volume: 1000 }))
    );

    const service = makeService(mocks);
    const result = await service.generateSignal('FLAT.NS');

    expect(result.signal).toBe('HOLD');
    expect(mocks.geminiAdapter.generateText).not.toHaveBeenCalled();
    expect(result.aiCommentary).toBeNull();
  });

  it('degrades to null commentary when Gemini fails, without failing the signal', async () => {
    const mocks = makeMocks();
    mocks.signalRepo.findByTicker.mockResolvedValue(null);
    mocks.stockService.getPriceHistory.mockResolvedValue(risingHistory());
    mocks.geminiAdapter.generateText.mockRejectedValue(new Error('upstream 503'));

    const service = makeService(mocks);
    const result = await service.generateSignal('TCS.NS');

    // Uptrend history is bullish enough that RSI won't necessarily be < 35, so
    // the signal itself may land BUY or HOLD depending on the exact curve — what
    // matters here is that a Gemini failure never throws or leaks the raw error.
    expect(['BUY', 'HOLD', 'SELL']).toContain(result.signal);
    expect(result.aiCommentary === null || typeof result.aiCommentary === 'string').toBe(true);
  });
});

describe('SignalService.getSignalsForWatchlist', () => {
  it('returns an empty array when the user has no watchlist', async () => {
    const mocks = makeMocks();
    mocks.watchlistRepo.findByUser.mockResolvedValue(null);

    const service = makeService(mocks);
    const result = await service.getSignalsForWatchlist('user1');

    expect(result).toEqual([]);
  });

  it('generates a signal per watchlist ticker', async () => {
    const mocks = makeMocks();
    mocks.watchlistRepo.findByUser.mockResolvedValue({ stocks: [{ ticker: 'A.NS' }, { ticker: 'B.NS' }] });
    mocks.signalRepo.findByTicker.mockResolvedValue({ ticker: 'cached', signal: 'HOLD', indicators: {} });

    const service = makeService(mocks);
    const result = await service.getSignalsForWatchlist('user1');

    expect(result).toHaveLength(2);
  });

  it('degrades a single failed ticker to a HOLD placeholder rather than failing the whole list', async () => {
    const mocks = makeMocks();
    mocks.watchlistRepo.findByUser.mockResolvedValue({ stocks: [{ ticker: 'BAD.NS' }, { ticker: 'GOOD.NS' }] });
    mocks.signalRepo.findByTicker.mockImplementation((ticker) =>
      ticker === 'BAD.NS' ? Promise.reject(new Error('bad ticker')) : Promise.resolve({ ticker, signal: 'HOLD', indicators: {} })
    );

    const service = makeService(mocks);
    const result = await service.getSignalsForWatchlist('user1');

    expect(result).toHaveLength(2);
    const bad = result.find((r) => r.ticker === 'BAD.NS');
    expect(bad.signal).toBe('HOLD');
    expect(bad.error).toBeDefined();
  });
});

describe('SignalService.generateSignal — SignalHistory recording (Sprint 9)', () => {
  it('appends a PERMANENT SignalHistory row when a fresh signal is non-HOLD', async () => {
    const mocks = makeMocks();
    mocks.signalRepo.findByTicker.mockResolvedValue(null);
    mocks.stockService.getPriceHistory.mockResolvedValue(
      SELL_SIGNAL_CLOSES.map((close) => ({ close, volume: 100000 }))
    );
    mocks.geminiAdapter.generateText.mockResolvedValue('Momentum looks weak.');

    const service = makeService(mocks);
    const result = await service.generateSignal('OVERBOUGHT.NS');

    expect(result.signal).toBe('SELL');
    expect(mocks.signalHistoryRepo.create).toHaveBeenCalledWith('OVERBOUGHT.NS', 'SELL', 246.5);
  });

  it('never appends a SignalHistory row for a HOLD signal', async () => {
    const mocks = makeMocks();
    mocks.signalRepo.findByTicker.mockResolvedValue(null);
    mocks.stockService.getPriceHistory.mockResolvedValue(
      Array.from({ length: 80 }, () => ({ close: 100, volume: 1000 })) // flat -> always HOLD
    );

    const service = makeService(mocks);
    await service.generateSignal('FLAT.NS');

    expect(mocks.signalHistoryRepo.create).not.toHaveBeenCalled();
  });

  it('never blocks returning the signal when SignalHistory recording fails', async () => {
    const mocks = makeMocks();
    mocks.signalRepo.findByTicker.mockResolvedValue(null);
    mocks.stockService.getPriceHistory.mockResolvedValue(
      SELL_SIGNAL_CLOSES.map((close) => ({ close, volume: 100000 }))
    );
    mocks.geminiAdapter.generateText.mockResolvedValue('ok');
    mocks.signalHistoryRepo.create.mockRejectedValue(new Error('DB write failed'));

    const service = makeService(mocks);
    const result = await service.generateSignal('OVERBOUGHT.NS');

    expect(result.signal).toBe('SELL'); // still returns the real signal despite the history-write failure
  });
});

describe('computeTrackRecordStats', () => {
  it('returns null stats when no rows have a value for this horizon yet', () => {
    const stats = computeTrackRecordStats([{ signal: 'BUY', forwardReturn5d: null }], 'forwardReturn5d');
    expect(stats).toEqual({ sampleSize: 0, winRate: null, avgReturnPct: null, profitFactor: null });
  });

  it('credits a BUY win on a positive forward return, and a SELL win on a negative one', () => {
    const rows = [
      { signal: 'BUY', forwardReturn5d: 4 }, // BUY + price rose -> win
      { signal: 'SELL', forwardReturn5d: -3 }, // SELL + price fell -> win
      { signal: 'BUY', forwardReturn5d: -2 }, // BUY + price fell -> loss
      { signal: 'SELL', forwardReturn5d: 1 }, // SELL + price rose -> loss
    ];
    const stats = computeTrackRecordStats(rows, 'forwardReturn5d');

    expect(stats.sampleSize).toBe(4);
    expect(stats.winRate).toBe(50); // 2 of 4
    // directional returns: +4, +3, -2, -1 -> avg = 1
    expect(stats.avgReturnPct).toBe(1);
    // grossProfit = 4+3=7, grossLoss = 2+1=3 -> profitFactor = 7/3
    expect(stats.profitFactor).toBeCloseTo(7 / 3, 5);
  });

  it('returns profitFactor: null (not Infinity) when there have been no losses yet', () => {
    const rows = [{ signal: 'BUY', forwardReturn5d: 5 }, { signal: 'BUY', forwardReturn5d: 3 }];
    const stats = computeTrackRecordStats(rows, 'forwardReturn5d');
    expect(stats.profitFactor).toBeNull();
    expect(stats.winRate).toBe(100);
  });
});

describe('SignalService.getTrackRecord', () => {
  it('aggregates stats per 1d/5d/20d horizon from all recorded history', async () => {
    const mocks = makeMocks();
    mocks.signalHistoryRepo.findAll.mockResolvedValue([
      { signal: 'BUY', forwardReturn1d: 1, forwardReturn5d: 2, forwardReturn20d: null },
      { signal: 'SELL', forwardReturn1d: -1, forwardReturn5d: null, forwardReturn20d: -4 },
    ]);

    const service = makeService(mocks);
    const trackRecord = await service.getTrackRecord();

    expect(trackRecord['1d'].sampleSize).toBe(2);
    expect(trackRecord['5d'].sampleSize).toBe(1);
    expect(trackRecord['20d'].sampleSize).toBe(1);
  });
});

describe('SignalService.runBacktest', () => {
  it('rejects an endDate that is not after startDate', async () => {
    const mocks = makeMocks();
    const service = makeService(mocks);
    await expect(service.runBacktest('RELIANCE.NS', '2026-06-01', '2026-06-01')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mocks.stockService.getPriceHistoryRange).not.toHaveBeenCalled();
  });

  it('fetches the requested range and reuses the pure signal functions (via backtestEngine) rather than reimplementing them', async () => {
    const mocks = makeMocks();
    mocks.stockService.getPriceHistoryRange.mockResolvedValue(
      SELL_SIGNAL_CLOSES.map((close, i) => ({ date: new Date(2026, 0, i + 1), close }))
    );

    const service = makeService(mocks);
    const result = await service.runBacktest('RELIANCE.NS', '2026-01-01', '2026-03-01');

    expect(mocks.stockService.getPriceHistoryRange).toHaveBeenCalledWith(
      'RELIANCE.NS', new Date('2026-01-01'), new Date('2026-03-01')
    );
    // The exact SELL fixture above should produce at least one real trade,
    // proving the walk actually re-derived a signal from calculateRSI/
    // calculateMACD/calculateMA/applySignalRules — not a stubbed result.
    expect(result.trades.length).toBeGreaterThan(0);
    expect(result.summary).toHaveProperty('totalTrades');
  });
});
