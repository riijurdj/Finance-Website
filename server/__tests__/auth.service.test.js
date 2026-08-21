const { AuthService } = require('../services/auth.service');

function makeMocks() {
  const userRepo = {
    findByEmail: jest.fn(),
    findByGoogleId: jest.fn(),
    findByPk: jest.fn(),
    createUser: jest.fn(),
    linkGoogleAccount: jest.fn(),
    updateRefreshTokenHash: jest.fn().mockResolvedValue(true),
    invalidateRefreshToken: jest.fn().mockResolvedValue(true),
    recordFailedLogin: jest.fn().mockResolvedValue(true),
    resetFailedLogins: jest.fn().mockResolvedValue(true),
  };
  const googleAdapter = { verifyIdToken: jest.fn() };
  const eventBus = { emit: jest.fn() };
  return { userRepo, googleAdapter, eventBus };
}

const baseUser = {
  _id: 'user123',
  name: 'Riiju',
  email: 'riiju@example.com',
  role: 'user',
  failedLoginAttempts: 0,
  lockedUntil: null,
};

describe('AuthService.register', () => {
  it('creates a user, hashes the password, and issues tokens', async () => {
    const { userRepo, googleAdapter, eventBus } = makeMocks();
    userRepo.findByEmail.mockResolvedValue(null);
    userRepo.createUser.mockResolvedValue({ ...baseUser, passwordHash: 'hashed' });

    const service = new AuthService(userRepo, googleAdapter, eventBus);
    const result = await service.register({
      name: 'Riiju', email: 'riiju@example.com', password: 'Str0ng!Pass', riskAppetite: 'moderate',
    });

    expect(userRepo.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Riiju', email: 'riiju@example.com', riskAppetite: 'moderate' })
    );
    expect(result.user.passwordHash).toBeUndefined(); // never leak the hash
    expect(result.accessToken).toBeDefined();
    expect(result.refreshToken).toBeDefined();
    expect(eventBus.emit).toHaveBeenCalledWith('user.registered', { userId: 'user123' });
  });

  it('rejects duplicate email before touching the DB write', async () => {
    const { userRepo, googleAdapter, eventBus } = makeMocks();
    userRepo.findByEmail.mockResolvedValue(baseUser);

    const service = new AuthService(userRepo, googleAdapter, eventBus);
    await expect(
      service.register({ name: 'X', email: 'riiju@example.com', password: 'Str0ng!Pass' })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', field: 'email' });

    expect(userRepo.createUser).not.toHaveBeenCalled();
  });
});

describe('AuthService.login', () => {
  it('does NOT reveal whether an email is registered on wrong credentials', async () => {
    const { userRepo, googleAdapter, eventBus } = makeMocks();
    userRepo.findByEmail.mockResolvedValue(null);
    const service = new AuthService(userRepo, googleAdapter, eventBus);

    await expect(service.login('nobody@example.com', 'whatever')).rejects.toMatchObject({
      code: 'AUTH_ERROR',
      message: 'Invalid email or password',
    });
  });

  it('rejects a locked account even with the correct password', async () => {
    const { userRepo, googleAdapter, eventBus } = makeMocks();
    userRepo.findByEmail.mockResolvedValue({
      ...baseUser, passwordHash: 'irrelevant', lockedUntil: new Date(Date.now() + 60_000),
    });
    const service = new AuthService(userRepo, googleAdapter, eventBus);

    await expect(service.login('riiju@example.com', 'whatever')).rejects.toMatchObject({
      code: 'AUTH_ERROR',
    });
  });

  it('increments failedLoginAttempts on wrong password', async () => {
    const bcrypt = require('bcryptjs');
    const { userRepo, googleAdapter, eventBus } = makeMocks();
    const hash = await bcrypt.hash('CorrectPass1!', 12);
    userRepo.findByEmail.mockResolvedValue({ ...baseUser, passwordHash: hash, failedLoginAttempts: 2 });
    const service = new AuthService(userRepo, googleAdapter, eventBus);

    await expect(service.login('riiju@example.com', 'WrongPass1!')).rejects.toMatchObject({
      code: 'AUTH_ERROR',
    });
    expect(userRepo.recordFailedLogin).toHaveBeenCalledWith('user123', 3, null);
  });

  it('logs in successfully with correct credentials and resets failed attempts', async () => {
    const bcrypt = require('bcryptjs');
    const { userRepo, googleAdapter, eventBus } = makeMocks();
    const hash = await bcrypt.hash('CorrectPass1!', 12);
    userRepo.findByEmail.mockResolvedValue({ ...baseUser, passwordHash: hash, failedLoginAttempts: 4 });
    const service = new AuthService(userRepo, googleAdapter, eventBus);

    const result = await service.login('riiju@example.com', 'CorrectPass1!');

    expect(userRepo.resetFailedLogins).toHaveBeenCalledWith('user123');
    expect(result.accessToken).toBeDefined();
    expect(eventBus.emit).toHaveBeenCalledWith('user.login', { userId: 'user123' });
  });

  it('rejects login for a Google-only account (no passwordHash)', async () => {
    const { userRepo, googleAdapter, eventBus } = makeMocks();
    userRepo.findByEmail.mockResolvedValue({ ...baseUser, passwordHash: null });
    const service = new AuthService(userRepo, googleAdapter, eventBus);

    await expect(service.login('riiju@example.com', 'anything')).rejects.toMatchObject({
      code: 'AUTH_ERROR',
    });
  });
});

describe('AuthService.googleAuth', () => {
  it('creates a new user on first Google sign-in', async () => {
    const { userRepo, googleAdapter, eventBus } = makeMocks();
    googleAdapter.verifyIdToken.mockResolvedValue({
      googleId: 'g123', email: 'new@example.com', name: 'New User', avatar: 'https://x/y.png',
    });
    userRepo.findByGoogleId.mockResolvedValue(null);
    userRepo.findByEmail.mockResolvedValue(null);
    userRepo.createUser.mockResolvedValue({ ...baseUser, _id: 'newid', googleId: 'g123' });

    const service = new AuthService(userRepo, googleAdapter, eventBus);
    const result = await service.googleAuth('fake-id-token');

    expect(userRepo.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'new@example.com', googleId: 'g123' })
    );
    expect(result.accessToken).toBeDefined();
  });

  it('links Google identity to an existing email/password account', async () => {
    const { userRepo, googleAdapter, eventBus } = makeMocks();
    googleAdapter.verifyIdToken.mockResolvedValue({
      googleId: 'g999', email: 'riiju@example.com', name: 'Riiju', avatar: null,
    });
    userRepo.findByGoogleId.mockResolvedValue(null);
    userRepo.findByEmail.mockResolvedValue(baseUser);
    userRepo.linkGoogleAccount.mockResolvedValue({ ...baseUser, googleId: 'g999' });

    const service = new AuthService(userRepo, googleAdapter, eventBus);
    await service.googleAuth('fake-id-token');

    expect(userRepo.linkGoogleAccount).toHaveBeenCalledWith('user123', expect.objectContaining({ googleId: 'g999' }));
    expect(userRepo.createUser).not.toHaveBeenCalled();
  });
});

