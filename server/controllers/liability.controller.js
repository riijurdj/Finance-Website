const liabilityService = require('../services/liability.service');

const getLiabilities = async (req, res, next) => {
  try {
    const liabilities = await liabilityService.getLiabilities(req.user._id);
    res.status(200).json({ success: true, data: { liabilities } });
  } catch (err) {
    next(err);
  }
};

const addLiability = async (req, res, next) => {
  try {
    const liability = await liabilityService.addLiability(req.user._id, req.body);
    res.status(201).json({ success: true, data: { liability } });
  } catch (err) {
    next(err);
  }
};

const updateLiability = async (req, res, next) => {
  try {
    const liability = await liabilityService.updateLiability(req.user._id, req.params.id, req.body);
    res.status(200).json({ success: true, data: { liability } });
  } catch (err) {
    next(err);
  }
};

const deleteLiability = async (req, res, next) => {
  try {
    await liabilityService.deleteLiability(req.user._id, req.params.id);
    res.status(200).json({ success: true, data: { status: 'deleted' } });
  } catch (err) {
    next(err);
  }
};

module.exports = { getLiabilities, addLiability, updateLiability, deleteLiability };
