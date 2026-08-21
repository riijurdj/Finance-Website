const mongoose = require('mongoose');

const AccountSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    type: { type: String, enum: ['bank', 'cash', 'fd', 'other_asset'], required: true },
    balance: { type: Number, required: true, min: 0 },
    institution: { type: String, trim: true, maxlength: 100, default: null },
    lastUpdated: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

AccountSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Account', AccountSchema);
