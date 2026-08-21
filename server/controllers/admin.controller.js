const adminService = require('../services/admin.service');
const featureFlagService = require('../services/featureFlag.service');
const authService = require('../services/auth.service');
const { setAuthCookies } = require('../utils/authCookies');

/** POST /api/v1/admin/setup { token } — bootstraps the FIRST admin (auth required, no admin role needed yet) */
const setup = async (req, res, next) => {
  try {
    const user = await adminService.setupFirstAdmin(req.user._id, req.body.token);
    // Reissue this user's own tokens immediately — auth.middleware.js reads
    // role from the JWT itself, so without this the caller would still be
    // treated as a non-admin until their next natural token refresh.
    const { accessToken, refreshToken } = await authService.reissueTokens(req.user._id);
    setAuthCookies(res, { accessToken, refreshToken });
    res.status(200).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
};

/** GET /api/v1/admin/users — admin-only */
const getUsers = async (req, res, next) => {
  try {
    const users = await adminService.listUsers();
    res.status(200).json({ success: true, data: { users } });
  } catch (err) {
    next(err);
  }
};

/** POST /api/v1/admin/users/:id/promote — admin-only */
const promoteUser = async (req, res, next) => {
  try {
    const user = await adminService.promoteUser(req.params.id);
    res.status(200).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
};

/** POST /api/v1/admin/users/:id/demote — admin-only */
const demoteUser = async (req, res, next) => {
  try {
    const user = await adminService.demoteUser(req.user._id, req.params.id);
    res.status(200).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
};

/** GET /api/v1/admin/feature-flags — admin-only */
const getFeatureFlags = async (req, res, next) => {
  try {
    const flags = await featureFlagService.getAll();
    res.status(200).json({ success: true, data: { flags } });
  } catch (err) {
    next(err);
  }
};

/** PUT /api/v1/admin/feature-flags/:key — admin-only */
const setFeatureFlag = async (req, res, next) => {
  try {
    const { enabled, description } = req.body;
    const flag = await featureFlagService.setFlag(req.params.key, enabled, description);
    res.status(200).json({ success: true, data: { flag } });
  } catch (err) {
    next(err);
  }
};

module.exports = { setup, getUsers, promoteUser, demoteUser, getFeatureFlags, setFeatureFlag };
