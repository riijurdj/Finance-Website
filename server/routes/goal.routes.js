const express = require('express');
const goalController = require('../controllers/goal.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { addGoalRules, updateGoalRules, goalIdRules } = require('../validators/goal.validator');

const router = express.Router();

router.use(auth); // every goal route requires a logged-in user

/** GET /api/v1/goals — all of the user's goals, each with computed pace/status */
router.get('/', goalController.getGoals);

/** POST /api/v1/goals — add a goal */
router.post('/', addGoalRules, validate, goalController.addGoal);

/** PUT /api/v1/goals/:id — update a goal (e.g. log new progress) */
router.put('/:id', updateGoalRules, validate, goalController.updateGoal);

/** DELETE /api/v1/goals/:id — delete a goal */
router.delete('/:id', goalIdRules, validate, goalController.deleteGoal);

module.exports = router;
