# Architect Decisions — FinanceAI
> All open questions answered from a solution architect perspective.
> Non-generalized — every decision is specific to this product, this scale, this team.

---

## Decision 1: API Versioning — `/api/v1/` from Day 1

**Question:** Should routes be `/api/expenses` or `/api/v1/expenses`?

**Decision: `/api/v1/` from Day 1.**

**Rationale:**
This is a finance product with a monetization roadmap. The moment you open this to paying users or build a mobile companion app, you have external consumers of your API. If you release `/api/expenses` today and later need to change the response shape (e.g., add pagination, change field names, restructure portfolio summary), you break every client — mobile app, n8n automations, any third-party integration.

Adding `/v1/` costs 3 characters in every URL and 5 minutes of config. The alternative is a painful migration later when real users depend on your API contract.

When you ship features that change the contract significantly (e.g., opening to multiple users, adding subscription tiers), you release `/api/v2/` endpoints and deprecate v1 gracefully over 3 months.

**Implementation:**
```javascript
// server/app.js
const v1Router = require('./routes/v1');
app.use('/api/v1', v1Router);
// Future: app.use('/api/v2', v2Router);

// server/routes/v1/index.js
router.use('/auth',      require('./auth.routes'));
router.use('/portfolio', require('./portfolio.routes'));
router.use('/expenses',  require('./expenses.routes'));
router.use('/stocks',    require('./stocks.routes'));
router.use('/ai',        require('./ai.routes'));
router.use('/signals',   require('./signals.routes'));
router.use('/upload',    require('./upload.routes'));
router.use('/admin',     require('./admin.routes'));
router.use('/notifications', require('./notifications.routes'));
router.use('/health',    require('./health.routes'));
```

---

## Decision 2: WebSocket vs Polling — Polling Wins for Now

**Question:** Should real-time dashboard updates use WebSocket or React Query polling?

**Decision: React Query polling. WebSocket deferred to Phase 3.**

**Rationale:**
The core argument for WebSocket is "real-time push." But analyze what "real-time" means for this specific product:

- Stock data: 15-minute delayed from Yahoo Finance. There is no sub-minute event to push. Pushing every 5 minutes is indistinguishable from polling every 5 minutes for the user.
- Expense data: Changes only when a Gmail import runs (every 30 min via n8n) or user manually adds. No millisecond-level events.
- Price alerts: Could benefit from WebSocket push. But with 2-5 users, polling every 60s costs ~5 requests/min total — trivial.

WebSocket would add: persistent connection management, reconnection logic, a Redis pub/sub layer (for multi-server scaling), and ~40% more backend code for zero perceptible UX improvement given 15-min delayed data.

**React Query polling strategy:**
```javascript
// client/src/hooks/useMarketData.js

const POLL_INTERVALS = {
  WATCHLIST:    60 * 1000,          // 1 min — user is actively watching
  PORTFOLIO:    5 * 60 * 1000,      // 5 min — dashboard cards
  SIGNALS:      15 * 60 * 1000,     // 15 min — signal regeneration
  NOTIFICATIONS: 60 * 1000,         // 1 min — price alerts
  AFTER_HOURS:  false,              // stop polling — market closed, prices static
};

const isMarketOpen = () => {
  const now = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const time = new Date(now);
  const hours = time.getHours(), mins = time.getMinutes();
  const day = time.getDay();
  const inHours = hours > 9 || (hours === 9 && mins >= 15);
  const inClose  = hours < 15 || (hours === 15 && mins <= 30);
  return day >= 1 && day <= 5 && inHours && inClose;
};

// Portfolio hook — stops polling after market hours
export const usePortfolioSummary = () => useQuery({
  queryKey: QUERY_KEYS.portfolioSummary,
  queryFn:  portfolioAPI.getSummary,
  staleTime: POLL_INTERVALS.PORTFOLIO,
  refetchInterval: isMarketOpen() ? POLL_INTERVALS.PORTFOLIO : POLL_INTERVALS.AFTER_HOURS,
  refetchOnWindowFocus: true,  // refresh when user tabs back in
});
```

**When to add WebSocket (Phase 3 trigger):** When you integrate Zerodha Kite WebSocket (which streams tick-by-tick data for users who have live market access). At that point, you already have a WebSocket from the broker — you pass it through to the frontend. Architecture supports this addition without modification.

---

