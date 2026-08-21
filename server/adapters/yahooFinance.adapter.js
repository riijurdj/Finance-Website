const YahooFinance = require('yahoo-finance2').default;

const yf = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

const PERIOD_TO_DAYS = { '1m': 30, '3m': 90, '1y': 365 };

async function getCurrentPrice(ticker) {
  const quote = await yf.quote(ticker);
  if (!quote) throw new Error(`No quote returned for ${ticker}`);
  return {
    price: quote.regularMarketPrice,
    change: quote.regularMarketChange,
    changePercent: quote.regularMarketChangePercent,
    currency: quote.currency,
  };
}

async function getPriceHistory(ticker, period = '1m') {
  const days = PERIOD_TO_DAYS[period] || PERIOD_TO_DAYS['1m'];
  const period2 = new Date();
  const period1 = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const chart = await yf.chart(ticker, { period1, period2, interval: '1d' });
  return (chart.quotes || []).map((q) => ({
    date: q.date,
    open: q.open,
    high: q.high,
    low: q.low,
    close: q.close,
    volume: q.volume,
  }));
}

/**
 * Sprint 9 — POST /signals/backtest needs an arbitrary historical range,
 * unlike getPriceHistory's fixed 1m/3m/1y presets. Thin wrapper around the
 * same yf.chart() call with explicit period1/period2 dates passed through.
 */
async function getPriceHistoryRange(ticker, startDate, endDate) {
  const chart = await yf.chart(ticker, { period1: startDate, period2: endDate, interval: '1d' });
  return (chart.quotes || []).map((q) => ({
    date: q.date,
    open: q.open,
    high: q.high,
    low: q.low,
    close: q.close,
    volume: q.volume,
  }));
}

async function getFundamentals(ticker) {
  const summary = await yf.quoteSummary(ticker, {
    modules: ['summaryDetail', 'defaultKeyStatistics'],
  });
  return {
    pe: summary.summaryDetail?.trailingPE ?? null,
    eps: summary.defaultKeyStatistics?.trailingEps ?? null,
    marketCap: summary.summaryDetail?.marketCap ?? null,
    high52w: summary.summaryDetail?.fiftyTwoWeekHigh ?? null,
    low52w: summary.summaryDetail?.fiftyTwoWeekLow ?? null,
    dividendYield: summary.summaryDetail?.dividendYield ?? null,
  };
}

async function searchStocks(query) {
  const result = await yf.search(query);
  return (result.quotes || [])
    .filter((q) => q.symbol && (q.symbol.endsWith('.NS') || q.symbol.endsWith('.BO')))
    .map((q) => ({
      ticker: q.symbol,
      name: q.longname || q.shortname || q.symbol,
      exchange: q.symbol.endsWith('.NS') ? 'NSE' : 'BSE',
    }));
}

async function getIndexQuote(symbol) {
  const quote = await yf.quote(symbol);
  return { value: quote.regularMarketPrice, change: quote.regularMarketChangePercent };
}

module.exports = {
  getCurrentPrice,
  getPriceHistory,
  getPriceHistoryRange,
  getFundamentals,
  searchStocks,
  getIndexQuote,
};
