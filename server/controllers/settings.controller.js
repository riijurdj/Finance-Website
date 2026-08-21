const settingsService = require('../services/settings.service');
const { clearAuthCookies } = require('../utils/authCookies');

/** PUT /api/v1/settings/profile — update name/riskAppetite */
const updateProfile = async (req, res, next) => {
  try {
    const user = await settingsService.updateProfile(req.user._id, req.body);
    res.status(200).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
};

/** PUT /api/v1/settings/password — change password, forces re-login everywhere */
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    await settingsService.changePassword(req.user._id, currentPassword, newPassword);
    clearAuthCookies(res);
    res.status(200).json({ success: true, data: { status: 'password_changed' } });
  } catch (err) {
    next(err);
  }
};

/** POST /api/v1/settings/logout-everywhere — invalidate the stored session */
const logoutEverywhere = async (req, res, next) => {
  try {
    await settingsService.logoutEverywhere(req.user._id);
    clearAuthCookies(res);
    res.status(200).json({ success: true, data: { status: 'logged_out' } });
  } catch (err) {
    next(err);
  }
};

/** GET /api/v1/settings/export — full account data as a downloadable JSON file */
const exportData = async (req, res, next) => {
  try {
    const data = await settingsService.exportData(req.user._id);
    res.setHeader('Content-Disposition', 'attachment; filename="financeai-export.json"');
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

/** DELETE /api/v1/settings/account — permanently delete the account and all data */
const deleteAccount = async (req, res, next) => {
  try {
    await settingsService.deleteAccount(req.user._id, req.body.password);
    clearAuthCookies(res);
    res.status(200).json({ success: true, data: { status: 'account_deleted' } });
  } catch (err) {
    next(err);
  }
};

/** POST /api/v1/settings/wipe-data — delete all financial/app data, keep the account */
const wipeData = async (req, res, next) => {
  try {
    await settingsService.wipeData(req.user._id, req.body.password);
    res.status(200).json({ success: true, data: { status: 'data_wiped' } });
  } catch (err) {
    next(err);
  }
};

module.exports = { updateProfile, changePassword, logoutEverywhere, exportData, deleteAccount, wipeData };
