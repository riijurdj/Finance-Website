const express = require('express');
const actionController = require('../controllers/action.controller');
const validate = require('../middleware/validate.middleware');
const { proposeActionRules, actionIdRules } = require('../validators/action.validator');

const router = express.Router();

// Mounted under ai.routes.js at /actions — inherits that file's router.use(auth),
// every route here already requires a logged-in user.

/** POST /api/v1/ai/actions/propose — { actionType, params } → validates + creates a 'proposed' AuditLog, no mutation yet */
router.post('/propose', proposeActionRules, validate, actionController.propose);

/** POST /api/v1/ai/actions/:id/confirm — executes the proposed action, opens a 60s undo window */
router.post('/:id/confirm', actionIdRules, validate, actionController.confirm);

/** POST /api/v1/ai/actions/:id/undo — reverses an executed action within its undo window */
router.post('/:id/undo', actionIdRules, validate, actionController.undo);

module.exports = router;