describe('AuthService.refreshTokens', () => {
  it('detects refresh token reuse and invalidates the stored hash', async () => {
    const { signRefreshToken } = require('../utils/jwt');
    const bcrypt = require('bcryptjs');
    const { userRepo, googleAdapter, eventBus } = makeMocks();

    const oldToken = signRefreshToken({ userId: 'user123' });
    const storedHash = await bcrypt.hash('a-different-refresh-token', 12); // simulates already-rotated token
    userRepo.findByPk.mockResolvedValue({ ...baseUser, refreshTokenHash: storedHash });

    const service = new AuthService(userRepo, googleAdapter, eventBus);
    await expect(service.refreshTokens(oldToken)).rejects.toMatchObject({ code: 'AUTH_ERROR' });
    expect(userRepo.invalidateRefreshToken).toHaveBeenCalledWith('user123');
  });

  it('rotates to a new token pair on valid refresh', async () => {
    const { signRefreshToken } = require('../utils/jwt');
    const bcrypt = require('bcryptjs');
    const { userRepo, googleAdapter, eventBus } = makeMocks();

    const oldToken = signRefreshToken({ userId: 'user123' });
    const storedHash = await bcrypt.hash(oldToken, 12);
    userRepo.findByPk.mockResolvedValue({ ...baseUser, refreshTokenHash: storedHash });

    const service = new AuthService(userRepo, googleAdapter, eventBus);
    const result = await service.refreshTokens(oldToken);

    expect(result.accessToken).toBeDefined();
    expect(result.refreshToken).toBeDefined();
    expect(userRepo.updateRefreshTokenHash).toHaveBeenCalledWith('user123', expect.any(String));
  });
});

describe('AuthService.reissueTokens', () => {
  it('signs a fresh token pair reflecting the user\'s CURRENT role, not a stale one', async () => {
    const { verifyAccessToken } = require('../utils/jwt');
    const { userRepo, googleAdapter, eventBus } = makeMocks();
    userRepo.findByPk.mockResolvedValue({ ...baseUser, role: 'admin' }); // just promoted

    const service = new AuthService(userRepo, googleAdapter, eventBus);
    const { accessToken } = await service.reissueTokens('user123');

    expect(verifyAccessToken(accessToken).role).toBe('admin');
    expect(userRepo.updateRefreshTokenHash).toHaveBeenCalledWith('user123', expect.any(String));
  });

  it('throws AuthError when the user no longer exists', async () => {
    const { userRepo, googleAdapter, eventBus } = makeMocks();
    userRepo.findByPk.mockResolvedValue(null);

    const service = new AuthService(userRepo, googleAdapter, eventBus);
    await expect(service.reissueTokens('gone')).rejects.toMatchObject({ code: 'AUTH_ERROR' });
  });
});
