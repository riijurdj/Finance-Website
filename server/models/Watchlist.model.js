const mongoose = require('mongoose');

const WatchedStockSchema = new mongoose.Schema(
  {
    ticker: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    exchange: { type: String, enum: ['NSE', 'BSE'], default: null },
    alertAbove: { type: Number, default: null },
    alertBelow: { type: Number, default: null },
    alertSentAt: { type: Date, default: null },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const WatchlistSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    stocks: [WatchedStockSchema],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Watchlist', WatchlistSchema);
