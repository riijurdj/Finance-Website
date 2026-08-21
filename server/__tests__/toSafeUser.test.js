const { toSafeUser } = require('../utils/toSafeUser');

describe('toSafeUser', () => {
  it('strips passwordHash, refreshTokenHash, failedLoginAttempts, lockedUntil, and googleId', () => {
    const user = {
      _id: 'u1', name: 'Riiju', email: 'riiju@example.com',
      passwordHash: 'secret-hash', refreshTokenHash: 'secret-refresh',
      failedLoginAttempts: 3, lockedUntil: new Date(), googleId: 'google-123',
    };
    const safe = toSafeUser(user);

    expect(safe.passwordHash).toBeUndefined();
    expect(safe.refreshTokenHash).toBeUndefined();
    expect(safe.failedLoginAttempts).toBeUndefined();
    expect(safe.lockedUntil).toBeUndefined();
    expect(safe.googleId).toBeUndefined();
    expect(safe.name).toBe('Riiju');
  });

  it('derives hasPassword: true for a password account without ever exposing the hash', () => {
    const safe = toSafeUser({ _id: 'u1', passwordHash: 'secret-hash' });
    expect(safe.hasPassword).toBe(true);
    expect(safe.passwordHash).toBeUndefined();
  });

  it('derives hasPassword: false for a Google-only account', () => {
    const safe = toSafeUser({ _id: 'u1', passwordHash: null, googleId: 'google-123' });
    expect(safe.hasPassword).toBe(false);
  });
});
