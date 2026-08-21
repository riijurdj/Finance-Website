# Low Level Design (LLD) — FinanceAI
> Every interface, pattern, contract, and data flow — implementation-ready.

---

## 1. Layered Architecture (Strict)

```
Request → Route → Middleware → Controller → Service → Repository → Model → MongoDB
                                    ↑              ↑
                               Adapter         Event Bus
                           (external APIs)   (side effects)
```

**Rules per layer:**
- **Route**: Only register handler, apply middleware. No logic.
- **Middleware**: Cross-cutting concerns only (auth, validate, rate limit).
- **Controller**: Parse request, call service, send response. No business logic.
- **Service**: All business logic. Calls repositories and adapters. No HTTP awareness.
- **Repository**: All DB queries. Returns plain JS objects (not Mongoose docs).
- **Adapter**: Wrapper for one specific external API. Translates to internal format.
- **Model**: Mongoose schema definition only. No static methods with business logic.

**Why this matters for scaling:** Each layer can be replaced independently. Switch from MongoDB to PostgreSQL → only change repositories. Switch from Yahoo Finance to NSE direct → only change one adapter.

---

## 2. Repository Pattern (Data Access Layer)

Every repository follows this interface contract:

```javascript
// server/repositories/base.repository.js
// All repositories extend this — common patterns in one place

class BaseRepository {
  constructor(Model) {
    this.Model = Model;
  }

  // Always scope to userId — this is enforced at base level
  async findAll(userId, filters = {}, options = {}) {
    const query = { userId, ...filters };
    const { page = 1, limit = 20, sort = { createdAt: -1 } } = options;
    
    const [data, total] = await Promise.all([
      this.Model.find(query)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),         // .lean() returns plain JS object, not Mongoose doc — faster
      this.Model.countDocuments(query)
    ]);
    
    return { data, total, page, totalPages: Math.ceil(total / limit) };
  }

  async findById(userId, id) {
    // userId check prevents user A from accessing user B's data by guessing IDs
    return this.Model.findOne({ _id: id, userId }).lean();
  }

  async create(userId, data) {
    const doc = await this.Model.create({ ...data, userId });
    return doc.toObject();
  }

  async updateById(userId, id, data) {
    return this.Model.findOneAndUpdate(
      { _id: id, userId },      // ownership check
      { $set: data },
      { new: true, runValidators: true }
    ).lean();
  }

  async deleteById(userId, id) {
    const result = await this.Model.findOneAndDelete({ _id: id, userId });
    return !!result;             // true if deleted, false if not found/not owned
  }
}
```

```javascript
// server/repositories/transaction.repository.js

class TransactionRepository extends BaseRepository {
  constructor() {
    super(Transaction); // Transaction is the Mongoose model
  }

  // Domain-specific query — only lives here, not in service
  async getMonthlySummary(userId, year, month) {
    return this.Model.aggregate([
      { $match: { 
          userId: new mongoose.Types.ObjectId(userId),
          date: { 
            $gte: new Date(year, month - 1, 1),
            $lt: new Date(year, month, 1)
          }
      }},
      { $group: { 
          _id: { type: '$type', category: '$category' },
          total: { $sum: '$amount' },
          count: { $sum: 1 }
      }}
    ]);
  }

  async getCashFlowByMonth(userId, months = 6) {
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);
    
    return this.Model.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(userId), date: { $gte: startDate } }},
      { $group: {
          _id: { year: { $year: '$date' }, month: { $month: '$date' }, type: '$type' },
          total: { $sum: '$amount' }
      }},
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);
  }

  // Dedup check for auto-import — prevents duplicate transactions
  async existsSimilar(userId, amount, date, description) {
    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(date);
    dayEnd.setHours(23, 59, 59, 999);

    return this.Model.exists({
      userId,
      amount,
      date: { $gte: dayStart, $lte: dayEnd },
      description: { $regex: description.slice(0, 10), $options: 'i' }
    });
  }
}

module.exports = new TransactionRepository(); // Singleton export
```