## Decision 3: Stock Ticker Format Standard — NSE First

**Question:** What format for Indian stock tickers throughout the codebase?

**Decision: NSE format (`RELIANCE.NS`) as primary. BSE (`.BO`) as explicit override.**

**Rationale:**
- NSE has higher liquidity and volume for most Indian stocks — more reliable price data
- Yahoo Finance (`yahoo-finance2` npm) uses `.NS` for NSE and `.BO` for BSE natively
- ICICI Breeze API uses its own format — the adapter translates to `.NS`
- Zerodha uses `NSE:RELIANCE` format — the adapter translates to `RELIANCE.NS`
- 95% of Indian retail investors trade on NSE. BSE is the exception, not the rule.

**Standard:**
```javascript
// server/config/constants.js

const EXCHANGES = Object.freeze({
  NSE: 'NSE',
  BSE: 'BSE',
});

const TICKER_SUFFIX = Object.freeze({
  NSE: '.NS',  // Yahoo Finance format
  BSE: '.BO',
});

// Utility: normalize any format to Yahoo Finance format
function normalizeToYahooTicker(ticker, exchange = 'NSE') {
  // Already in Yahoo format
  if (ticker.endsWith('.NS') || ticker.endsWith('.BO')) return ticker;
  // Zerodha format: "NSE:RELIANCE" → "RELIANCE.NS"
  if (ticker.includes(':')) {
    const [exch, sym] = ticker.split(':');
    return `${sym}${TICKER_SUFFIX[exch]}`;
  }
  // Plain symbol: "RELIANCE" → "RELIANCE.NS"
  return `${ticker}${TICKER_SUFFIX[exchange]}`;
}

// Special tickers for indices
const INDEX_TICKERS = Object.freeze({
  NIFTY50:  '^NSEI',
  SENSEX:   '^BSESN',
  NIFTYIT:  '^CNXIT',
  BANKNIFTY: '^NSEBANK',
});
```

**Database storage:** Always store in Yahoo Finance format (`RELIANCE.NS`). Never store exchange-specific formats. Adapters translate on read.

---

## Decision 4: Frontend Error UX — Taxonomy by Error Type

**Question:** What happens on the frontend when an API call fails? Toast? Inline? Retry?

**Decision: Error type determines UI treatment. Defined below as a standard.**

**Rationale:**
Inconsistent error handling is one of the top causes of poor UX in finance apps. A user who gets a silent failure on an expense addition has lost data and doesn't know it. A user who gets a toast for a validation error is confused — that should be inline under the field. The taxonomy below matches user mental models.

```javascript
// client/src/utils/errorHandler.js

export const ERROR_TREATMENTS = {
  // Network / Server unreachable
  NETWORK_ERROR: {
    ui:      'toast',
    type:    'error',
    message: 'Connection issue. Please check your internet.',
    retry:   true,
    duration: 6000,
  },

  // Validation — field-level
  VALIDATION_ERROR: {
    ui:      'inline',  // shown under the specific form field
    type:    'error',
    // message comes from API response (field-specific)
  },

  // Auth expired — transparent to user
  AUTH_ERROR: {
    ui:      'redirect',
    target:  ROUTES.LOGIN,
    message: 'Session expired. Please log in again.',
  },

  // Resource not found (stale link, deleted data)
  NOT_FOUND: {
    ui:      'empty-state',
    message: 'This item no longer exists.',
  },

  // Rate limit on AI
  AI_QUOTA_EXCEEDED: {
    ui:      'inline-banner',
    type:    'warning',
    message: 'Daily AI limit reached (30 queries). Resets at midnight IST.',
    dismissible: true,
  },

  // External API down (stocks, Gmail, broker)
  EXTERNAL_API_DOWN: {
    ui:      'stale-data-badge',  // show data with "Last updated X ago" badge
    fallback: 'cached',
    // No disruptive toast — user sees data, knows it might be stale
  },

  // Gemini unavailable
  AI_UNAVAILABLE: {
    ui:      'inline-banner',
    type:    'warning',
    message: 'AI features are temporarily unavailable. Other features work normally.',
    dismissible: true,
  },

  // Successful but with warnings (partial import)
  PARTIAL_SUCCESS: {
    ui:      'toast',
    type:    'warning',
    message: '127 of 143 transactions imported. 16 were duplicates (skipped).',
    duration: 8000,
  },

  // Generic server error
  INTERNAL_ERROR: {
    ui:      'toast',
    type:    'error',
    message: 'Something went wrong. We\'ve been notified.',
    retry:   true,
    duration: 5000,
  },
};

// Usage in React Query
const handleQueryError = (error) => {
  const code = error.response?.data?.error?.code || 'INTERNAL_ERROR';
  const treatment = ERROR_TREATMENTS[code] || ERROR_TREATMENTS.INTERNAL_ERROR;

  if (treatment.ui === 'toast') toast[treatment.type](treatment.message, { duration: treatment.duration });
  if (treatment.ui === 'redirect') navigate(treatment.target);
  // inline and stale-data handled by individual components
};
```

