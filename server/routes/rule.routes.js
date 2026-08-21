const express = require('express');
const ruleController = require('../controllers/rule.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { addRuleRules, updateRuleRules, ruleIdRules } = require('../validators/rule.validator');

const router = express.Router();

router.use(auth); // every rule route requires a logged-in user

/** GET /api/v1/rules — all of the user's categorization rules */
router.get('/', ruleController.getRules);

/** POST /api/v1/rules — add a rule */
router.post('/', addRuleRules, validate, ruleController.addRule);

/** PUT /api/v1/rules/:id — edit a rule */
router.put('/:id', updateRuleRules, validate, ruleController.updateRule);

/** DELETE /api/v1/rules/:id — delete a rule */
router.delete('/:id', ruleIdRules, validate, ruleController.deleteRule);

module.exports = router;
