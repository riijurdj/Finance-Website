const mongoose = require('mongoose');

// Sprint 4 (Dashboard & Automation Polish) — a user-defined category,
// additive to the fixed EXPENSE_CATEGORIES list in config/constants.js.
// Case-insensitive uniqueness per user via the index's collation, mirroring
// Tag.model.js — also checked at the service layer against the built-in
// list itself (a Mongoose enum can't express "not one of these external
// values", so that half of the uniqueness check lives in category.service.js).
const CategorySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 50 },
  },
  { timestamps: true }
);

CategorySchema.index({ userId: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

module.exports = mongoose.model('Category', CategorySchema);
