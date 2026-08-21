const mongoose = require('mongoose');

// Sprint 1 (Transaction Foundations) — a tag is a simple name, no category or
// other metadata. Case-insensitive uniqueness per user via the index's
// collation, so "Groceries" and "groceries" can't both exist.
const TagSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 30 },
  },
  { timestamps: true }
);

TagSchema.index({ userId: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

module.exports = mongoose.model('Tag', TagSchema);
