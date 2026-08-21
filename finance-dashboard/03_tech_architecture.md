# Tech Architecture — FinanceAI

---

## System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                      CLIENT (React + Vite)                  │
│  React Query (cache) + Redux (UI state) + TailwindCSS       │
│                                                             │
│  [Dashboard] [Portfolio] [Expenses] [Trading] [AI Advisor]  │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTPS (JWT in httpOnly cookie)
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                  BACKEND (Node + Express)                   │
│                                                             │
│  /api/auth      /api/portfolio   /api/expenses              │
│  /api/stocks    /api/signals     /api/ai                    │
│                                                             │
│  Middleware: authGuard → rateLimiter → sanitizer → handler  │
└──────┬──────────────┬─────────────────┬──────────────────┬──┘
       │              │                 │                  │
       ▼              ▼                 ▼                  ▼
  MongoDB Atlas  Yahoo Finance     Google Gemini      Google OAuth
  (user data,    API / Alpha       1.5 Flash API      2.0
   holdings,     Vantage           (anonymized
   expenses)     (stock prices,    summaries only)
                 history)
```

---

## MongoDB Data Models

### User
```javascript
{
  _id: ObjectId,
  name: String,
  email: String (unique, indexed),
  passwordHash: String (null if OAuth),
  googleId: String (null if email auth),
  avatar: String (URL),
  currency: String (default: "INR"),
  riskAppetite: enum["conservative", "moderate", "aggressive"],
  aiPreferences: {
    sharePortfolioSummary: Boolean,
    shareExpenseSummary: Boolean
  },
  createdAt: Date,
  refreshTokenHash: String
}
```

### Holding (Investment)
```javascript
{
  _id: ObjectId,
  userId: ObjectId (indexed),
  ticker: String,          // "RELIANCE.NS", "INFY.NS"
  exchange: enum["NSE", "BSE"],
  name: String,            // "Reliance Industries"
  sector: String,
  quantity: Number,
  avgBuyPrice: Number,
  currency: String,
  transactions: [{
    type: enum["buy", "sell"],
    qty: Number,
    price: Number,
    date: Date
  }],
  assetClass: enum["equity", "mutual_fund", "gold", "fd", "crypto"],
  createdAt: Date,
  updatedAt: Date
}
```

### Transaction (Expense/Income)
```javascript
{
  _id: ObjectId,
  userId: ObjectId (indexed),
  type: enum["expense", "income"],
  amount: Number,
  currency: String,
  category: String,        // "Food & Dining", "Transport", etc.
  description: String,
  date: Date (indexed),
  isRecurring: Boolean,
  recurringFrequency: enum["monthly", "weekly", "yearly", null],
  aiCategorized: Boolean,  // was category auto-detected?
  createdAt: Date
}
```

### Budget
```javascript
{
  _id: ObjectId,
  userId: ObjectId (indexed),
  month: Number,           // 1-12
  year: Number,
  budgets: [{
    category: String,
    limit: Number
  }]
}
```

### Watchlist
```javascript
{
  _id: ObjectId,
  userId: ObjectId (indexed),
  stocks: [{
    ticker: String,
    name: String,
    alertAbove: Number,    // price alert
    alertBelow: Number,
    addedAt: Date
  }]
}
```

### Signal (cached, not user-specific)
```javascript
{
  _id: ObjectId,
  ticker: String (indexed),
  signal: enum["BUY", "SELL", "HOLD"],
  indicators: {
    rsi: Number,
    macd: Number,
    macdSignal: Number,
    ma20: Number,
    ma50: Number,
    volumeSpike: Boolean
  },
  aiCommentary: String,
  generatedAt: Date        // TTL index: expire after 15 min
}
```

---

## API Contract (Key Routes)

### Auth Routes
```
POST /api/auth/register     → { name, email, password, riskAppetite }
POST /api/auth/login        → { email, password } → sets httpOnly JWT cookie
POST /api/auth/google       → { googleToken } → validates server-side → JWT cookie
POST /api/auth/logout       → clears cookie
POST /api/auth/refresh      → uses refresh token cookie → new access token
GET  /api/auth/me           → returns user profile (no password hash)
```

### Portfolio Routes (all protected)
```
GET  /api/portfolio         → all holdings with current prices injected
POST /api/portfolio         → add holding { ticker, qty, avgBuyPrice, date }
PUT  /api/portfolio/:id     → update holding
DEL  /api/portfolio/:id     → delete holding
GET  /api/portfolio/summary → { invested, currentValue, pnl, pnlPct, xirr }
GET  /api/portfolio/compare → portfolio vs Nifty50 performance data
```

### Expense Routes (all protected)
```
GET  /api/expenses          → paginated list { page, limit, category, dateFrom, dateTo }
POST /api/expenses          → add transaction
PUT  /api/expenses/:id      → edit transaction
DEL  /api/expenses/:id      → delete transaction
GET  /api/expenses/summary  → { thisMonth, lastMonth, byCategory, topCategories }
GET  /api/expenses/budgets  → current month budgets + actual spend
POST /api/expenses/budgets  → set/update budget for a category
```

### Stock Routes
```
GET  /api/stocks/price/:ticker      → current price + % change
GET  /api/stocks/history/:ticker    → OHLCV history { period: "1m"/"3m"/"1y" }
GET  /api/stocks/fundamentals/:ticker → PE, EPS, market cap, etc.
GET  /api/stocks/search?q=reliance  → autocomplete stock search
GET  /api/stocks/market             → Nifty50 + Sensex + top movers
```

### AI Routes (all protected)
```
POST /api/ai/portfolio-analysis     → sends anonymized summary → Gemini → analysis
POST /api/ai/expense-suggestions    → sends expense category totals → Gemini → suggestions
POST /api/ai/chat                   → { message, context } → Gemini → response
POST /api/ai/categorize-expense     → { description } → Gemini → { category }
GET  /api/ai/daily-insights         → cached daily insights for this user
```

### Signal Routes
```
GET  /api/signals                   → signals for user's watchlist stocks
GET  /api/signals/:ticker           → signals for one stock
POST /api/watchlist                 → add stock to watchlist
DEL  /api/watchlist/:ticker         → remove from watchlist
```

---

## Security Implementation

### Critical: What data goes to Gemini

**NEVER send to Gemini:**
- Actual account balances
- Raw transaction lists
- Stock quantities / values
- Personal identifiers (name, email)

**SAFE to send (anonymized summaries):**
```javascript
// Portfolio analysis context
const portfolioContext = {
  totalHoldings: 12,
  sectors: { "IT": 35, "Finance": 28, "Pharma": 15, "Others": 22 }, // percentages only
  overallReturn: "18%",
  riskAppetite: user.riskAppetite,
  holdingPeriodAvg: "14 months"
}

