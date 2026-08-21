const actionService = require('../services/action.service');

const propose = async (req, res, next) => {
  try {
    const { actionType, params } = req.body;
    const action = await actionService.propose(req.user._id, actionType, params || {});
    res.status(201).json({ success: true, data: { action } });
  } catch (err) {
    next(err);
  }
};

const confirm = async (req, res, next) => {
  try {
    const action = await actionService.confirm(req.user._id, req.params.id);
    res.status(200).json({ success: true, data: { action } });
  } catch (err) {
    next(err);
  }
};

const undo = async (req, res, next) => {
  try {
    const action = await actionService.undo(req.user._id, req.params.id);
    res.status(200).json({ success: true, data: { action } });
  } catch (err) {
    next(err);
  }
};

module.exports = { propose, confirm, undo };
