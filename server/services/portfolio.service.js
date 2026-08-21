const defaultHoldingRepo = require('../repositories/holding.repository');
const defaultEventBus = require('../events/eventBus');
const defaultStockService = require('./stock.service');
const logger = require('../utils/logger');
const { NotFoundError, ValidationError } = require('../utils/errors');
const { MARKET_INDICES } = require('../config/constants');
const { analyzeConcentration } = require('../analytics/concentrationAnalyzer');
const { analyzePortfolioReturns, resolveBenchmarkPeriod, computeBenchmarkReturn } = require('../analytics/portfolioAnalyzer');
const { computePortfolioHealthScore } = require('./portfolioHealthScore.service');
const { detectBrokerFormat, parseHoldingsCsv } = require('../adapters/brokerCsv.adapter');

class PortfolioService {
  constructor(holdingRepo = defaultHoldingRepo, eventBus = defaultEventBus, stockService = defaultStockService) {
    this.holdingRepo = holdingRepo;
    this.eventBus = eventBus;
    this.stockService = stockService;
  }

  // Sprint 8: mutual_fund holdings price via AMFI NAV, not the equity Yahoo
  // Finance lookup (Holding.ticker stores the AMFI scheme code for these —
  // see stock.service.js's getMutualFundNAV).
  #getPriceLookup(holding) {
    return holding.assetClass === 'mutual_fund'
      ? this.stockService.getMutualFundNAV(holding.ticker)
      : this.stockService.getCurrentPrice(holding.ticker);
  }

  // Fetches live prices in parallel and merges them onto each holding. A single
  // ticker's price lookup failing (bad symbol, API down) falls back to that
  // holding's avgBuyPrice rather than failing the whole list/summary — per
  // NFR-REL-01, graceful degradation beats a hard error here.
  async #withCurrentPrices(holdings) {
    const priceResults = await Promise.allSettled(holdings.map((h) => this.#getPriceLookup(h)));

    return holdings.map((holding, i) => {
      const result = priceResults[i];
      if (result.status === 'rejected') {
        logger.warn('Price lookup failed, using avgBuyPrice as fallback', {
          ticker: holding.ticker,
          error: result.reason?.message,
        });
      }
      const currentPrice = result.status === 'fulfilled' ? result.value.price : holding.avgBuyPrice;
      const currentValue = holding.quantity * currentPrice;
      const investedAmount = holding.quantity * holding.avgBuyPrice;
      const pnl = currentValue - investedAmount;
      const pnlPct = investedAmount > 0 ? (pnl / investedAmount) * 100 : 0;

      return { ...holding, currentPrice, currentValue, pnl, pnlPct };
    });
  }

  async getHoldings(userId) {
    const holdings = await this.holdingRepo.findAllForUser(userId);
    return this.#withCurrentPrices(holdings);
  }

  async addHolding(userId, { ticker, exchange, name, sector, quantity, avgBuyPrice, currency, assetClass, date }) {
    const holding = await this.holdingRepo.create(userId, {
      ticker,
      exchange,
      name,
      sector: sector || null,
      quantity,
      avgBuyPrice,
      currency: currency || 'INR',
      assetClass: assetClass || 'equity',
      transactions: [{ type: 'buy', qty: quantity, price: avgBuyPrice, date: date || new Date() }],
    });
    this.eventBus.emit('holding.created', { userId, holdingId: holding._id });
    return holding;
  }

  async updateHolding(userId, id, { ticker, exchange, name, sector, quantity, avgBuyPrice, currency, assetClass }) {
    const updates = {};
    if (ticker !== undefined) updates.ticker = ticker;
    if (exchange !== undefined) updates.exchange = exchange;
    if (name !== undefined) updates.name = name;
    if (sector !== undefined) updates.sector = sector;
    if (quantity !== undefined) updates.quantity = quantity;
    if (avgBuyPrice !== undefined) updates.avgBuyPrice = avgBuyPrice;
    if (currency !== undefined) updates.currency = currency;
    if (assetClass !== undefined) updates.assetClass = assetClass;

    const holding = await this.holdingRepo.updateById(userId, id, updates);
    if (!holding) throw new NotFoundError('Holding');
    return holding;
  }

  async deleteHolding(userId, id) {
    const deleted = await this.holdingRepo.deleteById(userId, id);
    if (!deleted) throw new NotFoundError('Holding');
  }

  async getSummary(userId) {
    const holdings = await this.holdingRepo.findAllForUser(userId);
    const priced = await this.#withCurrentPrices(holdings);

    let invested = 0;
    let currentValue = 0;
    for (const holding of priced) {
      invested += holding.quantity * holding.avgBuyPrice;
      currentValue += holding.currentValue;
    }

    const pnl = currentValue - invested;
    const pnlPct = invested > 0 ? (pnl / invested) * 100 : 0;

    return { invested, currentValue, pnl, pnlPct, holdingsCount: holdings.length };
  }

  // NIFTY50's return over the window nearest the portfolio's actual holding
  // period (see resolveBenchmarkPeriod) — never lets a transient index-quote
  // failure fail the caller; degrades to nulls instead (NFR-REL-01, same
  // graceful-degradation posture as #withCurrentPrices above).
  async #computeBenchmark(holdings, portfolioReturnPct) {
    const period = resolveBenchmarkPeriod(holdings);
    try {
      const history = await this.stockService.getPriceHistory(MARKET_INDICES.NIFTY50, period);
      const benchmarkReturnPct = computeBenchmarkReturn(history);
      return {
        period,
        benchmarkReturnPct,
        alpha: benchmarkReturnPct === null ? null : portfolioReturnPct - benchmarkReturnPct,
      };
    } catch (err) {
      logger.warn('Benchmark index history lookup failed', { error: err.message });
      return { period, benchmarkReturnPct: null, alpha: null };
    }
  }

  // Sprint 8 — deterministic 0-100 score combining diversification
  // (Sprint 5's concentrationAnalyzer), performance (alpha vs. NIFTY50), and
  // risk (P&L dispersion) sub-scores. Same "Gemini explains, never computes"
  // rule as the Financial Health Score — see portfolioHealthScore.service.js.
  async getPortfolioHealth(userId) {
    const holdings = await this.holdingRepo.findAllForUser(userId);
    if (holdings.length === 0) {
      return {
        overall: null,
        subScores: { diversification: null, performance: null, risk: null },
        message: 'Add a holding to see your Portfolio Health Score.',
      };
    }

    const priced = await this.#withCurrentPrices(holdings);
    const concentration = analyzeConcentration(priced);
    const returns = analyzePortfolioReturns(priced);
    const benchmark = await this.#computeBenchmark(priced, returns.totalReturnPct);

    return computePortfolioHealthScore({
      topSectorConcentrationPct: concentration.topSector ? concentration.topSector.pct : null,
      alpha: benchmark.alpha,
      dispersion: returns.dispersion,
    });
  }

  async getBenchmarkComparison(userId) {
    const holdings = await this.holdingRepo.findAllForUser(userId);
    if (holdings.length === 0) {
      return {
        portfolioReturnPct: null, benchmarkReturnPct: null, alpha: null, period: null,
        message: 'Add a holding to see how your portfolio compares to NIFTY50.',
      };
    }

    const priced = await this.#withCurrentPrices(holdings);
    const returns = analyzePortfolioReturns(priced);
    const benchmark = await this.#computeBenchmark(priced, returns.totalReturnPct);

    return { portfolioReturnPct: returns.totalReturnPct, ...benchmark };
  }

  // Broker CSV import — Sprint 8, CSV only (no live broker API/OAuth), per
  // 17_product_strategy.md §9's explicit scope decision. Dedups by ticker:
  // an existing holding is SKIPPED, never silently merged/overwritten — a
  // blind quantity/avg-price merge could produce numbers the user never
  // actually had, which is a worse outcome than just asking them to edit
  // the existing holding manually. Every new row is created via the same
  // addHolding() every other holding creation path uses — no duplicated
  // mutation logic.
  async importFromCsv(userId, csvText) {
    const format = detectBrokerFormat(csvText);
    if (!format) {
      throw new ValidationError(
        'Unrecognized CSV format — only Zerodha Console holdings exports are supported today.',
        'file'
      );
    }

    const rows = parseHoldingsCsv(csvText, format);
    const existing = await this.holdingRepo.findAllForUser(userId);
    const seenTickers = new Set(existing.map((h) => h.ticker));

    const imported = [];
    const skipped = [];
    for (const row of rows) {
      if (seenTickers.has(row.ticker)) {
        skipped.push({ ticker: row.ticker, reason: 'already in your portfolio' });
        continue;
      }
      // eslint-disable-next-line no-await-in-loop -- sequential by design, see comment above
      const holding = await this.addHolding(userId, { ...row, exchange: 'NSE' });
      imported.push(holding);
      seenTickers.add(row.ticker); // guards against the same ticker appearing twice in one CSV
    }

    return { imported, skipped, totalRows: rows.length };
  }
}

const portfolioService = new PortfolioService();
module.exports = portfolioService;
module.exports.PortfolioService = PortfolioService;
