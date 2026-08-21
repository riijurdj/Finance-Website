const mongoose = require('mongoose');

// Sprint 3 (Recurring & Subscriptions) — shared by both the Recurring and
// Subscriptions pages via `isSubscription`, rather than two near-identical
// models/collections. The two pages differ only in which subset they list
// and which detection hint list produced the original suggestion; the
// confirmed-item shape itself (name/category/amount/cadence/nextDate/
// account/active) is identical either way.
const RecurringItemSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    category: { type: String, default: null, trim: true },
    amount: { type: Number, required: true, min: 0.01 },
    cadence: { type: String, required: true, enum: ['weekly', 'biweekly', 'monthly', 'quarterly', 'annual'] },
    nextDate: { type: Date, default: null },
    account: { type: String, default: null, trim: true },
    isSubscription: { type: Boolean, required: true },
    active: { type: Boolean, default: true },
    // 'detected' items came from Keep-ing a suggestion; 'manual' were typed
    // in directly — surfaced only for context, no behavioral difference.
    source: { type: String, enum: ['detected', 'manual'], default: 'manual' },
    // Set when source is 'detected' — lets the suggestion engine exclude
    // this merchant from future suggestion runs so a kept item doesn't also
    // keep reappearing as its own "new" suggestion.
    normalizedMerchant: { type: String, default: null },
  },
  { timestamps: true }
);

RecurringItemSchema.index({ userId: 1, isSubscription: 1, active: 1 });

module.exports = mongoose.model('RecurringItem', RecurringItemSchema);
