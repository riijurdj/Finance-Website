const Signal = require('../models/Signal.model');

// Ticker-keyed shared cache, not user-scoped — technical indicators are public
// market data, identical for every user watching the same stock.
class SignalRepository {
  async findByTicker(ticker) {
    return Signal.findOne({ ticker }).lean();
  }

  async upsert(ticker, data) {
    return Signal.findOneAndUpdate(
      { ticker },
      { $set: { ...data, ticker, generatedAt: new Date() } },
      { new: true, upsert: true, runValidators: true }
    ).lean();
  }
}

module.exports = new SignalRepository();
module.exports.SignalRepository = SignalRepository;