---

## Decision 5: Notification System — DB-Backed, Poll-Based

**Question:** Where do alerts appear? How are they stored and delivered?

**Decision: MongoDB-stored notifications, polled every 60s, displayed in bell icon dropdown.**

**Rationale:**
Browser push notifications require service workers and explicit user permission — fine for Phase 2. For 2-5 users right now, a bell icon that shows unread count (polled every 60s) is zero infrastructure overhead and covers 100% of the use case. Users of finance apps open the app to check — they don't need push notifications until the app has proven its value.

**MongoDB Model:**
```javascript
// server/models/Notification.model.js

const NotificationSchema = new mongoose.Schema({
  userId:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type:      { type: String, enum: ['BUDGET_ALERT', 'PRICE_ALERT', 'AI_INSIGHT', 'IMPORT_COMPLETE', 'SYSTEM'], required: true },
  title:     { type: String, required: true, maxlength: 80 },
  body:      { type: String, required: true, maxlength: 200 },
  isRead:    { type: Boolean, default: false },
  actionUrl: { type: String },  // e.g., '/expenses/budgets' for budget alert
  metadata:  { type: mongoose.Schema.Types.Mixed }, // { ticker, amount, category } etc.
}, { timestamps: true });

NotificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
NotificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 }); // auto-delete after 30 days
```

**API:**
```
GET  /api/v1/notifications?page=1&limit=20   → paginated notifications
GET  /api/v1/notifications/unread-count      → { count: 3 } — polled every 60s
PUT  /api/v1/notifications/:id/read          → mark one read
PUT  /api/v1/notifications/read-all          → mark all read
```

**Frontend: Bell icon in header**
```jsx
// Unread count badge — React Query polls every 60s
const { data } = useQuery({
  queryKey: QUERY_KEYS.notificationCount,
  queryFn:  notificationAPI.getUnreadCount,
  refetchInterval: 60 * 1000,
});

// Click → slide-down panel with last 10 notifications, "View all" link
```

**Phase 2 upgrade:** Add browser push notifications via service worker. The DB model doesn't change — you just add a push delivery channel alongside the existing polling.

---

## Decision 6: Broker OAuth Callback URLs

**Question:** What URL pattern for broker OAuth callbacks? What routes to register in broker portals?

**Decision: Standardized pattern across all brokers.**

**Callback URL Pattern:**
```
Production: https://api.financeai.com/api/v1/auth/broker/:broker/callback
Local dev:  http://localhost:5000/api/v1/auth/broker/:broker/callback
```

**Register These URLs in Each Broker's Developer Portal:**

| Broker | Developer Portal | Callback URL to Register |
|---|---|---|
| Zerodha | https://kite.trade/connect/developer | `https://api.financeai.com/api/v1/auth/broker/zerodha/callback` |
| Upstox | https://developer.upstox.com | `https://api.financeai.com/api/v1/auth/broker/upstox/callback` |
| Angel One | https://smartapi.angelbroking.com | `https://api.financeai.com/api/v1/auth/broker/angel/callback` |
| ICICI Breeze | https://api.icicidirect.com | `https://api.financeai.com/api/v1/auth/broker/icici/callback` |

**Routes:**
```javascript
// server/routes/v1/auth.routes.js

// Initiate broker connection (redirects user to broker login)
router.get('/broker/:broker/connect', auth, brokerController.initiateOAuth);

// Handle OAuth callback from broker
router.get('/broker/:broker/callback', auth, brokerController.handleCallback);

// Disconnect broker
router.delete('/broker/:broker', auth, brokerController.disconnect);

// Get connection status
router.get('/broker/status', auth, brokerController.getStatus);
```