---

## 3. Service Layer (Business Logic)

Services orchestrate — they call repositories, adapters, and emit events. They never touch HTTP.

```javascript
// server/services/expense.service.js

const transactionRepo = require('../repositories/transaction.repository');
const geminiService = require('./gemini.service');
const eventBus = require('../events/eventBus');

class ExpenseService {
  
  async addTransaction(userId, data) {
    // 1. Auto-categorize if no category provided
    if (!data.category && data.description) {
      data.category = await geminiService.categorizeExpense(data.description);
    }

    // 2. Create transaction
    const transaction = await transactionRepo.create(userId, {
      ...data,
      source: data.source || 'manual'
    });

    // 3. Emit event — other parts of system can react without coupling
    eventBus.emit('transaction.created', { userId, transaction });

    return transaction;
  }

  async bulkImportFromGmail(userId, parsedTransactions) {
    const results = { created: 0, skipped: 0, failed: 0 };

    for (const tx of parsedTransactions) {
      const isDuplicate = await transactionRepo.existsSimilar(
        userId, tx.amount, tx.date, tx.description
      );
      
      if (isDuplicate) { results.skipped++; continue; }

      try {
        // Categorize in batch (cheaper: one AI call per unique description)
        tx.category = await geminiService.categorizeExpense(tx.description);
        await transactionRepo.create(userId, { ...tx, source: 'gmail_auto' });
        results.created++;
      } catch (err) {
        results.failed++;
        logger.error('Bulk import failed for tx', { tx, err: err.message });
      }
    }

    eventBus.emit('bulk.import.completed', { userId, results });
    return results;
  }

  async getMonthlyInsights(userId) {
    const summary = await transactionRepo.getMonthlySummary(
      userId, new Date().getFullYear(), new Date().getMonth() + 1
    );
    // Transform aggregation result into frontend-friendly shape
    return this.#transformSummary(summary);
  }

  // Private method (# prefix = JS private field)
  #transformSummary(rawAggregation) {
    return rawAggregation.reduce((acc, item) => {
      const { type, category } = item._id;
      if (!acc[type]) acc[type] = {};
      acc[type][category] = item.total;
      return acc;
    }, {});
  }
}

module.exports = new ExpenseService();
```

---

## 4. Adapter Pattern (External API Isolation)

Every external API gets exactly one adapter. If the API changes, only the adapter changes. Services never see raw API responses.

```javascript
// server/adapters/brokerAdapter.interface.js
// Defines the contract ALL broker adapters must follow

/**
 * @interface BrokerAdapter
 * Any new broker (Dhan, Fyers, Angel One) must implement this interface.
 * Adding a new broker = add new adapter file. Zero changes to broker.service.js.
 */
class BrokerAdapter {
  /**
   * @returns {Promise<Array<{ticker, name, quantity, avgBuyPrice, currentPrice, pnl, pnlPct}>>}
   */
  async getHoldings(accessToken) { throw new Error('Not implemented'); }
  
  /**
   * @returns {Promise<Array<{ticker, type, quantity, price, date}>>}
   */
  async getOrderHistory(accessToken) { throw new Error('Not implemented'); }
  
  /**
   * @returns {Promise<{cash, invested, total}>}
   */
  async getFundSummary(accessToken) { throw new Error('Not implemented'); }
}
```

```javascript
// server/adapters/zerodha.adapter.js

const { KiteConnect } = require('kiteconnect');

class ZerodhaAdapter extends BrokerAdapter {
  #kite;
  
  constructor() {
    super();
    this.#kite = new KiteConnect({ api_key: process.env.ZERODHA_API_KEY });
  }

  async getHoldings(accessToken) {
    this.#kite.setAccessToken(accessToken);
    const raw = await this.#kite.getHoldings();
    
    // Translate Zerodha-specific format → FinanceAI internal format
    return raw.map(h => ({
      ticker: h.tradingsymbol,
      name: h.exchange + ':' + h.tradingsymbol,
      quantity: h.quantity,
      avgBuyPrice: h.average_price,
      currentPrice: h.last_price,
      pnl: h.pnl,
      pnlPct: ((h.last_price - h.average_price) / h.average_price) * 100
    }));
  }
  
  // ... other methods
}
```

