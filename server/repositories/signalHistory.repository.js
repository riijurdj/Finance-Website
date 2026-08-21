const SignalHistory = require('../models/SignalHistory.model');

const HORIZON_FIELDS = ['forwardReturn1d', 'forwardReturn5d', 'forwardReturn20d'];

// Ticker-keyed shared history, not user-scoped — same reasoning as
// Signal/SignalRepository: technical signals are public market data.
class SignalHistoryRepository {
  async create(ticker, signal, priceAtGeneration) {
    return SignalHistory.create({ ticker, signal, priceAtGeneration, generatedAt: new Date() });
  }

  // Rows generated on/before `cutoffDate` (i.e. that horizon has actually
  // elapsed) whose forward-return field for that horizon hasn't been filled
  // in yet — re-runnable safely (a day the job doesn't run just gets caught
  // up on the next run, nothing is ever double-counted since the field is
  // only ever set once).
  async findPendingForHorizon(cutoffDate, field) {
    if (!HORIZON_FIELDS.includes(field)) throw new Error(`Unknown horizon field: ${field}`);
    return SignalHistory.find({ generatedAt: { $lte: cutoffDate }, [field]: null }).lean();
  }

  async setForwardReturn(id, field, value) {
    if (!HORIZON_FIELDS.includes(field)) throw new Error(`Unknown horizon field: ${field}`);
    return SignalHistory.findByIdAndUpdate(id, { $set: { [field]: value } });
  }

  async findAll() {
    return SignalHistory.find().lean();
  }
}

module.exports = new SignalHistoryRepository();
module.exports.SignalHistoryRepository = SignalHistoryRepository;
module.exports.HORIZON_FIELDS = HORIZON_FIELDS;
