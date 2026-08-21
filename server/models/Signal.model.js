const mongoose = require('mongoose');

const SignalSchema = new mongoose.Schema({
  ticker: { type: String, required: true, trim: true, uppercase: true, unique: true },
  signal: { type: String, enum: ['BUY', 'SELL', 'HOLD'], required: true },
  indicators: {
    rsi: Number,
    macd: Number,
    macdSignal: Number,
    ma20: Number,
    ma50: Number,
    volumeSpike: Boolean,
  },
  aiCommentary: { type: String, default: null },
  generatedAt: { type: Date, default: Date.now },
});

// TTL index — document auto-deleted 15 min after generatedAt, not user-specific (shared cache)
SignalSchema.index({ generatedAt: 1 }, { expireAfterSeconds: 15 * 60 });

module.exports = mongoose.model('Signal', SignalSchema);
