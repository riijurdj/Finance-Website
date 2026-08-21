const express = require('express');
const multer = require('multer');
const portfolioController = require('../controllers/portfolio.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { ValidationError } = require('../utils/errors');
const {
  addHoldingRules,
  updateHoldingRules,
  holdingIdRules,
} = require('../validators/portfolio.validator');

const router = express.Router();

const MAX_CSV_SIZE_BYTES = 2 * 1024 * 1024; // generous for a holdings export, bounded against abuse

// memoryStorage — same "never written to disk" posture as the statement PDF
// upload (inbox.routes.js); the buffer only lives for this request.
const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_CSV_SIZE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== 'text/csv' && !file.originalname?.toLowerCase().endsWith('.csv')) {
      return cb(new ValidationError('Only CSV files are supported.', 'file'));
    }
    cb(null, true);
  },
});

function handleCsvUpload(req, res, next) {
  csvUpload.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      const message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (max 2MB).' : err.message;
      return next(new ValidationError(message, 'file'));
    }
    if (err) return next(err);
    next();
  });
}

router.use(auth); // every portfolio route requires a logged-in user

/** GET /api/v1/portfolio/summary — invested/current/P&L totals (placeholder pricing until Day 4) */
router.get('/summary', portfolioController.getSummary);

/** GET /api/v1/portfolio/health — deterministic 0-100 Portfolio Health Score + sub-scores */
router.get('/health', portfolioController.getPortfolioHealth);

/** GET /api/v1/portfolio/benchmark — portfolio return vs. NIFTY50 vs. alpha */
router.get('/benchmark', portfolioController.getBenchmarkComparison);

/** POST /api/v1/portfolio/import-csv — parse a Zerodha holdings CSV export (in-memory only) into new holdings */
router.post('/import-csv', handleCsvUpload, portfolioController.importCsv);

/** GET /api/v1/portfolio — all of the user's holdings */
router.get('/', portfolioController.getHoldings);

/** POST /api/v1/portfolio — add a holding */
router.post('/', addHoldingRules, validate, portfolioController.addHolding);

/** PUT /api/v1/portfolio/:id — update a holding */
router.put('/:id', updateHoldingRules, validate, portfolioController.updateHolding);

/** DELETE /api/v1/portfolio/:id — delete a holding */
router.delete('/:id', holdingIdRules, validate, portfolioController.deleteHolding);

module.exports = router;
