const authService = require('../services/auth.service');
const { setAuthCookies, clearAuthCookies } = require('../utils/authCookies');
const { AuthError } = require('../utils/errors');

const register = async (req, res, next) => {
  try {
    const { user, accessToken, refreshToken } = await authService.register(req.body);
    setAuthCookies(res, { accessToken, refreshToken });
    res.status(201).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const { user, accessToken, refreshToken } = await authService.login(email, password);
    setAuthCookies(res, { accessToken, refreshToken });
    res.status(200).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
};

const googleAuth = async (req, res, next) => {
  try {
    const { idToken } = req.body;
    const { user, accessToken, refreshToken } = await authService.googleAuth(idToken);
    setAuthCookies(res, { accessToken, refreshToken });
    res.status(200).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
};

const refresh = async (req, res, next) => {
  try {
    const oldRefreshToken = req.cookies?.refreshToken;
    if (!oldRefreshToken) throw new AuthError('Session expired. Please log in again.');

    const { accessToken, refreshToken } = await authService.refreshTokens(oldRefreshToken);
    setAuthCookies(res, { accessToken, refreshToken });
    res.status(200).json({ success: true, data: { status: 'refreshed' } });
  } catch (err) {
    clearAuthCookies(res);
    next(err);
  }
};

const logout = async (req, res, next) => {
  try {
    if (req.user) await authService.logout(req.user._id);
    clearAuthCookies(res);
    res.status(200).json({ success: true, data: { status: 'logged_out' } });
  } catch (err) {
    next(err);
  }
};

const me = async (req, res, next) => {
  try {
    const user = await authService.getMe(req.user._id);
    res.status(200).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, googleAuth, refresh, logout, me };
