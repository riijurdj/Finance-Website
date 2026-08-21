const express = require('express');
const adminController = require('../controllers/admin.controller');
const auth = require('../middleware/auth.middleware');
const adminOnly = require('../middleware/admin.middleware');
const validate = require('../middleware/validate.middleware');
const { setupRules, userIdParamRules, setFeatureFlagRules } = require('../validators/admin.validator');

const router = express.Router();

router.use(auth); // every admin route requires a logged-in user

/**
 * POST /api/v1/admin/setup { token } — bootstraps the first admin.
 * Deliberately NOT behind adminOnly (nobody has that role yet). POST with
 * the token in the body, not GET with it in the query string — morgan logs
 * every request's full URL including query params, which would otherwise
 * write this secret straight into access logs (caught during this
 * feature's own security-check pass).
 */
router.post('/setup', setupRules, validate, adminController.setup);

router.use(adminOnly); // everything below requires role=admin

/** GET /api/v1/admin/users */
router.get('/users', adminController.getUsers);

/** POST /api/v1/admin/users/:id/promote */
router.post('/users/:id/promote', userIdParamRules, validate, adminController.promoteUser);

/** POST /api/v1/admin/users/:id/demote */
router.post('/users/:id/demote', userIdParamRules, validate, adminController.demoteUser);

/** GET /api/v1/admin/feature-flags */
router.get('/feature-flags', adminController.getFeatureFlags);

/** PUT /api/v1/admin/feature-flags/:key — { enabled, description? } */
router.put('/feature-flags/:key', setFeatureFlagRules, validate, adminController.setFeatureFlag);

module.exports = router;
