const goalService = require('../services/goal.service');

const getGoals = async (req, res, next) => {
  try {
    const goals = await goalService.getGoals(req.user._id);
    res.status(200).json({ success: true, data: { goals } });
  } catch (err) {
    next(err);
  }
};

const addGoal = async (req, res, next) => {
  try {
    const goal = await goalService.addGoal(req.user._id, req.body);
    res.status(201).json({ success: true, data: { goal } });
  } catch (err) {
    next(err);
  }
};

const updateGoal = async (req, res, next) => {
  try {
    const goal = await goalService.updateGoal(req.user._id, req.params.id, req.body);
    res.status(200).json({ success: true, data: { goal } });
  } catch (err) {
    next(err);
  }
};

const deleteGoal = async (req, res, next) => {
  try {
    await goalService.deleteGoal(req.user._id, req.params.id);
    res.status(200).json({ success: true, data: { status: 'deleted' } });
  } catch (err) {
    next(err);
  }
};

module.exports = { getGoals, addGoal, updateGoal, deleteGoal };
