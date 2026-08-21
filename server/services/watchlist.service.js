const defaultWatchlistRepo = require('../repositories/watchlist.repository');
const defaultStockService = require('./stock.service');
const defaultEventBus = require('../events/eventBus');
const logger = require('../utils/logger');

class WatchlistService {
  constructor(watchlistRepo = defaultWatchlistRepo, stockService = defaultStockService, eventBus = defaultEventBus) {
    this.watchlistRepo = watchlistRepo;
    this.stockService = stockService;
    this.eventBus = eventBus;
  }

  // A single bad ticker's price lookup failing shouldn't hide the rest of the
  // watchlist — same graceful-degradation approach as portfolio.service.js.
  async getWatchlist(userId) {
    const watchlist = await this.watchlistRepo.findByUser(userId);
    const stocks = watchlist?.stocks || [];
    if (stocks.length === 0) return [];

    const priceResults = await Promise.allSettled(stocks.map((s) => this.stockService.getCurrentPrice(s.ticker)));

    return stocks.map((stock, i) => {
      const result = priceResults[i];
      if (result.status === 'rejected') {
        logger.warn('Watchlist price lookup failed', { ticker: stock.ticker, error: result.reason?.message });
      }
      const currentPrice = result.status === 'fulfilled' ? result.value.price : null;
      const changePercent = result.status === 'fulfilled' ? result.value.changePercent : null;
      const alertTriggered =
        currentPrice != null &&
        ((stock.alertAbove != null && currentPrice >= stock.alertAbove) ||
          (stock.alertBelow != null && currentPrice <= stock.alertBelow));

      return { ...stock, currentPrice, changePercent, alertTriggered };
    });
  }

  async addStock(userId, { ticker, name, exchange }) {
    const watchlist = await this.watchlistRepo.addStock(userId, {
      ticker,
      name,
      exchange: exchange || null,
      alertAbove: null,
      alertBelow: null,
    });
    this.eventBus.emit('watchlist.stockAdded', { userId, ticker });
    return watchlist;
  }

  async removeStock(userId, ticker) {
    return this.watchlistRepo.removeStock(userId, ticker);
  }

  // Only forwards the threshold(s) actually present in the request body — a
  // request that sends just one of alertAbove/alertBelow must not clear the other.
  async setAlert(userId, ticker, { alertAbove, alertBelow } = {}) {
    const updates = {};
    if (alertAbove !== undefined) updates.alertAbove = alertAbove;
    if (alertBelow !== undefined) updates.alertBelow = alertBelow;
    return this.watchlistRepo.setAlert(userId, ticker, updates);
  }
}

const watchlistService = new WatchlistService();
module.exports = watchlistService;
module.exports.WatchlistService = WatchlistService;
