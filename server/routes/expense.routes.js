const express = require('express');
const multer = require('multer');
const expenseController = require('../controllers/expense.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { ValidationError } = require('../utils/errors');
const {
  addTransactionRules,
  updateTransactionRules,
  transactionIdRules,
  listTransactionsRules,
  setBudgetRules,
} = require('../validators/expense.validator');

const router = express.Router();

const MAX_CSV_SIZE_BYTES = 5 * 1024 * 1024; // generous for a bank statement export, bounded against abuse

// memoryStorage — same "never written to disk" posture as every other
// upload path in this app (portfolio.routes.js's own CSV import, inbox.
// routes.js's PDF upload).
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
      const message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (max 5MB).' : err.message;
      return next(new ValidationError(message, 'file'));
    }
    if (err) return next(err);
    next();
  });
}

router.use(auth); // every expense route requires a logged-in user

/** GET /api/v1/expenses/summary — { thisMonth, lastMonth, byCategory, topCategories } */
router.get('/summary', expenseController.getSummary);

/** GET /api/v1/expenses/budgets — current month's budgets + actual spend */
router.get('/budgets', expenseController.getBudgets);

/** POST /api/v1/expenses/budgets — set/update a category's budget limit for this month */
router.post('/budgets', setBudgetRules, validate, expenseController.setBudget);

/** POST /api/v1/expenses/budgets/copy-previous — copy last month's budget lines into this month */
router.post('/budgets/copy-previous', expenseController.copyBudgetsFromPreviousMonth);

/** GET /api/v1/expenses — paginated, filterable by category/type/date range */
router.get('/', listTransactionsRules, validate, expenseController.listTransactions);

/** POST /api/v1/expenses — add a transaction (auto-categorized if category omitted) */
router.post('/', addTransactionRules, validate, expenseController.addTransaction);

/** PUT /api/v1/expenses/:id — edit a transaction */
router.put('/:id', updateTransactionRules, validate, expenseController.updateTransaction);

/** DELETE /api/v1/expenses/:id — delete a transaction */
router.delete('/:id', transactionIdRules, validate, expenseController.deleteTransaction);

/** POST /api/v1/expenses/import-csv/preview — headers + suggested column mapping, no writes */
router.post('/import-csv/preview', handleCsvUpload, expenseController.previewCsvImport);

/** POST /api/v1/expenses/import-csv — { file, mapping } — confirmed import, behind csv_transaction_import_enabled */
router.post('/import-csv', handleCsvUpload, expenseController.importCsv);

module.exports = router;
