# Best Practices — FinanceAI
> How the code stays clean, extensible, and scalable from 2 users to 1 million.
> Every pattern here follows: "addition, not modification."

---

## 1. The Open/Closed Principle (The Core Rule)

**"Open for extension, closed for modification."**
When you add a feature, you add code. You do not change existing working code.

### Example: Adding a New Broker (Dhan, Fyers, etc.)

**Bad (modification):**
```javascript
// broker.service.js — you'd have to touch this every time
async function getHoldings(userId) {
  const { broker } = await getBrokerConnection(userId);
  
  if (broker === 'zerodha') {
    const kite = new KiteConnect(...);
    return await kite.getHoldings();
  } else if (broker === 'upstox') {        // ← modification
    const upstox = new UpstoxClient(...);
    return await upstox.portfolio.holdings();
  } else if (broker === 'dhan') {           // ← modification every time
    ...
  }
}
```

**Good (extension):**
```javascript
// To add Dhan: create dhan.adapter.js, add one line to ADAPTERS object. Done.
// broker.service.js never changes.

const ADAPTERS = {
  zerodha: new ZerodhaAdapter(),
  upstox:  new UpstoxAdapter(),
  dhan:    new DhanAdapter(),   // ← addition only
};

async function getHoldings(userId) {
  const { broker, token } = await getBrokerConnection(userId);
  return ADAPTERS[broker].getHoldings(decrypt(token)); // always the same line
}
```

Apply this pattern everywhere:
- New expense category → add to `EXPENSE_CATEGORIES` constant
- New stock data source → add new adapter file
- New AI tool for the agent → add to `AGENT_TOOLS` array
- New event handler → add new handler file, one require in `events/index.js`
- New admin widget → add new component, register in admin config object

---

## 2. Repository Pattern — Why and How

**Problem it solves:** If MongoDB is called directly from services, switching databases or testing becomes painful.

**The practice:**
- Services call repositories (plain function calls)
- Repositories call Mongoose (DB-specific code)
- To switch to PostgreSQL: rewrite repositories only, zero service changes

```javascript
// Service doesn't know if data comes from MongoDB, PostgreSQL, or a JSON file
class ExpenseService {
  async getMonthSummary(userId, month, year) {
    // Repository abstracts where data comes from
    return transactionRepo.getMonthlySummary(userId, year, month);
  }
}

// Today: MongoDB implementation
class TransactionRepository {
  getMonthlySummary(userId, year, month) {
    return Transaction.aggregate([...]); // MongoDB aggregation
  }
}

// Tomorrow (if scaling to PostgreSQL): only this file changes
class TransactionRepository {
  getMonthlySummary(userId, year, month) {
    return pool.query(`SELECT ... FROM transactions WHERE user_id = $1...`, [userId]);
  }
}
```

---

## 3. Strategy Pattern — Swappable Algorithms

When an algorithm might change (AI provider, categorization logic, signal strategy), wrap it in a strategy so the caller never changes.

```javascript
// server/strategies/categorization/index.js

const CATEGORIZATION_STRATEGIES = {
  gemini:   new GeminiCategorizationStrategy(),   // uses AI
  keyword:  new KeywordCategorizationStrategy(),   // fast, rule-based, no API
  hybrid:   new HybridCategorizationStrategy(),    // keyword first, AI fallback
};

// expense.service.js — never knows which strategy is running
class ExpenseService {
  constructor() {
    const strategyName = process.env.CATEGORIZATION_STRATEGY || 'hybrid';
    this.#categorizer = CATEGORIZATION_STRATEGIES[strategyName];
  }
  
  async addTransaction(userId, data) {
    if (!data.category) {
      data.category = await this.#categorizer.categorize(data.description);
    }
    // ... rest unchanged
  }
}

// To switch from Gemini to keyword categorization: change one env var
// CATEGORIZATION_STRATEGY=keyword
// Zero code changes.
```

