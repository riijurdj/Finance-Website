# Coding Rules — FinanceAI
> Non-negotiable. These apply to every line of code, every file, every PR.
> If Claude Code violates these, correct it before moving on.

---

## RULE 1: Layer Boundaries Are Sacred

```javascript
// ILLEGAL — service touching HTTP
class ExpenseService {
  async addExpense(req, res) { ... }  // ❌ services never see req/res
}

// LEGAL
class ExpenseService {
  async addExpense(userId, data) { ... }  // ✅ userId + plain data only
}

// ILLEGAL — controller doing business logic
const addExpense = async (req, res) => {
  const category = req.body.category || await gemini.categorize(req.body.description); // ❌
  ...
};

// LEGAL — controller just orchestrates
const addExpense = async (req, res, next) => {
  try {
    const result = await expenseService.addTransaction(req.user._id, req.body); // ✅
    res.status(201).json({ success: true, data: result });
  } catch(err) { next(err); }
};
```

---

## RULE 2: Every Database Query Must Include userId

```javascript
// ILLEGAL — missing userId scope
const tx = await Transaction.findById(id);          // ❌ any user can access any document
const holdings = await Holding.find({});            // ❌ returns all users' data

// LEGAL — always scoped
const tx = await Transaction.findOne({ _id: id, userId: req.user._id });  // ✅
const holdings = await Holding.find({ userId: req.user._id });            // ✅

// BETTER — use repository which enforces this automatically
const tx = await transactionRepo.findById(req.user._id, id);             // ✅✅
```

---

## RULE 3: Never Send Raw User Data to Gemini

```javascript
// ILLEGAL — PII and raw financials going to AI
const prompt = `User ${user.name} has these holdings: ${JSON.stringify(holdings)}`; // ❌

// LEGAL — anonymized summary only
const context = {
  totalHoldings: holdings.length,
  sectors: calculateSectorPercentages(holdings),  // percentages, not amounts
  overallReturn: `${pnlPct.toFixed(1)}%`,         // percentage only
  riskAppetite: user.riskAppetite                 // preference, not financial data
};
const prompt = `Analyze this portfolio summary: ${JSON.stringify(context)}`; // ✅
```

---

## RULE 4: No Magic Strings or Numbers

```javascript
// ILLEGAL
if (user.role === 'admin') { ... }         // ❌ magic string
const ttl = 300;                            // ❌ what is 300?
const category = 'Food & Dining';           // ❌ duplicated everywhere

// LEGAL — use constants
// server/config/constants.js
const ROLES = { USER: 'user', ADMIN: 'admin' };
const CACHE_TTL = { STOCK_PRICE: 60, PORTFOLIO: 300, INSIGHTS: 86400 };
const EXPENSE_CATEGORIES = ['Food & Dining', 'Transport', 'Entertainment', ...];

if (user.role === ROLES.ADMIN) { ... }     // ✅
const ttl = CACHE_TTL.PORTFOLIO;            // ✅
```

---

## RULE 5: Every Async Function Has Try/Catch

```javascript
// ILLEGAL
const getPortfolio = async (userId) => {
  const holdings = await holdingRepo.findAll(userId);  // ❌ unhandled rejection
  return holdings;
};

// LEGAL
const getPortfolio = async (userId) => {
  try {
    const holdings = await holdingRepo.findAll(userId);
    return holdings;
  } catch (err) {
    logger.error('getPortfolio failed', { userId, err: err.message });
    throw new AppError('Failed to load portfolio', 500, 'DB_ERROR');
  }
};
```

---

## RULE 6: Throw Typed Errors, Never Raw Error Strings

```javascript
// ILLEGAL
throw new Error('User not found');              // ❌ raw error
res.status(404).json({ message: 'Not found' }); // ❌ inline response in service

// LEGAL
throw new NotFoundError('User');                // ✅ typed, caught by central handler
throw new ValidationError('Amount required', 'amount'); // ✅
throw new AuthError();                          // ✅
```

---

## RULE 7: Use .lean() on All Read Queries

```javascript
// ILLEGAL — returns Mongoose document with extra overhead
const user = await User.findById(id);           // ❌ 40% slower, carries Mongoose metadata

// LEGAL — returns plain JS object
const user = await User.findById(id).lean();    // ✅ faster, serializable
```

---

## RULE 8: Environment Variables — No Defaults for Secrets

```javascript
// ILLEGAL — silent failure if secret is missing
const secret = process.env.JWT_SECRET || 'fallback-secret'; // ❌ dangerous default

// LEGAL — fail loud at startup if secret missing
const secret = process.env.JWT_SECRET;
if (!secret) throw new Error('JWT_SECRET environment variable is required');
```

Place all startup validation in `server/config/validateEnv.js` and call it before app starts.

---

## RULE 9: No console.log in Any File

```javascript
// ILLEGAL
console.log('User logged in:', user.email);     // ❌ logs PII, lost in production

// LEGAL — use structured logger
logger.info('User login', { userId: user._id, timestamp: new Date() }); // ✅ no PII in log
logger.error('Stock fetch failed', { ticker, error: err.message });      // ✅
```

```javascript
// server/utils/logger.js
const winston = require('winston');
const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'production' ? 'warn' : 'debug',
  format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  transports: [new winston.transports.Console()]
});
module.exports = logger;
```