**State parameter** (CSRF protection for OAuth):
```javascript
// Before redirecting to broker
const state = crypto.randomBytes(16).toString('hex');
await redis.set(`oauth_state:${userId}`, state, 'EX', 600); // 10 min TTL
// Redirect to broker with state param

// On callback
const storedState = await redis.get(`oauth_state:${userId}`);
if (req.query.state !== storedState) throw new AuthError('OAuth state mismatch');
await redis.del(`oauth_state:${userId}`);
```

---

## Decision 7: Onboarding Wizard — 3 Steps, Skippable, Resumable

**Question:** How does the onboarding flow work? Skip logic? Failed OAuth mid-flow?

**Decision: 3-step wizard, each step independently skippable, progress saved in DB.**

**User model addition:**
```javascript
onboarding: {
  completed:    { type: Boolean, default: false },
  currentStep:  { type: Number, default: 0 },  // 0=not started, 1,2,3=step, 4=done
  brokerConnected: { type: Boolean, default: false },
  gmailConnected:  { type: Boolean, default: false },
  profileSetup:    { type: Boolean, default: false },
}
```

**Steps:**
```
Step 1: Connect Broker (for investment tracking)
  - Cards: Zerodha | Upstox | Angel One | ICICI | "Skip for now"
  - Click broker → OAuth flow → on return → mark brokerConnected=true → next step
  - Skip → brokerConnected stays false → continue
  - If OAuth fails → toast "Connection failed. Try again or skip." → stays on step 1

Step 2: Connect Gmail (for auto expense import)
  - One button: "Connect Gmail" → Google OAuth → on return → gmailConnected=true → next step
  - Skip → gmailConnected stays false → continue
  - "What data is accessed?" → info tooltip

Step 3: Set Monthly Income
  - Single number input: "What is your monthly income?" (INR)
  - Optional: quick budget setup (food/transport/entertainment)
  - "Set up later" → skip
  - Submit → profileSetup=true → onboarding.completed=true → redirect to dashboard

Post-onboarding banner (if skipped any step):
  - "Complete your setup for full features →" with links to skipped steps in Settings
```

**Route:**
```javascript
// Middleware: check if onboarding complete
const checkOnboarding = async (req, res, next) => {
  if (!req.user.onboarding.completed) {
    // Only allow onboarding + auth routes — redirect all else to /onboarding
    const onboardingPaths = ['/onboarding', '/api/v1/auth', '/api/v1/onboarding'];
    const isAllowed = onboardingPaths.some(p => req.path.startsWith(p));
    if (!isAllowed) {
      return res.status(302).json({ redirect: '/onboarding' });
    }
  }
  next();
};
```

---

## Decision 8: CI/CD Pipeline — GitHub Actions

**Question:** How does code get from laptop to production?

**Decision: GitHub Actions for tests on PR. Vercel + Render auto-deploy on push to main.**

**Rationale:** Vercel and Render both have native GitHub integration that deploys on push. GitHub Actions just needs to run tests before that deploy happens. This is 20 minutes of setup, not a complex pipeline.

```yaml
# .github/workflows/ci.yml

name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test-backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: cd server && npm ci
      - run: cd server && npm test
      - run: cd server && npm audit --audit-level=high

  test-frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: cd client && npm ci
      - run: cd client && npm run test
      - run: cd client && npm run build  # ensure build doesn't break

# Deploy happens automatically:
# - Vercel: watches main branch, deploys client/ on every push that passes CI
# - Render: webhook triggered after CI passes, deploys server/
```

**Branch strategy:**
```
main       → production (auto-deploy)
develop    → staging (manual deploy when needed)
feature/*  → PR to develop
hotfix/*   → PR direct to main (for urgent fixes)
```

---

## Decision 9: Testing Setup

**Question:** Jest config, test utilities, mock strategy — how exactly?

**Backend:**
```javascript
// server/jest.config.js
module.exports = {
  testEnvironment: 'node',
  testMatch:       ['**/__tests__/**/*.test.js'],
  coverageThreshold: {
    global: { lines: 70, functions: 70 }  // 70% minimum for services
  },
  setupFilesAfterFramework: ['./jest.setup.js'],
};

// server/jest.setup.js
const mongoose = require('mongoose');
beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_TEST_URI);
});
afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
```

