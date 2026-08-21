// Strips fields that must never leave the server — used by every place that
// returns a user document to the client (auth responses, settings, exports).
// `hasPassword` is a safe derived boolean (never the hash itself) so the
// frontend can tell a Google-only account apart from a password account —
// e.g. to hide the "change password" form when there's no password to change.
function toSafeUser(user) {
  const { passwordHash, refreshTokenHash, failedLoginAttempts, lockedUntil, googleId, ...safe } = user;
  return { ...safe, hasPassword: Boolean(passwordHash) };
}

module.exports = { toSafeUser };
