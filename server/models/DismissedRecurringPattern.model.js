const mongoose = require('mongoose');

// Sprint 3 — persists an "Ignore" click on a suggestion so it stays hidden
// across devices/sessions. patternKey = `${normalizedMerchant}|${cadence}`,
// not just the merchant name, so ignoring a merchant at one cadence (e.g. a
// one-off quarterly charge) doesn't also suppress a genuinely different
// monthly pattern from the same merchant later.
const DismissedRecurringPatternSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    patternKey: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

DismissedRecurringPatternSchema.index({ userId: 1, patternKey: 1 }, { unique: true });

module.exports = mongoose.model('DismissedRecurringPattern', DismissedRecurringPatternSchema);
