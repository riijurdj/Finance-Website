const mongoose = require('mongoose');

// Sprint 1 (Transaction Foundations) — user-facing categorization rules.
// Structured as thenCategory/thenTag (not a single free-text "thenText") so
// expense.service.js can apply a rule deterministically; the "When … then …"
// display line is composed client-side from these fields instead of storing
// a second, driftable copy of the same information.
//
// thenCategory is a plain string, NOT a Mongoose enum (Sprint 4) — category
// is user-extensible via Category.model.js, so a fixed schema-level enum
// can't express the valid set. The actual allow-list check (built-in
// EXPENSE_CATEGORIES + that user's custom categories) lives entirely in
// rule.validator.js's async isValidCategory, which runs before this model
// is ever touched.
const RuleSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    whenText: { type: String, required: true, trim: true, maxlength: 100 },
    thenCategory: { type: String, required: true, trim: true, maxlength: 50 },
    thenTag: { type: String, default: null, trim: true, maxlength: 30 },
    enabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

RuleSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Rule', RuleSchema);