**Frontend:**
```javascript
// client/vite.config.js — add test config
export default defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles:  './src/test/setup.js',
    globals:     true,
  }
});

// client/src/test/setup.js
import '@testing-library/jest-dom';
import { server } from './mocks/server'; // MSW mock server
beforeAll(()  => server.listen());
afterEach(()  => server.resetHandlers());
afterAll(()   => server.close());
```

---

## Decision 10: PWA — Yes, on Day 10

**Question:** Should FinanceAI be a PWA?

**Decision: Yes. `vite-plugin-pwa` on Day 10. 2-3 hours of work, significant value.**

**Rationale for this specific product:**
- Finance app = daily check-in app. Users will add it to their home screen.
- Offline mode shows cached portfolio and expenses when connectivity is poor (common on Indian mobile networks)
- Installable on Android (relevant for Indian users — 90%+ of traffic will be mobile)
- Resume value: "Built and deployed a PWA finance application" is meaningfully stronger than "built a web app"
- `vite-plugin-pwa` makes this 30 lines of config — not a separate project

```javascript
// vite.config.js addition
import { VitePWA } from 'vite-plugin-pwa';

VitePWA({
  registerType: 'autoUpdate',
  manifest: {
    name:        'FinanceAI',
    short_name:  'FinanceAI',
    description: 'Your AI-powered finance co-pilot',
    theme_color: '#1a1a2e',
    icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
    display:     'standalone',  // feels like native app
    start_url:   '/dashboard',
  },
  workbox: {
    runtimeCaching: [{
      urlPattern: /^https:\/\/api\.financeai\.com\/api\/v1\/portfolio/,
      handler:    'StaleWhileRevalidate',  // show cached, update in background
      options: { cacheName: 'portfolio-cache', expiration: { maxAgeSeconds: 300 } }
    }]
  }
})
```

---

## Decision 11: Timezone & Currency Implementation

**These are global utilities — used everywhere, configured once.**

```javascript
// server/utils/indianFormat.js

const IST_OFFSET = 5.5 * 60 * 60 * 1000; // UTC+5:30 in milliseconds

function toIST(date) {
  return new Date(new Date(date).getTime() + IST_OFFSET);
}

function formatIST(date, format = 'datetime') {
  const ist = toIST(date);
  const options = {
    timeZone: 'Asia/Kolkata',
    ...(format === 'date'     && { year: 'numeric', month: 'short', day: 'numeric' }),
    ...(format === 'datetime' && { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
    ...(format === 'time'     && { hour: '2-digit', minute: '2-digit' }),
  };
  return new Intl.DateTimeFormat('en-IN', options).format(ist);
}

// All cron jobs use IST
// All DB date queries use IST boundaries
// All log timestamps include IST
```

```javascript
// client/src/utils/currency.js

/**
 * Format number in Indian numbering system (lakhs/crores)
 * ₹1,00,000 not ₹100,000
 */
export function formatINR(amount, options = {}) {
  const { showDecimals = true, compact = false } = options;

  if (compact) {
    if (Math.abs(amount) >= 10000000) return `₹${(amount / 10000000).toFixed(1)}Cr`;
    if (Math.abs(amount) >= 100000)   return `₹${(amount / 100000).toFixed(1)}L`;
    if (Math.abs(amount) >= 1000)     return `₹${(amount / 1000).toFixed(1)}K`;
  }

  return new Intl.NumberFormat('en-IN', {
    style:                 'currency',
    currency:              'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(amount);
  // Output: ₹1,00,000.00 (Indian format, not ₹100,000.00)
}

export function formatPnL(amount) {
  const prefix = amount >= 0 ? '+' : '';
  return `${prefix}${formatINR(amount)}`;
}

export function formatPnLPct(pct) {
  const prefix = pct >= 0 ? '+' : '';
  return `${prefix}${pct.toFixed(2)}%`;
}
```