---

## 4. Dependency Injection (Testability)

Services should receive their dependencies, not create them. This makes unit testing possible without mocking modules.

```javascript
// Hard to test — tight coupling
class PortfolioService {
  async getSummary(userId) {
    const holdings = await holdingRepo.findAll(userId);  // hardcoded dependency
    const prices = await yahooFinance.getPrice(...);     // hardcoded dependency
  }
}

// Testable — injected dependencies
class PortfolioService {
  constructor(holdingRepository, stockService) {
    this.holdingRepo = holdingRepository;
    this.stockService = stockService;
  }
  
  async getSummary(userId) {
    const holdings = await this.holdingRepo.findAll(userId);
    const prices = await this.stockService.getCurrentPrices(tickers);
    // ...
  }
}

// Production
const portfolioService = new PortfolioService(holdingRepo, stockService);

// In tests — inject mocks
const portfolioService = new PortfolioService(mockHoldingRepo, mockStockService);
// mockHoldingRepo returns predictable data → test is fast and reliable
```

---

## 5. Guard Clauses — Keep Functions Flat

Deep nesting is hard to read and debug. Return early when preconditions fail.

```javascript
// Bad — pyramid of doom
async function processGmailImport(userId, emails) {
  if (userId) {
    if (emails && emails.length > 0) {
      const connection = await getGmailConnection(userId);
      if (connection) {
        if (connection.isValid) {
          // actual work starts here, at level 4 of nesting
        }
      }
    }
  }
}

// Good — flat and readable
async function processGmailImport(userId, emails) {
  if (!userId) throw new ValidationError('userId required');
  if (!emails?.length) return { created: 0, message: 'No emails to process' };
  
  const connection = await getGmailConnection(userId);
  if (!connection) throw new AppError('Gmail not connected', 400, 'GMAIL_NOT_CONNECTED');
  if (!connection.isValid) throw new AppError('Gmail token expired', 401, 'TOKEN_EXPIRED');
  
  // actual work — at level 0 nesting, easy to read
  return bulkProcess(emails, userId);
}
```

---

## 6. Constants Over Strings — Everywhere

```javascript
// server/config/constants.js — single source of truth for all magic values

const EXPENSE_CATEGORIES = Object.freeze([
  'Food & Dining', 'Transport', 'Shopping', 'Entertainment',
  'Health', 'Utilities', 'Rent', 'Education', 'Investment', 'Other'
]);

const TRANSACTION_SOURCES = Object.freeze({
  MANUAL:      'manual',
  GMAIL_AUTO:  'gmail_auto',
  PDF_IMPORT:  'pdf_import',
  AGENT:       'agent',
  BROKER_SYNC: 'broker_sync',
});

const SIGNAL_TYPES = Object.freeze({
  BUY: 'BUY', SELL: 'SELL', HOLD: 'HOLD'
});

const BROKER_NAMES = Object.freeze({
  ZERODHA: 'zerodha',
  UPSTOX:  'upstox',
  ANGEL:   'angel',
  ICICI:   'icici',
});

// Frontend — route constants (never hardcode route strings in JSX)
// client/src/constants/routes.js
const ROUTES = Object.freeze({
  HOME:       '/',
  DASHBOARD:  '/dashboard',
  PORTFOLIO:  '/portfolio',
  EXPENSES:   '/expenses',
  TRADING:    '/trading',
  AI_ADVISOR: '/ai-advisor',
  SETTINGS:   '/settings',
  ADMIN:      '/admin',
});
```

---

## 7. Modular Frontend Components

Every component should do one thing. If a component has more than one concern, split it.