```javascript
// server/adapters/upstox.adapter.js — same interface, different implementation

class UpstoxAdapter extends BrokerAdapter {
  async getHoldings(accessToken) {
    const response = await fetch('https://api.upstox.com/v2/portfolio/long-term-holdings', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    const { data } = await response.json();
    
    // Translate Upstox format → FinanceAI internal format
    return data.map(h => ({
      ticker: h.trading_symbol,
      name: h.company_name,
      quantity: h.quantity,
      avgBuyPrice: h.average_price,
      currentPrice: h.last_price,
      pnl: (h.last_price - h.average_price) * h.quantity,
      pnlPct: h.pnl_percentage
    }));
  }
}
```

```javascript
// server/services/broker.service.js — picks the right adapter

const ADAPTERS = {
  zerodha: new ZerodhaAdapter(),
  upstox: new UpstoxAdapter(),
  angel: new AngelAdapter(),
  // Add new broker: create adapter file + add one line here
};

class BrokerService {
  async getHoldings(userId) {
    const connection = await brokerConnectionRepo.findByUserId(userId);
    if (!connection) return []; // user hasn't connected a broker
    
    const adapter = ADAPTERS[connection.broker]; // picks correct adapter
    const decryptedToken = decrypt(connection.encryptedToken);
    
    return adapter.getHoldings(decryptedToken);
  }
}
```

---

## 5. Event Bus (Decoupled Side Effects)

When a transaction is created, multiple things should happen: budget alert check, insights invalidation, dashboard cache bust. The service shouldn't know about all of them. Event bus handles it.

```javascript
// server/events/eventBus.js

const EventEmitter = require('events');
class AppEventBus extends EventEmitter {}
const eventBus = new AppEventBus();
module.exports = eventBus;

// server/events/handlers/onTransactionCreated.js
// Register handler — adding new behavior = add new handler file, touch nothing else

const eventBus = require('../eventBus');
const budgetService = require('../../services/budget.service');
const cacheService = require('../../services/cache.service');
const notificationService = require('../../services/notification.service');

eventBus.on('transaction.created', async ({ userId, transaction }) => {
  await Promise.allSettled([
    budgetService.checkAlerts(userId, transaction.category),  // check if budget exceeded
    cacheService.invalidate(`dashboard:${userId}`),           // force dashboard refresh
    cacheService.invalidate(`expenses:${userId}`),            // force expense refresh
  ]);
});

// server/events/index.js — registers all handlers on app startup

require('./handlers/onTransactionCreated');
require('./handlers/onPortfolioUpdated');
require('./handlers/onAlertTriggered');
// Adding new handler: create file + add one require here
```

---

## 6. Controller Pattern (Thin Layer)

Controllers do three things only: extract from request → call service → send response.

```javascript
// server/controllers/expense.controller.js

const expenseService = require('../services/expense.service');
const { AppError } = require('../utils/errors');

const addTransaction = async (req, res, next) => {
  try {
    const userId = req.user._id;           // set by auth middleware
    const data = req.body;                  // validated by validate middleware
    
    const transaction = await expenseService.addTransaction(userId, data);
    
    res.status(201).json({
      success: true,
      data: transaction
    });
  } catch (err) {
    next(err); // pass to central error handler — no inline error handling in controllers
  }
};

module.exports = { addTransaction };
```

---

## 7. Standardized API Response Format

Every response, every route, every error follows this shape. Frontend never guesses.