---

## RULE 10: API Response Shape Is Fixed — Never Deviate

```javascript
// ILLEGAL — inconsistent shapes break frontend
res.json(data);                           // ❌ no success wrapper
res.json({ result: data });               // ❌ wrong key
res.json({ ok: true, payload: data });    // ❌ non-standard

// LEGAL — always use the standard shape
res.status(200).json({ success: true, data });                    // ✅ single item
res.status(200).json({ success: true, data, meta: pagination });  // ✅ paginated
res.status(201).json({ success: true, data });                    // ✅ created
```

---

## RULE 11: File and Module Naming Conventions

```
Backend:
  Models:       User.model.js, Transaction.model.js     (PascalCase + .model)
  Routes:       auth.routes.js, portfolio.routes.js     (camelCase + .routes)
  Controllers:  auth.controller.js                       (camelCase + .controller)
  Services:     expense.service.js                       (camelCase + .service)
  Repositories: transaction.repository.js                (camelCase + .repository)
  Adapters:     zerodha.adapter.js                       (camelCase + .adapter)
  Middleware:   auth.middleware.js                        (camelCase + .middleware)
  Jobs:         portfolioRefresh.job.js                  (camelCase + .job)
  Validators:   expense.validator.js                     (camelCase + .validator)
  Utilities:    currency.js, date.js                     (camelCase, no suffix)
  Constants:    constants.js                             (single file)
  Errors:       errors.js                                (single file)

Frontend:
  Pages:        Dashboard/index.jsx                      (PascalCase folder + index)
  Components:   KPICard.jsx, TransactionRow.jsx          (PascalCase)
  Hooks:        usePortfolio.js, useAuth.js              (camelCase + use prefix)
  Utilities:    currency.js, date.js                     (camelCase)
  Store slices: auth.slice.js, ui.slice.js               (camelCase + .slice)
  API modules:  portfolio.api.js, expense.api.js         (camelCase + .api)
  Constants:    queryKeys.js, routes.js, categories.js   (camelCase)
```

---

## RULE 12: Imports — Order and Style

```javascript
// Backend (Node.js) — always in this order, blank line between groups:
// 1. Node built-ins
const path = require('path');
const crypto = require('crypto');

// 2. Third-party packages
const express = require('express');
const mongoose = require('mongoose');

// 3. Internal modules (absolute from server/)
const { AppError } = require('../utils/errors');
const transactionRepo = require('../repositories/transaction.repository');
const geminiService = require('../services/gemini.service');

// Frontend (React) — ESM, same group order:
import { useState, useEffect } from 'react';       // 1. React
import { useQuery } from '@tanstack/react-query';   // 2. Third-party
import { KPICard } from '../components/common';    // 3. Internal
import { formatINR } from '../utils/currency';     // 4. Utilities
```

---

## RULE 13: All Routes Must Be Documented With JSDoc

```javascript
/**
 * POST /api/expenses
 * @desc Add a new expense or income transaction
 * @access Private (JWT required)
 * @body {number} amount - Transaction amount (required)
 * @body {string} type - "expense" or "income" (required)
 * @body {string} category - Expense category (optional, AI-categorized if missing)
 * @body {string} date - ISO 8601 date string (required)
 * @returns {Transaction} Created transaction object
 */
router.post('/', auth, addTransactionRules, validate, addTransaction);
```

---

## RULE 14: Feature Flag Every New Feature

```javascript
// Any new feature added post-launch must sit behind a flag
// This allows instant disable from admin panel if something breaks

const addGmailTransaction = async (req, res, next) => {
  if (!await featureFlagService.isEnabled('gmailAutoImport')) {
    return res.status(404).json({ success: false, error: { message: 'Feature not available' } });
  }
  // ... rest of handler
};
```

---

## RULE 15: Git Commit Message Format

```
type(scope): short description

Types: feat, fix, refactor, test, docs, chore, security
Scope: auth, portfolio, expenses, stocks, ai, admin, ui

Examples:
feat(expenses): add Gmail auto-import with deduplication
fix(portfolio): correct XIRR calculation for zero-return holdings
security(auth): add rate limiting to login route
refactor(services): extract broker logic into adapter pattern
test(expenses): add unit tests for monthly summary aggregation
docs(api): add JSDoc to all expense routes
chore(deps): upgrade mongoose to 8.x
```

---

## RULE 16: No Business Logic in Mongoose Middleware

```javascript
// ILLEGAL — side effect in schema middleware (hidden, untestable)
TransactionSchema.post('save', async function() {
  await checkBudgetAlert(this.userId, this.category); // ❌ in model
});

// LEGAL — in service, via event bus (visible, testable)
const transaction = await transactionRepo.create(userId, data);
eventBus.emit('transaction.created', { userId, transaction }); // ✅
```

---

## Summary: The 5 Principles Behind All These Rules

1. **Separation of Concerns** — each file has one job
2. **Fail Loud** — never swallow errors silently, never provide insecure defaults
3. **Auditability** — every action is logged with userId, never with PII
4. **Predictability** — API response shape never surprises, naming never surprises
5. **Security by Default** — userId scoping, no raw AI data, typed errors only