```javascript
// Too many concerns in one component
function PortfolioPage() {
  const [holdings, setHoldings] = useState([]);
  const [prices, setPrices] = useState({});
  const [summary, setSummary] = useState({});
  
  useEffect(() => { fetchHoldings().then(setHoldings); }, []);
  useEffect(() => { fetchPrices().then(setPrices); }, [holdings]);
  // + rendering logic for table, charts, modal, summary...
  // 400 lines of mixed concerns
}

// Separated concerns — each component/hook does one thing
function PortfolioPage() {
  return (
    <PageLayout>
      <PortfolioSummaryBar />        // its own data fetching
      <HoldingsTable />              // its own data fetching + sorting/filtering
      <AllocationCharts />           // its own data fetching
      <AIAnalysisPanel />            // its own data fetching
    </PageLayout>
  );
}
// Each child fetches its own data via React Query — cache handles deduplication
```

---

## 8. API Client Pattern — No Direct Axios in Components

```javascript
// ILLEGAL — axios directly in a component or hook
const fetchHoldings = async () => {
  const { data } = await axios.get('/api/portfolio', {
    headers: { Authorization: `Bearer ${token}` }
  });
  return data.data;
};

// LEGAL — use the API module layer
// client/src/api/portfolio.api.js
import client from './client'; // configured axios instance with interceptors

export const portfolioAPI = {
  getHoldings: ()           => client.get('/portfolio').then(r => r.data.data),
  addHolding: (data)        => client.post('/portfolio', data).then(r => r.data.data),
  deleteholding: (id)       => client.delete(`/portfolio/${id}`).then(r => r.data),
  getSummary: ()            => client.get('/portfolio/summary').then(r => r.data.data),
};

// client/src/api/client.js — one place to handle auth, errors, base URL
import axios from 'axios';

const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  withCredentials: true,   // sends httpOnly cookies automatically
});

// Intercept 401 → try refresh → retry request → if fails → logout
client.interceptors.response.use(
  res => res,
  async (err) => {
    if (err.response?.status === 401 && !err.config._retry) {
      err.config._retry = true;
      await client.post('/auth/refresh');
      return client(err.config);
    }
    return Promise.reject(err);
  }
);
```

---

## 9. Extensible Job Scheduler

Adding a new background job = add one file + one line registration. Never touch the scheduler.

```javascript
// server/jobs/scheduler.js — registration only, no job logic

const jobs = [
  require('./portfolioRefresh.job'),
  require('./mfNavUpdate.job'),
  require('./signalGeneration.job'),
  require('./dailyInsights.job'),
  require('./gmailImport.job'),
  // Adding new job: create file + add one require here ← addition only
];

jobs.forEach(job => job.register());  // each job self-registers its own cron

// server/jobs/portfolioRefresh.job.js — self-contained

const cron = require('node-cron');

module.exports = {
  register() {
    cron.schedule('*/5 9-15 * * 1-5', this.run, { timezone: 'Asia/Kolkata' });
    logger.info('Job registered: portfolioRefresh');
  },
  async run() {
    try {
      const users = await userRepo.findAllWithBrokerConnected();
      await Promise.allSettled(users.map(u => brokerService.syncPortfolio(u._id)));
    } catch (err) {
      logger.error('portfolioRefresh job failed', { err: err.message });
    }
  }
};
```

---

## 10. Error Boundaries (Frontend)

Wrap every page in an error boundary so one broken component doesn't crash the whole app.

```jsx
// client/src/components/common/ErrorBoundary.jsx

class ErrorBoundary extends React.Component {
  state = { hasError: false, error: null };
  
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  
  componentDidCatch(error, info) {
    logger.error('Component error', { error: error.message, component: info.componentStack });
  }
  
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-red-50 rounded-lg">
          <p className="text-red-700">Something went wrong loading this section.</p>
          <button onClick={() => this.setState({ hasError: false })}>Retry</button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Usage — wrap each page section independently
<ErrorBoundary><PortfolioSummaryBar /></ErrorBoundary>
<ErrorBoundary><HoldingsTable /></ErrorBoundary>
// If HoldingsTable crashes, only that section shows error — rest of page works fine
```

