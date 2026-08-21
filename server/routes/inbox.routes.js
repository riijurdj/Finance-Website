const express = require('express');
const multer = require('multer');
const inboxController = require('../controllers/inbox.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { connectGmailRules, candidateIdRules } = require('../validators/inbox.validator');
const { ValidationError } = require('../utils/errors');

const router = express.Router();

const MAX_STATEMENT_SIZE_BYTES = 10 * 1024 * 1024; // generous for a text-based bank statement, bounded against abuse

// memoryStorage — the file buffer lives only in req.file.buffer for the
// duration of the request and is never written to disk, per CLAUDE.md's
// existing "no file-storage service configured" note (same reasoning as
// avatar upload being deferred) and this feature's own "processed and
// discarded in-memory" requirement.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_STATEMENT_SIZE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      return cb(new ValidationError('Only PDF files are supported.', 'file'));
    }
    cb(null, true);
  },
});

// Wraps multer's own error-first callback so a bad upload (wrong type, too
// large) becomes a normal 400 ValidationError through the existing error
// handler, instead of an unhandled/500 response.
function handleStatementUpload(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      const message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (max 10MB).' : err.message;
      return next(new ValidationError(message, 'file'));
    }
    if (err) return next(err);
    next();
  });
}

router.use(auth); // every inbox route requires a logged-in user

/** POST /api/v1/inbox/gmail/connect — exchange an OAuth auth-code for tokens, store them encrypted */
router.post('/gmail/connect', connectGmailRules, validate, inboxController.connectGmail);

/** DELETE /api/v1/inbox/gmail/connect — disconnect Gmail, delete stored tokens */
router.delete('/gmail/connect', inboxController.disconnectGmail);

/** GET /api/v1/inbox/gmail/status — whether Gmail is connected + last sync time */
router.get('/gmail/status', inboxController.getGmailStatus);

/** POST /api/v1/inbox/sync-gmail — fetch+parse+dedup a pass of recent Gmail messages */
router.post('/sync-gmail', inboxController.syncGmail);

/** POST /api/v1/inbox/upload-statement — parse a bank statement PDF (in-memory only) into candidates */
router.post('/upload-statement', handleStatementUpload, inboxController.uploadStatement);

/** GET /api/v1/inbox — pending review-queue candidates (Gmail + PDF sources) */
router.get('/', inboxController.getPendingCandidates);

/** POST /api/v1/inbox/:id/confirm — create a real Transaction from a candidate */
router.post('/:id/confirm', candidateIdRules, validate, inboxController.confirmCandidate);

/** POST /api/v1/inbox/:id/reject — dismiss a candidate without creating a Transaction */
router.post('/:id/reject', candidateIdRules, validate, inboxController.rejectCandidate);

module.exports = router;
