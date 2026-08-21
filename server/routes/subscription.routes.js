const express = require('express');
const { makeRecurringItemController } = require('../controllers/recurringItem.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const {
  addItemRules, updateItemRules, itemIdRules, keepSuggestionRules, ignoreSuggestionRules,
} = require('../validators/recurringItem.validator');

const router = express.Router();
const controller = makeRecurringItemController(true); // isSubscription = true

router.use(auth); // every subscription route requires a logged-in user

/** GET /api/v1/subscriptions — { confirmed, suggestions, totals } */
router.get('/', controller.getAll);

/** POST /api/v1/subscriptions — manually add a confirmed subscription */
router.post('/', addItemRules, validate, controller.addItem);

/** POST /api/v1/subscriptions/suggestions/keep — confirms a suggestion into a real subscription */
router.post('/suggestions/keep', keepSuggestionRules, validate, controller.keepSuggestion);

/** POST /api/v1/subscriptions/suggestions/ignore — dismisses a suggestion (shared dismissal store with Recurring) */
router.post('/suggestions/ignore', ignoreSuggestionRules, validate, controller.ignoreSuggestion);

/** PUT /api/v1/subscriptions/:id — edit a confirmed subscription */
router.put('/:id', updateItemRules, validate, controller.updateItem);

/** DELETE /api/v1/subscriptions/:id — delete a confirmed subscription */
router.delete('/:id', itemIdRules, validate, controller.deleteItem);

module.exports = router;
