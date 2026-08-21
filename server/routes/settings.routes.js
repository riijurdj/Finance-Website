const express = require('express');
const settingsController = require('../controllers/settings.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { updateProfileRules, changePasswordRules, deleteAccountRules, wipeDataRules } = require('../validators/settings.validator');

const router = express.Router();

router.use(auth); // every settings route requires a logged-in user

/** PUT /api/v1/settings/profile — update name/riskAppetite */
router.put('/profile', updateProfileRules, validate, settingsController.updateProfile);

/** PUT /api/v1/settings/password — change password (requires current password) */
router.put('/password', changePasswordRules, validate, settingsController.changePassword);

/** POST /api/v1/settings/logout-everywhere — invalidate the stored session */
router.post('/logout-everywhere', settingsController.logoutEverywhere);

/** GET /api/v1/settings/export — full account data as JSON */
router.get('/export', settingsController.exportData);

/** DELETE /api/v1/settings/account — permanently delete account + all data */
router.delete('/account', deleteAccountRules, validate, settingsController.deleteAccount);

/** POST /api/v1/settings/wipe-data — delete all financial/app data, keep the account */
router.post('/wipe-data', wipeDataRules, validate, settingsController.wipeData);

module.exports = router;