```javascript
// SUCCESS
{
  "success": true,
  "data": { ... },          // the actual payload
  "meta": {                 // optional, for paginated responses
    "page": 1,
    "limit": 20,
    "total": 143,
    "totalPages": 8
  }
}

// ERROR
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",      // machine-readable
    "message": "Amount is required", // human-readable
    "field": "amount",               // which field (for form errors)
    "statusCode": 400
  }
}
```

```javascript
// server/utils/errors.js — typed errors, not raw Error objects

class AppError extends Error {
  constructor(message, statusCode, code, field = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.field = field;
    this.isOperational = true; // vs programming errors
  }
}

class ValidationError extends AppError {
  constructor(message, field) {
    super(message, 400, 'VALIDATION_ERROR', field);
  }
}

class AuthError extends AppError {
  constructor(message = 'Unauthorized') {
    super(message, 401, 'AUTH_ERROR');
  }
}

class NotFoundError extends AppError {
  constructor(resource) {
    super(`${resource} not found`, 404, 'NOT_FOUND');
  }
}

class ForbiddenError extends AppError {
  constructor() {
    super('Access denied', 403, 'FORBIDDEN');
  }
}

// server/middleware/errorHandler.js — central error handler

const errorHandler = (err, req, res, next) => {
  if (err.isOperational) {
    // Expected errors — return clean response
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        field: err.field,
        statusCode: err.statusCode
      }
    });
  }
  
  // Unexpected errors — log fully, return generic message
  logger.error('UNEXPECTED ERROR', { err, req: req.path, user: req.user?._id });
  res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong', statusCode: 500 }
  });
};
```

---

## 8. Input Validation Pattern

Every POST/PUT route runs validation before hitting the controller.

```javascript
// server/validators/expense.validator.js

const { body } = require('express-validator');

const addTransactionRules = [
  body('amount')
    .isFloat({ min: 0.01 }).withMessage('Amount must be positive')
    .isFloat({ max: 10000000 }).withMessage('Amount exceeds limit'),
  
  body('type')
    .isIn(['expense', 'income']).withMessage('Type must be expense or income'),
  
  body('category')
    .optional()
    .isString().trim()
    .isLength({ max: 50 }).withMessage('Category too long'),
  
  body('description')
    .optional()
    .isString().trim()
    .isLength({ max: 200 }).withMessage('Description too long'),
  
  body('date')
    .isISO8601().withMessage('Invalid date format'),
];

// server/middleware/validate.middleware.js

const { validationResult } = require('express-validator');
const { ValidationError } = require('../utils/errors');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const first = errors.array()[0];
    throw new ValidationError(first.msg, first.path);
  }
  next();
};
```

---

## 9. Database Indexes (Performance at Scale)

Defined in models, critical for query performance with many users.

```javascript
// server/models/Transaction.model.js

const TransactionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['expense', 'income'], required: true },
  amount: { type: Number, required: true },
  category: String,
  description: String,
  date: { type: Date, required: true },
  source: { type: String, enum: ['manual', 'gmail_auto', 'pdf_import', 'agent'], default: 'manual' },
  isRecurring: { type: Boolean, default: false },
}, { timestamps: true });

// Compound indexes — designed for the exact queries we run
TransactionSchema.index({ userId: 1, date: -1 });           // "get my transactions sorted by date"
TransactionSchema.index({ userId: 1, category: 1, date: -1 });  // "get my food expenses"
TransactionSchema.index({ userId: 1, type: 1, date: -1 });  // "get my income"
TransactionSchema.index({ userId: 1, date: -1, amount: 1 }); // "search by amount range"
```

---

## 10. Feature Flag System (Runtime Control)

