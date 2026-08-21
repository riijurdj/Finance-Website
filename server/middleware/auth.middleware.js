const { verifyAccessToken } = require('../utils/jwt');
const { AuthError } = require('../utils/errors');

/**
 * Verifies the access token cookie and attaches { _id, role } to req.user.
 * Stateless — no DB hit per request, the JWT itself carries what's needed
 * for ownership/role checks downstream.
 */
function auth(req, res, next) {
  const token = req.cookies?.accessToken;
  if (!token) {
    return next(new AuthError('Authentication required'));
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = { _id: payload.sub, role: payload.role };
    next();
  } catch (err) {
    next(new AuthError('Session expired. Please log in again.'));
  }
}

module.exports = auth;
