const accountService = require('../services/account.service');

const getAccounts = async (req, res, next) => {
  try {
    const accounts = await accountService.getAccounts(req.user._id);
    res.status(200).json({ success: true, data: { accounts } });
  } catch (err) {
    next(err);
  }
};

const addAccount = async (req, res, next) => {
  try {
    const account = await accountService.addAccount(req.user._id, req.body);
    res.status(201).json({ success: true, data: { account } });
  } catch (err) {
    next(err);
  }
};

const updateAccount = async (req, res, next) => {
  try {
    const account = await accountService.updateAccount(req.user._id, req.params.id, req.body);
    res.status(200).json({ success: true, data: { account } });
  } catch (err) {
    next(err);
  }
};

const deleteAccount = async (req, res, next) => {
  try {
    await accountService.deleteAccount(req.user._id, req.params.id);
    res.status(200).json({ success: true, data: { status: 'deleted' } });
  } catch (err) {
    next(err);
  }
};

module.exports = { getAccounts, addAccount, updateAccount, deleteAccount };
