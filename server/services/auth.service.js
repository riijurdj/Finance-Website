const bcrypt = require('bcryptjs');
const defaultUserRepo = require('../repositories/user.repository');
const defaultGoogleAdapter = require('../adapters/google.adapter');
const defaultEventBus = require('../events/eventBus');
const logger = require('../utils/logger');
const { AuthError, ValidationError } = require('../utils/errors');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../utils/jwt');
const { BCRYPT_SALT_ROUNDS, ACCOUNT_LOCKOUT } = require('../config/constants');
const { toSafeUser } = require('../utils/toSafeUser');

class AuthService {
  // Dependencies injected, not hardcoded — see 13_best_practices.md §4
  // (Dependency Injection for Testability). Defaults keep call sites clean
  // in production; tests construct with mocks instead of jest.mock().
  constructor(userRepo = defaultUserRepo, googleAdapter = defaultGoogleAdapter, eventBus = defaultEventBus) {
    this.userRepo = userRepo;
    this.googleAdapter = googleAdapter;
    this.eventBus = eventBus;
  }

  async #issueTokens(user) {
    const accessToken = signAccessToken({ userId: user._id, role: user.role });
    const refreshToken = signRefreshToken({ userId: user._id });
    const refreshTokenHash = await bcrypt.hash(refreshToken, BCRYPT_SALT_ROUNDS);
    await this.userRepo.updateRefreshTokenHash(user._id, refreshTokenHash);
    return { accessToken, refreshToken };
  }

  async register({ name, email, password, riskAppetite }) {
    const existing = await this.userRepo.findByEmail(email);
    if (existing) {
      throw new ValidationError('Email already registered', 'email');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    let user;
    try {
      user = await this.userRepo.createUser({ name, email, passwordHash, riskAppetite });
    } catch (err) {
      if (err.code === 11000) {
        throw new ValidationError('Email already registered', 'email');
      }
      throw err;
    }

    const tokens = await this.#issueTokens(user);
    this.eventBus.emit('user.registered', { userId: user._id });

    return { user: toSafeUser(user), ...tokens };
  }

  async login(email, password) {
    const user = await this.userRepo.findByEmail(email);

    // Generic message for both "no such user" and "wrong password" — avoid
    // leaking which registered emails exist (user enumeration).
    const invalidCredentials = () => new AuthError('Invalid email or password');

    if (!user) throw invalidCredentials();

    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      throw new AuthError('Account locked due to repeated failed logins. Try again later.');
    }

    if (!user.passwordHash) {
      throw new AuthError('This account uses Google Sign-In. Continue with Google instead.');
    }

    const isValidPassword = await bcrypt.compare(password, user.passwordHash);
    if (!isValidPassword) {
      const attempts = (user.failedLoginAttempts || 0) + 1;
      const lockedUntil =
        attempts >= ACCOUNT_LOCKOUT.MAX_FAILED_ATTEMPTS
          ? new Date(Date.now() + ACCOUNT_LOCKOUT.LOCK_DURATION_MS)
          : null;
      await this.userRepo.recordFailedLogin(user._id, attempts, lockedUntil);
      if (lockedUntil) logger.warn('Account locked', { userId: user._id });
      throw invalidCredentials();
    }

    await this.userRepo.resetFailedLogins(user._id);
    const tokens = await this.#issueTokens(user);
    this.eventBus.emit('user.login', { userId: user._id });

    return { user: toSafeUser(user), ...tokens };
  }

  async googleAuth(idToken) {
    const profile = await this.googleAdapter.verifyIdToken(idToken);

    let user = await this.userRepo.findByGoogleId(profile.googleId);

    if (!user) {
      const existingByEmail = await this.userRepo.findByEmail(profile.email);
      if (existingByEmail) {
        // Link Google identity to an existing email/password account.
        user = await this.userRepo.linkGoogleAccount(existingByEmail._id, {
          googleId: profile.googleId,
          avatar: existingByEmail.avatar || profile.avatar,
        });
      } else {
        user = await this.userRepo.createUser({
          name: profile.name,
          email: profile.email,
          googleId: profile.googleId,
          avatar: profile.avatar,
        });
      }
    }

    const tokens = await this.#issueTokens(user);
    this.eventBus.emit('user.login', { userId: user._id });

    return { user: toSafeUser(user), ...tokens };
  }

  async refreshTokens(oldRefreshToken) {
    let payload;
    try {
      payload = verifyRefreshToken(oldRefreshToken);
    } catch (err) {
      throw new AuthError('Session expired. Please log in again.');
    }

    const user = await this.userRepo.findByPk(payload.sub);
    if (!user || !user.refreshTokenHash) {
      throw new AuthError('Session invalid. Please log in again.');
    }

    const isValid = await bcrypt.compare(oldRefreshToken, user.refreshTokenHash);
    if (!isValid) {
      // Reuse of an already-rotated refresh token — possible theft. Force
      // logout everywhere by clearing the stored hash.
      await this.userRepo.invalidateRefreshToken(user._id);
      logger.warn('Refresh token reuse detected', { userId: user._id });
      throw new AuthError('Session invalid. Please log in again.');
    }

    return this.#issueTokens(user);
  }

  async logout(userId) {
    await this.userRepo.invalidateRefreshToken(userId);
  }

  // auth.middleware.js reads `role` straight from the JWT (stateless — no
  // DB hit per request), so a role change doesn't take effect for an
  // already-issued token until it's reissued. Used by admin.controller.js's
  // setup handler so promoting yourself to admin takes effect immediately,
  // without a separate logout/login round trip.
  async reissueTokens(userId) {
    const user = await this.userRepo.findByPk(userId);
    if (!user) throw new AuthError('Session invalid. Please log in again.');
    return this.#issueTokens(user);
  }

  async getMe(userId) {
    const user = await this.userRepo.findByPk(userId);
    if (!user) throw new AuthError('Session invalid. Please log in again.');
    return toSafeUser(user);
  }
}

const authService = new AuthService();
module.exports = authService;
module.exports.AuthService = AuthService; // exported for constructor-injected unit tests