// Expense analysis context
const expenseContext = {
  monthlyAvgByCategory: { "Food": 8000, "Transport": 2000, "Entertainment": 3000 }, // amounts OK — no names
  totalMonthlyIncome: 75000, // ballpark only
  savingsRate: "14%"
}
```

### JWT Implementation
```javascript
// Access token: 15 min, signed with JWT_SECRET
// Stored in httpOnly, Secure, SameSite=Strict cookie
// Refresh token: 7 days, hash stored in DB
// On expiry: /api/auth/refresh uses refresh token cookie to issue new access token
```

### Rate Limiting
```javascript
// Auth routes: 5 requests per 15 min per IP (express-rate-limit)
// AI routes: 30 requests per hour per user (prevents Gemini quota abuse)
// General API: 200 requests per 15 min per user
```

### Input Sanitization
```javascript
// Every route: express-validator for type/format validation
// MongoDB: mongoose schema types prevent injection
// User-generated content: DOMPurify on frontend before display
// Stock tickers: whitelist regex only [A-Z0-9.-]{1,20}
```

---

## Environment Variables

```bash
# Server .env
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb+srv://...
JWT_SECRET=<64-char-random>
JWT_REFRESH_SECRET=<64-char-random>
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GEMINI_API_KEY=...
ALPHA_VANTAGE_KEY=...       # free tier: 5 calls/min, 500/day
FRONTEND_URL=https://financeai.vercel.app

# Client .env (public — no secrets)
VITE_API_BASE_URL=https://api.financeai.com
VITE_GOOGLE_CLIENT_ID=...   # this is safe to expose
```

---

## Free API Limits & Strategy

| API | Free Limit | Strategy |
|---|---|---|
| Google Gemini 1.5 Flash | 1500 req/day, 15 RPM | Cache AI responses per user per day. Daily insights generated once. |
| Alpha Vantage | 25 req/day, 5/min | Cache stock prices in MongoDB with 5-min TTL. Use yfinance as primary. |
| Yahoo Finance (yfinance) | Unofficial, generous | Use as primary stock data source via Python microservice or npm package |
| Google OAuth | Unlimited | No concern |
| MongoDB Atlas | 512MB free | Sufficient for single user; add indexes to stay efficient |

---

## Deployment Architecture

```
Frontend: Vercel (free tier)
  - Auto-deploy from GitHub main branch
  - Environment variables in Vercel dashboard
  - HTTPS by default

Backend: Render (free tier) or Railway
  - Docker or Node buildpack
  - Auto-deploy from GitHub
  - Note: Render free tier sleeps after 15 min inactivity → use Railway for no-sleep

Database: MongoDB Atlas (free M0 cluster)
  - 512MB storage
  - Auto-backups

Domain: Free subdomain from Vercel/Render, or cheap custom domain
```

---

## Tech Stack Decision Log

| Decision | Choice | Rejected | Reason |
|---|---|---|---|
| AI API | Gemini 1.5 Flash | GPT-4o mini | Gemini has 1500 free req/day vs GPT-3.5's 3 USD/month |
| Auth | JWT + Google OAuth | Firebase Auth | More control, no vendor lock-in |
| State | Redux Toolkit + React Query | Zustand | React Query handles server state better; RTK for UI |
| Charts | Recharts | Chart.js, D3 | Best React integration, smallest bundle for MERN stack |
| Styling | TailwindCSS | CSS Modules | Speed of development |
| DB | MongoDB Atlas | PostgreSQL | Flexible schema good for financial data variations |
