const mongoose = require('mongoose');

// Sprint 6 — a user's personal tracked IPOs, sourced from the shared
// IpoCalendarCache (both manual-add search and auto-detect browse pull from
// the same Finnhub data — see finnhub.adapter.js). userId-scoped like every
// other user-data model in this codebase.
const IPOWatchSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    symbol: { type: String, trim: true, uppercase: true, default: null },
    name: { type: String, required: true, trim: true },
    expectedDate: { type: Date, default: null },
    priceRange: { type: String, default: null },
    status: { type: String, default: null },
    source: { type: String, enum: ['manual', 'auto'], required: true },
    // Reminder cron job's dedupe flag — mirrors Watchlist.alertSentAt.
    reminderSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

IPOWatchSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('IPOWatch', IPOWatchSchema);
