const recurringItemService = require('../services/recurringItem.service');

// Shared handler set — `isSubscription` is bound per-route by recurring.
// routes.js (false) and subscription.routes.js (true), see either file's
// require of this module.
function makeRecurringItemController(isSubscription) {
  const getAll = async (req, res, next) => {
    try {
      const [confirmed, suggestions, totals] = await Promise.all([
        recurringItemService.getConfirmed(req.user._id, isSubscription),
        recurringItemService.getSuggestions(req.user._id, isSubscription),
        recurringItemService.getTotals(req.user._id, isSubscription),
      ]);
      res.status(200).json({ success: true, data: { confirmed, suggestions, totals } });
    } catch (err) {
      next(err);
    }
  };

  const addItem = async (req, res, next) => {
    try {
      const item = await recurringItemService.addItem(req.user._id, { ...req.body, isSubscription });
      res.status(201).json({ success: true, data: { item } });
    } catch (err) {
      next(err);
    }
  };

  const updateItem = async (req, res, next) => {
    try {
      const item = await recurringItemService.updateItem(req.user._id, req.params.id, req.body);
      res.status(200).json({ success: true, data: { item } });
    } catch (err) {
      next(err);
    }
  };

  const deleteItem = async (req, res, next) => {
    try {
      await recurringItemService.deleteItem(req.user._id, req.params.id);
      res.status(200).json({ success: true, data: { status: 'deleted' } });
    } catch (err) {
      next(err);
    }
  };

  const keepSuggestion = async (req, res, next) => {
    try {
      const item = await recurringItemService.keepSuggestion(req.user._id, isSubscription, req.body);
      res.status(201).json({ success: true, data: { item } });
    } catch (err) {
      next(err);
    }
  };

  const ignoreSuggestion = async (req, res, next) => {
    try {
      await recurringItemService.ignoreSuggestion(req.user._id, req.body.patternKey);
      res.status(200).json({ success: true, data: { status: 'ignored' } });
    } catch (err) {
      next(err);
    }
  };

  return { getAll, addItem, updateItem, deleteItem, keepSuggestion, ignoreSuggestion };
}

// Not type-specific (a dismissed pattern key isn't scoped to Recurring vs
// Subscriptions), so these aren't part of the per-page factory above — only
// mounted once, on recurring.routes.js.
const getDismissedCount = async (req, res, next) => {
  try {
    const count = await recurringItemService.getDismissedCount(req.user._id);
    res.status(200).json({ success: true, data: { count } });
  } catch (err) {
    next(err);
  }
};

const restoreIgnored = async (req, res, next) => {
  try {
    await recurringItemService.restoreIgnored(req.user._id);
    res.status(200).json({ success: true, data: { status: 'restored' } });
  } catch (err) {
    next(err);
  }
};

module.exports = { makeRecurringItemController, getDismissedCount, restoreIgnored };
