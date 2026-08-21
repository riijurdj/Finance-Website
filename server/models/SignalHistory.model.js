const mongoose = require('mongoose');

// Sprint 9 — a PERMANENT record, distinct from Signal.model.js's 15-min TTL
// cache (which stays exactly as-is, serving the live signal). One row is
// appended here every time signal.service.js's generateSignal computes a
// fresh BUY/SELL signal (never HOLD — see signal.service.js). The
// forwardReturnNd fields start null and are filled in lazily by
// jobs/signalForwardReturn.job.js once that many days have actually passed —
// this is what makes GET /signals/track-record a real, checkable number
// instead of a decorative badge.
const SignalHistorySchema = new mongoose.Schema(
  {
    ticker: { type: String, required: true, trim: true, uppercase: true },
    signal: { type: String, enum: ['BUY', 'SELL'], required: true },
    priceAtGeneration: { type: Number, required: true, min: 0 },
    generatedAt: { type: Date, default: Date.now, required: true },
    forwardReturn1d: { type: Number, default: null },
    forwardReturn5d: { type: Number, default: null },
    forwardReturn20d: { type: Number, default: null },
  },
  { timestamps: true }
);

SignalHistorySchema.index({ ticker: 1, generatedAt: -1 });
// Supports the daily job's "rows past horizon X, not yet filled in" scan.
SignalHistorySchema.index({ generatedAt: 1, forwardReturn1d: 1 });
SignalHistorySchema.index({ generatedAt: 1, forwardReturn5d: 1 });
SignalHistorySchema.index({ generatedAt: 1, forwardReturn20d: 1 });

module.exports = mongoose.model('SignalHistory', SignalHistorySchema);
