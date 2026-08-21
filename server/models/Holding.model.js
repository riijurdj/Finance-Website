const mongoose = require('mongoose');

const HoldingTransactionSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['buy', 'sell'], required: true },
    qty: { type: Number, required: true, min: 0 },
    price: { type: Number, required: true, min: 0 },
    date: { type: Date, required: true },
  },
  { _id: false }
);

const HoldingSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    ticker: { type: String, required: true, trim: true, uppercase: true },
    exchange: { type: String, enum: ['NSE', 'BSE'], required: true },
    name: { type: String, required: true, trim: true },
    sector: { type: String, default: null },
    quantity: { type: Number, required: true, min: 0 },
    avgBuyPrice: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    transactions: [HoldingTransactionSchema],
    assetClass: {
      type: String,
      enum: ['equity', 'mutual_fund', 'gold', 'fd', 'crypto'],
      default: 'equity',
    },
  },
  { timestamps: true }
);

HoldingSchema.index({ userId: 1, ticker: 1 });
HoldingSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Holding', HoldingSchema);
