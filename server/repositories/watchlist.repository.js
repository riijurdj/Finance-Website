const Watchlist = require('../models/Watchlist.model');
const { ValidationError, NotFoundError } = require('../utils/errors');

// Not a BaseRepository subclass: a watchlist is one doc per user with an
// embedded stocks array, not a collection of independently-keyed documents.
class WatchlistRepository {
  async findByUser(userId) {
    return Watchlist.findOne({ userId }).lean();
  }

  async addStock(userId, stock) {
    const existing = await Watchlist.findOne({ userId, 'stocks.ticker': stock.ticker });
    if (existing) throw new ValidationError(`${stock.ticker} is already in your watchlist`, 'ticker');

    return Watchlist.findOneAndUpdate(
      { userId },
      { $push: { stocks: stock } },
      { new: true, upsert: true, runValidators: true }
    ).lean();
  }

  async removeStock(userId, ticker) {
    const updated = await Watchlist.findOneAndUpdate(
      { userId },
      { $pull: { stocks: { ticker } } },
      { new: true }
    ).lean();
    if (!updated) throw new NotFoundError('Watchlist');
    return updated;
  }

  // Only touches the threshold(s) actually present in `updates` — a request
  // that sends just alertAbove must not silently wipe an existing alertBelow.
  // Sending an explicit `null` still clears a threshold on purpose. Also
  // resets alertSentAt so a genuinely NEW threshold re-arms the email alert
  // — without this, editing a threshold after the old one already fired
  // would silently stay "already sent" and never notify again.
  async setAlert(userId, ticker, updates) {
    const setFields = { 'stocks.$.alertSentAt': null };
    if ('alertAbove' in updates) setFields['stocks.$.alertAbove'] = updates.alertAbove ?? null;
    if ('alertBelow' in updates) setFields['stocks.$.alertBelow'] = updates.alertBelow ?? null;

    const updated = await Watchlist.findOneAndUpdate(
      { userId, 'stocks.ticker': ticker },
      { $set: setFields },
      { new: true, runValidators: true }
    ).lean();
    if (!updated) throw new NotFoundError('Watchlist stock');
    return updated;
  }

  // Unscoped by design — the only caller is the internal stockAlert cron job,
  // never a route, same posture as gmailConnectionRepo.findAllConnected().
  // Only returns docs with at least one stock that has an unfired threshold
  // set, so the job doesn't have to fetch every user's entire watchlist.
  async findAllWithPendingAlerts() {
    return Watchlist.find({
      stocks: {
        $elemMatch: {
          alertSentAt: null,
          $or: [{ alertAbove: { $ne: null } }, { alertBelow: { $ne: null } }],
        },
      },
    }).lean();
  }

  async markAlertSent(userId, ticker) {
    return Watchlist.updateOne(
      { userId, 'stocks.ticker': ticker },
      { $set: { 'stocks.$.alertSentAt': new Date() } }
    );
  }

  async deleteForUser(userId) {
    return Watchlist.deleteOne({ userId });
  }
}

module.exports = new WatchlistRepository();
module.exports.WatchlistRepository = WatchlistRepository;
