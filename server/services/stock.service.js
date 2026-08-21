const defaultYahooAdapter = require('../adapters/yahooFinance.adapter');
const defaultAlphaVantageAdapter = require('../adapters/alphaVantage.adapter');
const defaultAmfiAdapter = require('../adapters/amfi.adapter');
const defaultCacheRepo = require('../repositories/stockCache.repository');
const defaultAmfiCacheRepo = require('../repositories/amfiNavCache.repository');
const logger = require('../utils/logger');
const { MARKET_INDICES, MARKET_MOVER_SAMPLE_TICKERS } = require('../config/constants');

class StockService {
  constructor(
    yahooAdapter = defaultYahooAdapter,
    alphaVantageAdapter = defaultAlphaVantageAdapter,
    cacheRepo = defaultCacheRepo,
    amfiAdapter = defaultAmfiAdapter,
    amfiCacheRepo = defaultAmfiCacheRepo
  ) {
    this.yahoo = yahooAdapter;
    this.alphaVantage = alphaVantageAdapter;
    this.cache = cacheRepo;
    this.amfi = amfiAdapter;
    this.amfiCache = amfiCacheRepo;
  }

  async getCurrentPrice(ticker) {
    const cacheKey = `${ticker}:price`;
    const cached = await this.cache.get(cacheKey);
    if (cached) return cached;

    let result;
    try {
      result = await this.yahoo.getCurrentPrice(ticker);
    } catch (err) {
      logger.warn('Yahoo Finance price lookup failed, falling back to Alpha Vantage', {
        ticker,
        error: err.message,
      });
      result = await this.alphaVantage.getCurrentPrice(ticker);
    }

    await this.cache.set(cacheKey, result);
    return result;
  }

  // Sprint 8 — mutual fund holdings previously silently reused the equity
  // Yahoo-Finance ticker lookup, which doesn't understand AMFI scheme codes
  // and would fail/return nonsense. `schemeCode` is stored in Holding.ticker
  // for mutual_fund-assetClass holdings (same field, different meaning —
  // TICKER_REGEX already permits a plain numeric string, no schema change
  // needed). Cache-then-fetch, same shape as getCurrentPrice's pattern.
  async getMutualFundNAV(schemeCode) {
    let navByScheme = await this.amfiCache.findLatest();
    if (!navByScheme) {
      navByScheme = await this.amfi.fetchAllNAVs();
      await this.amfiCache.replace(navByScheme);
    }

    const entry = navByScheme[schemeCode];
    if (!entry) throw new Error(`No AMFI NAV found for scheme code ${schemeCode}`);

    return { price: entry.nav, change: null, changePercent: null, currency: 'INR', schemeName: entry.schemeName, asOf: entry.date };
  }

  async getPriceHistory(ticker, period) {
    return this.yahoo.getPriceHistory(ticker, period);
  }

  // Sprint 9 — backtest needs an arbitrary date range, not one of
  // getPriceHistory's fixed presets. One-off historical fetch, not cached
  // (unlike getCurrentPrice) — a backtest request is inherently a one-time
  // ask, not a value that needs to stay fresh for repeated reads.
  async getPriceHistoryRange(ticker, startDate, endDate) {
    return this.yahoo.getPriceHistoryRange(ticker, startDate, endDate);
  }

  async getFundamentals(ticker) {
    return this.yahoo.getFundamentals(ticker);
  }

  async searchStocks(query) {
    return this.yahoo.searchStocks(query);
  }

  async getMarketOverview() {
    const [niftyResult, sensexResult, ...moverResults] = await Promise.allSettled([
      this.yahoo.getIndexQuote(MARKET_INDICES.NIFTY50),
      this.yahoo.getIndexQuote(MARKET_INDICES.SENSEX),
      ...MARKET_MOVER_SAMPLE_TICKERS.map((ticker) =>
        this.getCurrentPrice(ticker).then((quote) => ({ ticker, ...quote }))
      ),
    ]);

    const movers = moverResults
      .filter((r) => r.status === 'fulfilled')
      .map((r) => r.value)
      .sort((a, b) => b.changePercent - a.changePercent);

    return {
      nifty50: niftyResult.status === 'fulfilled' ? niftyResult.value : null,
      sensex: sensexResult.status === 'fulfilled' ? sensexResult.value : null,
      topGainers: movers.slice(0, 3),
      topLosers: movers.slice(-3).reverse(),
    };
  }
}

const stockService = new StockService();
module.exports = stockService;
module.exports.StockService = StockService;
