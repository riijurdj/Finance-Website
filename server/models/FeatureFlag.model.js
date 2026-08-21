const mongoose = require('mongoose');

// DB-stored, admin-toggleable flags — CLAUDE.md's own "Feature Flags"
// section describes this pattern but it was never actually built until now.
// Not user-scoped — a flag is a global on/off switch, same posture as
// Signal/StockCache/AmfiNavCache's shared-not-per-user data.
const FeatureFlagSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    enabled: { type: Boolean, required: true, default: false },
    description: { type: String, default: null, trim: true, maxlength: 200 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('FeatureFlag', FeatureFlagSchema);