```javascript
// server/models/FeatureFlag.model.js

const FeatureFlagSchema = new mongoose.Schema({
  name: { type: String, unique: true, required: true },
  enabled: { type: Boolean, default: false },
  description: String,
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

// server/services/featureFlag.service.js

class FeatureFlagService {
  #cache = new Map(); // in-memory cache, refresh every 5 min
  #lastRefresh = 0;

  async isEnabled(flagName) {
    if (Date.now() - this.#lastRefresh > 5 * 60 * 1000) {
      await this.#refresh();
    }
    return this.#cache.get(flagName) ?? false;
  }

  async #refresh() {
    const flags = await FeatureFlag.find({}).lean();
    flags.forEach(f => this.#cache.set(f.name, f.enabled));
    this.#lastRefresh = Date.now();
  }
}

// Usage in any service — feature is checked at runtime, not build time
if (await featureFlagService.isEnabled('gmailAutoImport')) {
  await gmailService.importNewTransactions(userId);
}
```

---

## 11. Caching Strategy

```javascript
// server/services/cache.service.js
// Simple in-process cache for Phase 1. Drop-in replace with Redis for Phase 3.

class CacheService {
  #store = new Map();

  set(key, value, ttlSeconds) {
    this.#store.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000
    });
  }

  get(key) {
    const entry = this.#store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.#store.delete(key);
      return null;
    }
    return entry.value;
  }

  invalidate(key) { this.#store.delete(key); }
  
  // Pattern-based invalidation: invalidate all keys starting with "dashboard:"
  invalidatePattern(pattern) {
    for (const key of this.#store.keys()) {
      if (key.startsWith(pattern)) this.#store.delete(key);
    }
  }
}

// Cache TTLs per data type
const CACHE_TTL = {
  STOCK_PRICE: 60,          // 1 min — changes frequently
  PORTFOLIO_SUMMARY: 300,   // 5 min — less critical
  DAILY_INSIGHTS: 86400,    // 24 hrs — generated once daily
  FEATURE_FLAGS: 300,       // 5 min
  MF_NAV: 3600,             // 1 hr — updated once daily anyway
};
```

---

## 12. Frontend Architecture

```
client/src/
├── pages/                    # Route-level components (lazy loaded)
│   └── Dashboard/
│       ├── index.jsx         # Page component — layout only
│       ├── Dashboard.hooks.js # All data fetching for this page
│       └── Dashboard.test.jsx
│
├── components/
│   ├── common/               # Truly reusable (Button, Modal, Card, Skeleton)
│   ├── charts/               # Recharts wrappers (PortfolioChart, ExpenseChart)
│   ├── ai/                   # AI chat widget components
│   └── [feature]/            # Feature-specific components
│
├── hooks/
│   ├── useAuth.js            # Auth context consumer
│   ├── useFeatureFlag.js     # Check if feature is enabled
│   ├── useAIAgent.js         # AI agent interactions
│   └── use[Feature].js       # Data hooks per feature
│
├── store/
│   ├── index.js              # Redux store setup
│   └── slices/
│       ├── auth.slice.js     # Auth state (user, loading, error)
│       └── ui.slice.js       # UI state (sidebar open, theme, modals)
│
├── api/
│   ├── client.js             # Axios instance with interceptors
│   └── [feature].api.js      # API functions per feature (not direct axios calls)
│
├── utils/
│   ├── currency.js           # formatINR(), formatUSD() etc.
│   ├── date.js               # formatDate(), isMarketOpen() etc.
│   └── finance.js            # calculateXIRR(), calculateCAGR() etc.
│
└── constants/
    ├── categories.js         # Expense categories list
    ├── routes.js             # Route path constants (no magic strings)
    └── queryKeys.js          # React Query cache key constants
```

**React Query pattern — all data fetching:**
```javascript
// client/src/hooks/usePortfolio.js

const QUERY_KEYS = {
  holdings: (userId) => ['portfolio', 'holdings', userId],
  summary: (userId) => ['portfolio', 'summary', userId],
};

export const useHoldings = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: QUERY_KEYS.holdings(user._id),
    queryFn: () => portfolioAPI.getHoldings(),
    staleTime: 5 * 60 * 1000,      // 5 min before considered stale
    refetchInterval: isMarketOpen() ? 5 * 60 * 1000 : false, // stop polling after hours
    retry: 2,
    onError: (err) => toast.error('Failed to load portfolio'),
  });
};
```
