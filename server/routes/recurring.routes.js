const express = require('express');
const { makeRecurringItemController, getDismissedCount, restoreIgnored } = require('../controllers/recurringItem.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const {
  addItemRules, updateItemRules, itemIdRules, keepSuggestionRules, ignoreSuggestionRules,
} = require('../validators/recurringItem.validator');

const router = express.Router();
const controller = makeRecurringItemController(false); // isSubscription = false

router.use(auth); // every recurring route requires a logged-in user

/** GET /api/v1/recurring — { confirmed, suggestions, totals } */
router.get('/', controller.getAll);

/** POST /api/v1/recurring — manually add a confirmed recurring bill */
router.post('/', addItemRules, validate, controller.addItem);

/** GET /api/v1/recurring/dismissed/count — how many suggestions are currently ignored (shared with Subscriptions) */
router.get('/dismissed/count', getDismissedCount);

/** POST /api/v1/recurring/dismissed/restore — un-ignore every previously-dismissed suggestion */
router.post('/dismissed/restore', restoreIgnored);

/** POST /api/v1/recurring/suggestions/keep — confirms a suggestion into a real item */
router.post('/suggestions/keep', keepSuggestionRules, validate, controller.keepSuggestion);

/** POST /api/v1/recurring/suggestions/ignore — dismisses a suggestion */
router.post('/suggestions/ignore', ignoreSuggestionRules, validate, controller.ignoreSuggestion);

/** PUT /api/v1/recurring/:id — edit a confirmed recurring bill */
router.put('/:id', updateItemRules, validate, controller.updateItem);

/** DELETE /api/v1/recurring/:id — delete a confirmed recurring bill */
router.delete('/:id', itemIdRules, validate, controller.deleteItem);

module.exports = router;
