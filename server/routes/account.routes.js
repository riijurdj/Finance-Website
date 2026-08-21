const express = require('express');
const accountController = require('../controllers/account.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { addAccountRules, updateAccountRules, accountIdRules } = require('../validators/account.validator');

const router = express.Router();

router.use(auth); // every account route requires a logged-in user

/** GET /api/v1/accounts — all of the user's cash/bank/other-asset accounts */
router.get('/', accountController.getAccounts);

/** POST /api/v1/accounts — add an account (manual entry only, no bank sync) */
router.post('/', addAccountRules, validate, accountController.addAccount);

/** PUT /api/v1/accounts/:id — update an account */
router.put('/:id', updateAccountRules, validate, accountController.updateAccount);

/** DELETE /api/v1/accounts/:id — delete an account */
router.delete('/:id', accountIdRules, validate, accountController.deleteAccount);

module.exports = router;
