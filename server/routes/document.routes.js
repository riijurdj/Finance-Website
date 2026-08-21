const express = require('express');
const multer = require('multer');
const documentController = require('../controllers/document.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { documentIdRules } = require('../validators/document.validator');
const { ValidationError } = require('../utils/errors');
const { MAX_DOCUMENT_SIZE_BYTES } = require('../config/constants');

const router = express.Router();

// memoryStorage — same "never written to disk" posture as every other
// upload path in this app; the buffer is handed straight to GridFS.
const documentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOCUMENT_SIZE_BYTES, files: 1 },
});

function handleDocumentUpload(req, res, next) {
  documentUpload.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      const message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (max 20MB).' : err.message;
      return next(new ValidationError(message, 'file'));
    }
    if (err) return next(err);
    next();
  });
}

router.use(auth); // every document route requires a logged-in user

/** GET /api/v1/documents — the user's document vault (metadata only) */
router.get('/', documentController.getDocuments);

/** POST /api/v1/documents — upload a receipt/invoice/statement/spreadsheet, max 20MB */
router.post('/', handleDocumentUpload, documentController.uploadDocument);

/** GET /api/v1/documents/:id/download — stream the original file back */
router.get('/:id/download', documentIdRules, validate, documentController.downloadDocument);

/** DELETE /api/v1/documents/:id — deletes both the metadata row and the GridFS blob */
router.delete('/:id', documentIdRules, validate, documentController.deleteDocument);

module.exports = router;
