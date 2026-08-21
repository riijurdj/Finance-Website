const ruleService = require('../services/rule.service');

const getRules = async (req, res, next) => {
  try {
    const rules = await ruleService.getRules(req.user._id);
    res.status(200).json({ success: true, data: { rules } });
  } catch (err) {
    next(err);
  }
};

const addRule = async (req, res, next) => {
  try {
    const rule = await ruleService.addRule(req.user._id, req.body);
    res.status(201).json({ success: true, data: { rule } });
  } catch (err) {
    next(err);
  }
};

const updateRule = async (req, res, next) => {
  try {
    const rule = await ruleService.updateRule(req.user._id, req.params.id, req.body);
    res.status(200).json({ success: true, data: { rule } });
  } catch (err) {
    next(err);
  }
};

const deleteRule = async (req, res, next) => {
  try {
    await ruleService.deleteRule(req.user._id, req.params.id);
    res.status(200).json({ success: true, data: { status: 'deleted' } });
  } catch (err) {
    next(err);
  }
};

module.exports = { getRules, addRule, updateRule, deleteRule };
