const mongoose = require('mongoose');

const TransactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['expense', 'income'], required: true },
    amount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, default: 'INR' },
    category: { type: String, default: null, trim: true },
    description: { type: String, default: null, trim: true, maxlength: 200 },
    date: { type: Date, required: true },
    isRecurring: { type: Boolean, default: false },
    recurringFrequency: {
      type: String,
      enum: ['monthly', 'weekly', 'yearly', null],
      default: null,
    },
    aiCategorized: { type: Boolean, default: false },
    source: {
      type: String,
      enum: ['manual', 'gmail_auto', 'pdf_import', 'agent', 'broker_sync', 'csv_import'],
      default: 'manual',
    },
    // Sprint 1 (Transaction Foundations) — simple free-form labels, no
    // category/other metadata attached to a tag itself (see Tag.model.js).
    tags: { type: [String], default: [] },
    // Deterministic dedup guard computed by expense.service.js's
    // buildFingerprint() at creation time only (never recomputed on edit).
    // Sparse rather than required: transactions created before this sprint
    // have no fingerprint, and the sparse index simply ignores those rather
    // than requiring a backfill migration — the constraint's job is
    // preventing NEW duplicates going forward, not retroactively auditing
    // history.
    fingerprint: { type: String, default: null },
  },
  { timestamps: true }
);

// Compound indexes designed for the exact queries the expense tracker runs (Day 5+)
TransactionSchema.index({ userId: 1, date: -1 });
TransactionSchema.index({ userId: 1, category: 1, date: -1 });
TransactionSchema.index({ userId: 1, type: 1, date: -1 });
TransactionSchema.index({ userId: 1, date: -1, amount: 1 });
TransactionSchema.index({ userId: 1, fingerprint: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Transaction', TransactionSchema);
