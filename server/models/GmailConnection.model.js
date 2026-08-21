const mongoose = require('mongoose');

// One connection per user. Tokens are AES-256-GCM encrypted before they ever
// reach this model (server/utils/encryption.js) — this schema only ever sees
// ciphertext, per CLAUDE.md's non-negotiable rule #3.
const GmailConnectionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    encryptedAccessToken: { type: String, required: true },
    encryptedRefreshToken: { type: String, default: null }, // Google only issues this on first consent
    accessTokenExpiresAt: { type: Date, required: true },
    grantedScope: { type: String, default: null },
    connectedAt: { type: Date, default: Date.now },
    lastSyncedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('GmailConnection', GmailConnectionSchema);