```javascript
// client/src/utils/date.js

export const IST_TIMEZONE = 'Asia/Kolkata';

export function toIST(date) {
  return new Date(new Date(date).toLocaleString('en-IN', { timeZone: IST_TIMEZONE }));
}

export function isMarketOpen() {
  const now = new Date();
  const ist = new Date(now.toLocaleString('en-IN', { timeZone: IST_TIMEZONE }));
  const day = ist.getDay(); // 0=Sun, 6=Sat
  const h   = ist.getHours();
  const m   = ist.getMinutes();
  const afterOpen  = h > 9  || (h === 9  && m >= 15);
  const beforeClose = h < 15 || (h === 15 && m <= 30);
  return day >= 1 && day <= 5 && afterOpen && beforeClose;
}

export function getMarketStatus() {
  if (isMarketOpen()) return { open: true, label: 'Market Open', color: 'green' };
  const now = new Date().toLocaleString('en-IN', { timeZone: IST_TIMEZONE });
  // Check if it's a weekday but outside hours
  return { open: false, label: 'Market Closed', color: 'gray' };
}

export function formatIST(date, format = 'datetime') {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    ...(format === 'date'     && { dateStyle: 'medium' }),
    ...(format === 'datetime' && { dateStyle: 'medium', timeStyle: 'short' }),
    ...(format === 'time'     && { timeStyle: 'short' }),
  }).format(new Date(date));
}
```

---

## Decision 12: Database Seed Script

```javascript
// server/scripts/seed.js — run once on fresh setup

const INITIAL_FEATURE_FLAGS = [
  { name: 'gmailAutoImport',     enabled: true,  description: 'Auto-import transactions from Gmail' },
  { name: 'pdfStatementImport',  enabled: true,  description: 'Upload bank statement PDFs' },
  { name: 'brokerSync',          enabled: true,  description: 'Sync portfolio from broker APIs' },
  { name: 'algoSignals',         enabled: true,  description: 'Algorithmic trading signals' },
  { name: 'aiAgent',             enabled: true,  description: 'AI action agent (function calling)' },
  { name: 'algoBacktesting',     enabled: false, description: 'Historical strategy backtesting' }, // not built yet
  { name: 'maintenanceMode',     enabled: false, description: 'Show maintenance page to all users' },
];

const ADMIN_SETUP_TOKEN_HASH = async () => {
  // Hash the ADMIN_SETUP_TOKEN from env so raw token isn't stored
  return bcrypt.hash(process.env.ADMIN_SETUP_TOKEN, 10);
};

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);

  // Seed feature flags (upsert — safe to run multiple times)
  for (const flag of INITIAL_FEATURE_FLAGS) {
    await FeatureFlag.findOneAndUpdate(
      { name: flag.name },
      flag,
      { upsert: true, new: true }
    );
  }

  // Seed admin setup token (only if no admin exists yet)
  const adminExists = await User.exists({ role: 'admin' });
  if (!adminExists) {
    const hash = await ADMIN_SETUP_TOKEN_HASH();
    await SetupToken.findOneAndUpdate(
      { used: false },
      { hash, used: false, createdAt: new Date() },
      { upsert: true }
    );
    console.log('✓ Admin setup token ready. Visit /setup to create admin account.');
  }

  console.log('✓ Seed complete');
  process.exit(0);
}

seed().catch(err => { console.error(err); process.exit(1); });

// package.json
// "seed": "node server/scripts/seed.js"
// Run: npm run seed (once after fresh MongoDB setup)
```

---

## Summary: All Decisions at a Glance

| # | Decision | Choice | Key Reason |
|---|---|---|---|
| 1 | API versioning | `/api/v1/` from Day 1 | Monetization roadmap; external clients must not break |
| 2 | Real-time updates | React Query polling | 15-min delayed data makes WebSocket zero benefit now |
| 3 | Stock ticker format | NSE `.NS` primary | Yahoo Finance native, higher liquidity, adapter normalizes others |
| 4 | Frontend error UX | Type-based taxonomy | Finance users need clear, non-disruptive error feedback |
| 5 | Notifications | DB-stored, 60s poll | Zero infra overhead; push notifications = Phase 2 |
| 6 | Broker OAuth | `/api/v1/auth/broker/:broker/callback` | Consistent pattern, CSRF-protected with state param |
| 7 | Onboarding | 3-step, skippable, DB-tracked | Users shouldn't be blocked from exploring the app |
| 8 | CI/CD | GitHub Actions + Vercel/Render native | Minimal setup, automatic, free |
| 9 | Testing | Jest + Supertest + Vitest + MSW | Standard for MERN; MSW mocks at network level |
| 10 | PWA | Yes, Day 10 | Finance = daily check app; 2-3 hrs, high resume value |
| 11 | Timezone | IST globally (`Asia/Kolkata`) | All users Indian; market hours in IST |
| 12 | Currency | INR, Indian lakh format | `Intl.NumberFormat('en-IN')` — built into JS |