---

## 11. Environment-Aware Configuration

```javascript
// server/config/database.js — no scattered env var reads

const DB_CONFIG = {
  development: {
    uri: process.env.MONGODB_URI,
    options: { maxPoolSize: 5 }
  },
  production: {
    uri: process.env.MONGODB_URI,
    options: { maxPoolSize: 50, serverSelectionTimeoutMS: 5000 }
  },
  test: {
    uri: process.env.MONGODB_TEST_URI || 'mongodb://localhost/financeai_test',
    options: { maxPoolSize: 2 }
  }
};

module.exports = DB_CONFIG[process.env.NODE_ENV || 'development'];
```

---

## 12. Testing Strategy

**What to test:**

| Layer | Test Type | What to Cover |
|---|---|---|
| Repository | Integration test | Queries return correct data, userId scoping works |
| Service | Unit test | Business logic, correct calls to mocked repos |
| Controller | Integration test | Request → correct service call → correct response shape |
| Route | End-to-end test | Auth middleware, validation, full request lifecycle |
| Frontend hooks | Unit test | Data transformation, loading/error states |
| Frontend components | Snapshot test | UI doesn't break unexpectedly |

```javascript
// Example: service unit test
describe('ExpenseService.addTransaction', () => {
  it('auto-categorizes when category is missing', async () => {
    const mockRepo = { create: jest.fn().mockResolvedValue({ id: '1', category: 'Food & Dining' }) };
    const mockGemini = { categorizeExpense: jest.fn().mockResolvedValue('Food & Dining') };
    
    const service = new ExpenseService(mockRepo, mockGemini);
    await service.addTransaction('userId123', { amount: 450, description: 'Zomato order' });
    
    expect(mockGemini.categorizeExpense).toHaveBeenCalledWith('Zomato order');
    expect(mockRepo.create).toHaveBeenCalledWith('userId123', 
      expect.objectContaining({ category: 'Food & Dining' })
    );
  });

  it('skips AI categorization if category is provided', async () => {
    const mockGemini = { categorizeExpense: jest.fn() };
    const service = new ExpenseService(mockRepo, mockGemini);
    
    await service.addTransaction('userId123', { amount: 450, category: 'Shopping' });
    
    expect(mockGemini.categorizeExpense).not.toHaveBeenCalled(); // ← key assertion
  });
});
```

---

## 13. SOLID Applied to This Codebase

| Principle | How It Applies |
|---|---|
| **S**ingle Responsibility | One file, one job. Routes register. Controllers parse. Services compute. Repos query. |
| **O**pen/Closed | Add broker → add adapter file. Add job → add job file. Never edit existing working code. |
| **L**iskov Substitution | All broker adapters implement the same interface → swap without changing service code. |
| **I**nterface Segregation | ExpenseService doesn't need to know about stock prices. PortfolioService doesn't need expense data. |
| **D**ependency Inversion | Services receive repositories/adapters via injection → swappable, testable. |

---

## 14. What to Add to CLAUDE.md for Each New Feature

When Claude Code builds a new feature, always add to `CLAUDE.md`:

```markdown
## [Feature Name] — Added [Date]

Files:
- server/routes/[feature].routes.js
- server/controllers/[feature].controller.js
- server/services/[feature].service.js
- server/repositories/[feature].repository.js

Feature flag: [flagName] (currently [enabled/disabled])

Special rules:
- [Any non-obvious constraint specific to this feature]
- [Security consideration if any]

Pattern reference: [which existing module this follows]
```

This keeps CLAUDE.md as a living document that new sessions can rely on.

---

## 15. Simplicity — The Most Important Practice

> "Any fool can write code that a computer can understand. Good programmers write code that humans can understand." — Martin Fowler

Complexity is the enemy of maintainability. Every time you add complexity, you add future bugs, future confusion, and future cost.

### The Complexity Rule: One Function, One Job, ≤ 20 Lines

