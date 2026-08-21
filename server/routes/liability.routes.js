const express = require('express');
const liabilityController = require('../controllers/liability.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { addLiabilityRules, updateLiabilityRules, liabilityIdRules } = require('../validators/liability.validator');

const router = express.Router();

router.use(auth); // every liability route requires a logged-in user

/** GET /api/v1/liabilities — all of the user's debts */
router.get('/', liabilityController.getLiabilities);

/** POST /api/v1/liabilities — add a liability */
router.post('/', addLiabilityRules, validate, liabilityController.addLiability);

/** PUT /api/v1/liabilities/:id — update a liability */
router.put('/:id', updateLiabilityRules, validate, liabilityController.updateLiability);

/** DELETE /api/v1/liabilities/:id — delete a liability */
router.delete('/:id', liabilityIdRules, validate, liabilityController.deleteLiability);

module.exports = router;
