const { ForbiddenError } = require('../utils/errors');
const { ROLES } = require('../config/constants');

/**
 * Must run AFTER auth.middleware.js — relies on req.user.role, which comes
 * straight from the verified JWT (stateless, no extra DB hit).
 */
function admin(req, res, next) {
  if (req.user?.role !== ROLES.ADMIN) {
    return next(new ForbiddenError('Admin access required'));
  }
  next();
}

module.exports = admin;
