const express = require('express');
const tagController = require('../controllers/tag.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { createTagRules, tagIdRules } = require('../validators/tag.validator');

const router = express.Router();

router.use(auth); // every tag route requires a logged-in user

/** GET /api/v1/tags — all of the user's tags */
router.get('/', tagController.getTags);

/** POST /api/v1/tags { name } — create a tag (name only, no category) */
router.post('/', createTagRules, validate, tagController.createTag);

/** DELETE /api/v1/tags/:id — remove a tag definition (doesn't touch historical transactions) */
router.delete('/:id', tagIdRules, validate, tagController.deleteTag);

module.exports = router;
