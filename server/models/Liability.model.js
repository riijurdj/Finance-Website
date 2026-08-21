const mongoose = require('mongoose');

const LiabilitySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    type: { type: String, enum: ['credit_card', 'personal_loan', 'emi', 'other'], required: true },
    balance: { type: Number, required: true, min: 0 },
    minimumPayment: { type: Number, min: 0, default: null },
    lastUpdated: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

LiabilitySchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Liability', LiabilitySchema);