If a function is doing more than one thing, or is longer than ~20 lines, break it up.

```javascript
// BAD — one function doing everything (untestable, unmaintainable)
async function processPortfolio(userId) {
  const holdings = await Holding.find({ userId });
  const tickers = holdings.map(h => h.ticker);
  const prices = {};
  for (const ticker of tickers) {
    try {
      const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${ticker}`);
      const data = await res.json();
      prices[ticker] = data.chart.result[0].meta.regularMarketPrice;
    } catch(e) { prices[ticker] = 0; }
  }
  let invested = 0, current = 0;
  for (const h of holdings) {
    invested += h.quantity * h.avgBuyPrice;
    current  += h.quantity * (prices[h.ticker] || 0);
  }
  const pnl = current - invested;
  const pnlPct = invested > 0 ? (pnl / invested) * 100 : 0;
  const summary = { invested, current, pnl, pnlPct };
  const insights = await gemini.analyze(JSON.stringify(summary));
  return { holdings, prices, summary, insights };
}

// GOOD — each function has one job, named clearly, easy to test individually
async function processPortfolio(userId) {
  const holdings  = await holdingRepo.findAll(userId);
  const prices    = await stockService.getPricesForHoldings(holdings);
  const summary   = calculatePortfolioSummary(holdings, prices);
  const insights  = await geminiService.analyzePortfolio(summary);
  return { holdings, prices, summary, insights };
}

// Each sub-function is independently testable and readable:
function calculatePortfolioSummary(holdings, prices) {
  const invested = sumInvested(holdings);
  const current  = sumCurrentValue(holdings, prices);
  return buildSummaryObject(invested, current);
}

function sumInvested(holdings) {
  return holdings.reduce((sum, h) => sum + h.quantity * h.avgBuyPrice, 0);
}

function sumCurrentValue(holdings, prices) {
  return holdings.reduce((sum, h) => sum + h.quantity * (prices[h.ticker] ?? 0), 0);
}

function buildSummaryObject(invested, current) {
  const pnl    = current - invested;
  const pnlPct = invested > 0 ? (pnl / invested) * 100 : 0;
  return { invested, current, pnl, pnlPct };
}
```

### Simple Naming — Code Should Read Like English

```javascript
// BAD — abbreviations, unclear intent
const r = await txRepo.find(uid, { tp: 'exp' });
const ttl = r.reduce((s, x) => s + x.amt, 0);

// GOOD — reads like a sentence
const expenses      = await transactionRepo.findAll(userId, { type: 'expense' });
const totalExpenses = expenses.reduce((sum, tx) => sum + tx.amount, 0);
```

### No Premature Optimization

Write the simple version first. Optimize only when you have a measured performance problem.

```javascript
// Premature optimization — complex, hard to read, saves ~0.1ms
const total = holdings.reduce((acc, { quantity, avgBuyPrice }) =>
  acc + quantity * avgBuyPrice, 0);

// Simple first — clear, fast enough for 2-5 users
let totalInvested = 0;
for (const holding of holdings) {
  totalInvested += holding.quantity * holding.avgBuyPrice;
}
// If this ever becomes a bottleneck (it won't for years), optimize then.
```

---

## 16. Industrial-Grade Logging System

In production applications, `console.log` is useless. You need structured, persistent, searchable logs — exactly like how enterprise/industrial applications handle it.

### Log Levels and When to Use Each

| Level | Use For | Example |
|---|---|---|
| `error` | Unexpected failures, exceptions, data loss risk | DB connection failed, API crash |
| `warn` | Expected but notable issues, degraded state | Stock API returning cached data, rate limit approaching |
| `info` | Important business events, state changes | User logged in, transaction created, job completed |
| `debug` | Developer detail, request tracing | Function called with params, step-by-step flow |
| `http` | Every incoming request/response | Automatic via morgan middleware |

### Logger Setup (Winston — Industrial Grade)

```javascript
// server/utils/logger.js

