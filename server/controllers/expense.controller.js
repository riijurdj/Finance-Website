const expenseService = require('../services/expense.service');
const { PAGINATION } = require('../config/constants');
const { escapeRegex } = require('../utils/regex');
const { ValidationError } = require('../utils/errors');

const listTransactions = async (req, res, next) => {
  try {
    const { page, limit, category, type, dateFrom, dateTo, search } = req.query;

    const filters = {};
    if (category) filters.category = category;
    if (type) filters.type = type;
    if (dateFrom || dateTo) {
      filters.date = {};
      if (dateFrom) filters.date.$gte = new Date(dateFrom);
      if (dateTo) filters.date.$lte = new Date(dateTo);
    }
    if (search) filters.description = { $regex: escapeRegex(search), $options: 'i' };

    const options = {
      page: page || PAGINATION.DEFAULT_PAGE,
      limit: limit || PAGINATION.DEFAULT_LIMIT,
      sort: { date: -1 }, // matches Transaction's {userId, date: -1} indexes
    };
    const { data, total, totalPages } = await expenseService.getTransactions(req.user._id, filters, options);

    res.status(200).json({
      success: true,
      data: { transactions: data },
      meta: { page: options.page, limit: options.limit, total, totalPages },
    });
  } catch (err) {
    next(err);
  }
};

const addTransaction = async (req, res, next) => {
  try {
    const transaction = await expenseService.addTransaction(req.user._id, req.body);
    res.status(201).json({ success: true, data: { transaction } });
  } catch (err) {
    next(err);
  }
};

const updateTransaction = async (req, res, next) => {
  try {
    const transaction = await expenseService.updateTransaction(req.user._id, req.params.id, req.body);
    res.status(200).json({ success: true, data: { transaction } });
  } catch (err) {
    next(err);
  }
};

const deleteTransaction = async (req, res, next) => {
  try {
    await expenseService.deleteTransaction(req.user._id, req.params.id);
    res.status(200).json({ success: true, data: { status: 'deleted' } });
  } catch (err) {
    next(err);
  }
};

const getSummary = async (req, res, next) => {
  try {
    const summary = await expenseService.getSummary(req.user._id);
    res.status(200).json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
};

const getBudgets = async (req, res, next) => {
  try {
    const budgets = await expenseService.getBudgets(req.user._id);
    res.status(200).json({ success: true, data: budgets });
  } catch (err) {
    next(err);
  }
};

const setBudget = async (req, res, next) => {
  try {
    const { category, limit } = req.body;
    const budget = await expenseService.setBudget(req.user._id, category, limit);
    res.status(200).json({ success: true, data: { budget } });
  } catch (err) {
    next(err);
  }
};

const copyBudgetsFromPreviousMonth = async (req, res, next) => {
  try {
    const budgets = await expenseService.copyBudgetsFromPreviousMonth(req.user._id);
    res.status(200).json({ success: true, data: budgets });
  } catch (err) {
    next(err);
  }
};

const previewCsvImport = async (req, res, next) => {
  try {
    if (!req.file) throw new ValidationError('No file uploaded.', 'file');
    const result = await expenseService.previewCsvImport(req.file.buffer.toString('utf-8'));
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

const importCsv = async (req, res, next) => {
  try {
    if (!req.file) throw new ValidationError('No file uploaded.', 'file');
    let mapping;
    try {
      mapping = JSON.parse(req.body.mapping || '{}');
    } catch {
      throw new ValidationError('Invalid column mapping.', 'mapping');
    }
    const result = await expenseService.importFromCsv(req.user._id, req.file.buffer.toString('utf-8'), mapping);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listTransactions,
  addTransaction,
  updateTransaction,
  deleteTransaction,
  getSummary,
  getBudgets,
  setBudget,
  copyBudgetsFromPreviousMonth,
  previewCsvImport,
  importCsv,
};
