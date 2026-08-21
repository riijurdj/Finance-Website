const mongoose = require('mongoose');
const { ROLES, RISK_APPETITES, PERIODS, AI_PROVIDERS } = require('../config/constants');

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true, // unique: true already creates an index — no separate index: true needed
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, default: null }, // null if Google OAuth only
    googleId: { type: String, default: null, index: true },
    avatar: { type: String, default: null },
    role: { type: String, enum: Object.values(ROLES), default: ROLES.USER },
    currency: { type: String, default: 'INR' },
    riskAppetite: { type: String, enum: RISK_APPETITES, default: 'moderate' },
    // Sprint 1 (Transaction Foundations) — shared between Dashboard and
    // Expenses; see settings.service.js's updateProfile.
    selectedPeriod: { type: String, enum: PERIODS, default: 'all-time' },
    // Sprint 5 (multi-provider AI) — which provider ai.service.js tries
    // first; the other is used as an automatic fallback if this one fails.
    aiProvider: { type: String, enum: Object.values(AI_PROVIDERS), default: AI_PROVIDERS.GEMINI },
    // UI Overhaul Phase 1 — when true, action.service.js's propose() immediately
    // confirms itself instead of waiting for the user to click Confirm in
    // ActionConfirmCard. Default false: confirmation required unless opted out.
    aiAutoConfirm: { type: Boolean, default: false },
    aiPreferences: {
      sharePortfolioSummary: { type: Boolean, default: true },
      shareExpenseSummary: { type: Boolean, default: true },
    },
    refreshTokenHash: { type: String, default: null },
    failedLoginAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', UserSchema);