const winston = require('winston');
const path    = require('path');
const fs      = require('fs');

// Ensure logs directory exists
const logsDir = path.join(__dirname, '../../logs');
if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),

  // Structured JSON format — parseable by log analysis tools
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),   // include stack trace on errors
    winston.format.json()
  ),

  // Default metadata added to every log entry
  defaultMeta: {
    service: 'financeai-api',
    environment: process.env.NODE_ENV
  },

  transports: [
    // Console — for local dev (human-readable format)
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message, ...meta }) =>
          `${timestamp} [${level}]: ${message} ${Object.keys(meta).length ? JSON.stringify(meta) : ''}`
        )
      )
    }),

    // File: all logs (info and above)
    new winston.transports.File({
      filename: path.join(logsDir, 'app.log'),
      maxsize: 10 * 1024 * 1024,    // 10MB per file
      maxFiles: 10,                   // keep last 10 files
      tailable: true
    }),

    // File: errors only — separate file, easier to monitor
    new winston.transports.File({
      filename: path.join(logsDir, 'error.log'),
      level: 'error',
      maxsize: 10 * 1024 * 1024,
      maxFiles: 30,                   // keep more error files — critical for debugging
      tailable: true
    }),
  ]
});

module.exports = logger;
```

### Log File Structure

```
server/
└── logs/
    ├── app.log          ← All logs (info, warn, error)
    ├── app.log.1        ← Rotated previous file
    ├── app.log.2        ← ...
    ├── error.log        ← Errors only — watch this file
    └── error.log.1      ← Rotated error log
```

### What Every Log Entry Must Contain

```javascript
// WRONG — not enough context to debug in production
logger.error('Something failed');
logger.info('User logged in');

// RIGHT — structured, searchable, contextual
logger.error('Gmail import failed', {
  userId:    userId,          // who was affected
  operation: 'gmailImport',  // what was happening
  error:     err.message,    // what went wrong
  stack:     err.stack,      // where in code
  emailCount: emails.length  // what data was involved
});

logger.info('Transaction created', {
  userId:      userId,
  transactionId: tx._id,
  amount:      tx.amount,
  category:    tx.category,
  source:      tx.source        // manual / gmail_auto / pdf_import
  // NOTE: never log sensitive values — no account numbers, no passwords, no tokens
});

logger.warn('Stock API rate limit approaching', {
  api:           'twelveData',
  usedToday:     480,
  dailyLimit:    800,
  ticker:        ticker
});

logger.debug('Gemini categorization called', {
  description: description.slice(0, 30), // truncate, don't log full user text
  tokenEstimate: Math.ceil(description.length / 4)
});
```

### Request Logging (Automatic via Morgan)

```javascript
// server/app.js — logs every HTTP request automatically

const morgan  = require('morgan');
const logger  = require('./utils/logger');

// Create a write stream that pipes morgan into winston
const morganStream = {
  write: (message) => logger.http(message.trim())
};

// Log format: METHOD URL STATUS RESPONSE_TIME
app.use(morgan(':method :url :status :response-time ms - :res[content-length]', {
  stream: morganStream,
  skip: (req) => req.url === '/health' // don't log health check spam
}));
```

### Log Rotation and Retention Policy

```
app.log    → Max 10MB per file, keep 10 files   = 100MB max for general logs
error.log  → Max 10MB per file, keep 30 files   = 300MB max for error logs

On Render/Railway free tier: logs are kept in the container's ephemeral storage.
For production: pipe logs to a free external service (see below).
```

### Free Log Monitoring Options

| Service | Free Tier | Best For |
|---|---|---|
| **Logtail (BetterStack)** | 1GB/month, 3-day retention | Best UX, real-time tail |
| **Papertrail** | 50MB/day, 48-hr search | Easy setup, good search |
| **Datadog** | 5GB/day, 3-day retention | Powerful but complex |
| **Self: write to file** | Unlimited | Good enough for 2-5 users |

For Phase 1 (2-5 users): writing to file is sufficient. Add Logtail when you scale.

### Job and Automation Logging Pattern

Background jobs must log start, completion, and any failures — this is how you know if automation is working.

```javascript
// server/jobs/gmailImport.job.js

async function run() {
  logger.info('Job started: gmailImport');
  const startTime = Date.now();
  let processed = 0, failed = 0;

  try {
    const users = await userRepo.findAllWithGmailConnected();
    logger.debug('gmailImport: users to process', { count: users.length });

    for (const user of users) {
      try {
        const result = await gmailService.importNewTransactions(user._id);
        processed += result.created;
        logger.info('gmailImport: user processed', {
          userId:  user._id,
          created: result.created,
          skipped: result.skipped
        });
      } catch (err) {
        failed++;
        logger.error('gmailImport: user failed', {
          userId: user._id,
          error:  err.message
        });
        // continue to next user — one failure doesn't stop others
      }
    }

    logger.info('Job completed: gmailImport', {
      duration:  `${Date.now() - startTime}ms`,
      processed,
      failed,
      users:     users.length
    });

  } catch (err) {
    logger.error('Job crashed: gmailImport', {
      error: err.message,
      stack: err.stack
    });
  }
}
```

### What to NEVER Log

```javascript
// NEVER log these — security and privacy violation:
logger.info('User password', { password: user.password });         // ❌ plaintext password
logger.info('JWT token', { token: accessToken });                  // ❌ live token
logger.info('Broker token', { token: decryptedBrokerToken });      // ❌ financial credential
logger.info('Transaction detail', { accountNumber: '1234567890' }); // ❌ PII
logger.info('Gmail token', { refresh_token: gmailToken });          // ❌ OAuth token

// SAFE to log:
logger.info('User action', { userId: user._id });   // ✅ ID only, not name/email
logger.info('Broker sync', { broker: 'zerodha' });  // ✅ which broker, not credentials
logger.info('Token refreshed', { success: true });  // ✅ outcome, not the token itself
```

### Monitoring Health Check Endpoint

```javascript
// server/routes/health.routes.js
// Used by Render/Railway to check if server is alive
// Also useful for manual monitoring

router.get('/health', async (req, res) => {
  const checks = {
    server:   'ok',
    database: 'checking',
    uptime:   process.uptime(),
    memory:   process.memoryUsage().heapUsed / 1024 / 1024, // MB
    timestamp: new Date().toISOString()
  };

  try {
    await mongoose.connection.db.admin().ping();
    checks.database = 'ok';
    res.status(200).json({ status: 'healthy', checks });
  } catch (err) {
    checks.database = 'error';
    logger.error('Health check: DB ping failed', { error: err.message });
    res.status(503).json({ status: 'degraded', checks });
  }
});
```

---

## Summary: The 7 Properties of FinanceAI Code

Every function, every file, every PR must satisfy all 7:

| Property | How to Achieve It |
|---|---|
| **Simple** | One function = one job. Name things clearly. No clever tricks. |
| **Optimized** | Use indexes, `.lean()`, React Query cache, smart polling. Measure before optimizing. |
| **Not Complex** | Break anything > 20 lines into smaller named functions. Guard clauses over nesting. |
| **Secure** | userId scoping always. No raw data to AI. Typed errors. Input validation. Secrets in env. |
| **Stable** | Try/catch everywhere. Fallbacks for every external API. Feature flags for safe rollout. |
| **Bug-Free** | Unit tests for services. Integration tests for routes. Typed errors prevent silent failures. |
| **Maintainable** | Layers separated. Constants not strings. Adapters not hardcoded. CLAUDE.md updated per feature. |
| **Observable** | Structured logs for every important event. Error log file always clean = system is healthy. |
