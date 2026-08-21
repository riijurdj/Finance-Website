# 10-Day Sprint Plan — FinanceAI
> Budget: 1-2 hours/day | Stack: MERN + Gemini | Target: Deployed, resume-worthy app

---

## Before Day 1 — Setup Checklist (30 min one-time)

- [ ] Get Google Gemini API key → https://aistudio.google.com/app/apikey (free, instant)
- [ ] Get Alpha Vantage key → https://www.alphavantage.co/support/#api-key (free, instant)
- [ ] Create Google OAuth credentials → Google Cloud Console → APIs → Credentials → OAuth 2.0
- [ ] Create MongoDB Atlas account → free M0 cluster → get connection string
- [ ] Create GitHub repo: `financeai`
- [ ] Install: Node 20+, npm, Claude Code CLI

---

## Day 1 — Project Foundation (1.5 hrs)

**Goal**: Running MERN skeleton with auth working end-to-end

### Session (start Claude Code in project folder):
```
/init
```
Then write CLAUDE.md first (copy template from 04_claude_build_strategy.md).

Then give Claude Code this prompt:
```
Scaffold the complete FinanceAI project structure.

Backend (server/):
- Express app with helmet, cors, express-rate-limit, morgan
- MongoDB connection with mongoose
- Folder structure: routes/, controllers/, models/, middleware/, services/
- app.js with all middleware registered
- server.js entry point

Frontend (client/):
- Vite + React 18 + TailwindCSS
- Install: react-router-dom, @reduxjs/toolkit, react-redux, @tanstack/react-query, recharts, axios
- Folder structure: pages/, components/, store/, hooks/, utils/
- React Router set up with placeholder pages for all routes in /finance-dashboard/02_pages_and_features.md
- Basic sidebar layout component

Root:
- .env.example file with all required variables (no real values)
- package.json scripts: dev, build, start
- .gitignore

CLAUDE.md is already written at root — read it before starting.
```

**You do**: Set up real .env values, run `npm install`, confirm both servers start.

**Deliverable**: `npm run dev` works, sidebar navigation renders all placeholder pages.

---

## Day 2 — Authentication (2 hrs)

**Goal**: Register, login, Google OAuth, JWT — all working

### Claude Code prompt:
```
Build the complete authentication system for FinanceAI.

Backend:
- User model: /finance-dashboard/03_tech_architecture.md → User schema
- Auth routes: /finance-dashboard/03_tech_architecture.md → Auth Routes
- JWT: access token (15 min, httpOnly cookie) + refresh token (7 days, httpOnly cookie)
- Google OAuth: validate Google token server-side using google-auth-library, issue JWT
- Password: bcrypt salt 12
- Input validation: express-validator on register + login
- Rate limiting: 5 requests/15 min on /api/auth/*

Frontend:
- /login page: email/password form + "Sign in with Google" button
- /register page: full form with risk appetite selector
- AuthContext with useAuth hook → provides user, login, logout, loading state
- ProtectedRoute component → redirects to /login if not authenticated
- Google OAuth button using @react-oauth/google
- Axios interceptor: attach cookie, on 401 try refresh, on refresh fail → logout

Test:
- POST /api/auth/register → creates user, returns JWT
- POST /api/auth/login → correct credentials → JWT set, wrong → 401
- GET /api/auth/me → with valid JWT → user object, without → 401
```

**You do**: Test in browser — register, login, Google sign-in, check cookies in DevTools.

**Deliverable**: Full auth flow working. Protected routes redirect correctly.

---

## Day 3 — Database Models + Portfolio Backend (2 hrs)

**Goal**: All MongoDB models created, portfolio CRUD API working

### Claude Code prompt:
```
Build all MongoDB models and the complete portfolio backend.

Models to create (schemas in /finance-dashboard/03_tech_architecture.md):
- Holding.js (with all fields + indexes on userId)
- Transaction.js (expenses/income)
- Budget.js
- Watchlist.js
- Signal.js (with TTL index 15 min)

Portfolio backend:
- All routes from /finance-dashboard/03_tech_architecture.md → Portfolio Routes
- Controller: get all holdings, add, update, delete
- Portfolio summary: calculate invested total, current value (use placeholder price for now), P&L, P&L%
- Input validation on all POST/PUT routes
- Tests: basic CRUD for holdings

Follow exactly the security and code conventions in CLAUDE.md.
```

**You do**: Test portfolio CRUD with Postman/Thunder Client. Add 2-3 sample holdings.

---

## Day 4 — Stock Data Integration (1.5 hrs)

**Goal**: Real stock prices flowing into portfolio

### Claude Code prompt:
```
Build the stock data service for FinanceAI.

Primary source: Yahoo Finance via the `yahoo-finance2` npm package (no API key needed)
Fallback: Alpha Vantage (key in process.env.ALPHA_VANTAGE_KEY)

Build /server/services/stockService.js with:
- getCurrentPrice(ticker) → { price, change, changePercent, currency }
- getPriceHistory(ticker, period) → array of { date, open, high, low, close, volume }
- getFundamentals(ticker) → { pe, eps, marketCap, high52w, low52w, dividendYield }
- searchStocks(query) → array of { ticker, name, exchange } (for autocomplete)
- getMarketOverview() → { nifty50: {value, change}, sensex: {value, change}, topGainers: [], topLosers: [] }

Caching strategy:
- Store price results in MongoDB with 5-minute TTL (so we don't hammer the free API)
- Cache key: ticker + "price"

Build /api/stocks routes (all endpoints from /finance-dashboard/03_tech_architecture.md → Stock Routes).

Update portfolio summary to use real prices from stockService.
```

**You do**: Check real prices come in for RELIANCE.NS, INFY.NS. Verify caching works.

---

## Day 5 — Expense Tracker Backend + Dashboard API (1.5 hrs)

**Goal**: Expenses CRUD + Dashboard summary API complete

### Claude Code prompt:
```
Build the expense tracker backend and dashboard aggregation API.

Expenses (full spec in /finance-dashboard/01_requirements_analysis.md → 1.5):
- All routes from /finance-dashboard/03_tech_architecture.md → Expense Routes
- GET /api/expenses: paginated, filterable by category + date range + type
- POST /api/expenses: validate, save, auto-categorize hint via simple keyword map (no AI yet)
- GET /api/expenses/summary: return { thisMonth total, lastMonth total, byCategory, topCategories[] }
- Budget CRUD: GET and POST /api/expenses/budgets

Dashboard API:
- GET /api/dashboard/summary → aggregates data from holdings + expenses + returns:
  {
    netWorth: calculated,
    portfolioValue: sum of current values,
    thisMonthExpenses: total,
    thisMonthIncome: total,
    cashFlowChart: last 6 months income/expense by month,
    portfolioPnL: { invested, current, pnl, pnlPct }
  }
```

**You do**: Seed 10-15 sample transactions for yourself. Verify dashboard numbers are correct.

---

## Day 6 — Dashboard + Portfolio Frontend (2 hrs)

**Goal**: Dashboard page + Portfolio page fully built and connected to API

### Claude Code prompt:
```
Build the Dashboard and Portfolio pages for FinanceAI.

Reference: /finance-dashboard/02_pages_and_features.md → Page 3 (Dashboard) and Page 4 (Portfolio)

Dashboard (/dashboard):
- 4 KPI cards (Net Worth, Portfolio Value, Month Expenses, Savings Rate)
- Cash Flow chart (Recharts LineChart, data from /api/dashboard/summary)
- Market Pulse widget (Nifty50 + Sensex + top movers from /api/stocks/market)
- AI Insights panel (placeholder — 3 skeleton cards, load from /api/ai/daily-insights)
- Quick Add FAB button (opens modal — implement AddTransactionModal component)
- All data via React Query (stale time: 5 min for prices, 30 min for summary)
- Loading skeletons for all data sections

Portfolio (/portfolio):
- Portfolio summary bar (Invested / Current / P&L / XIRR)
- Holdings table: sortable columns, color-coded P&L
- Add Holding modal with stock autocomplete (calls /api/stocks/search)
- Allocation pie charts (by sector, by asset class) using Recharts PieChart
- Mobile responsive layout

Use TailwindCSS throughout. Dark/light mode not required.
Reuse components across both pages wherever possible.
```

**You do**: Connect frontend to your running backend. Verify real data renders.

---

## Day 7 — Expense Tracker + Budget Frontend (1.5 hrs)

### Claude Code prompt:
```
Build the Expense Tracker and Budget Manager pages.

Reference: /finance-dashboard/02_pages_and_features.md → Page 6 and Page 7

Expenses (/expenses):
- Transaction list with filter bar (date range, category dropdown, search box)
- Add/Edit expense modal (reuses AddTransactionModal from Day 6)
- Category breakdown: Recharts horizontal BarChart with budget vs actual
- Income tab: separate list of income transactions + monthly total
- Pagination: 20 per page
- Quick delete (trash icon in row with confirm dialog)

Budget Manager (/expenses/budgets):
- Budget cards per category with progress bar
- Color: green < 70%, yellow 70-90%, red > 90%
- Edit budget inline (click amount → input → save)
- "Copy from last month" button
```

**You do**: Add your real expenses for this month. Budgets should reflect reality.

---

## Day 8 — Gemini AI Integration (2 hrs)

**Goal**: All AI features working — the differentiating feature of the whole app

### Claude Code prompt:
```
Build the complete Gemini AI service and all AI-powered features.

CRITICAL SECURITY RULE (non-negotiable):
- Raw user financial data NEVER goes to Gemini
- Only anonymized summaries go to Gemini API
- See /finance-dashboard/03_tech_architecture.md → Security Implementation for exact format

Build /server/services/geminiService.js:
- Use @google/generative-ai npm package
- Implement all 5 functions: analyzePortfolio, getExpenseSuggestions, chatWithAdvisor, categorizeExpense, getDailyInsights
- Each function: validate input, build anonymized context, call Gemini 1.5 Flash, parse response, return structured data
- Rate limit: store daily usage count per user in MongoDB, reject at 30 AI calls/day/user with friendly error

Build /api/ai routes (all from /finance-dashboard/03_tech_architecture.md → AI Routes)

Connect to frontend:
- AI Advisor page (/ai-advisor): full chat UI with suggested prompt chips
- AI Insights panel on Dashboard: real insights from getDailyInsights (cached, generated once per day)
- "Analyze my portfolio" button on Portfolio page
- AI Insight sidebar on Expenses page with expense suggestions
- Auto-categorize: when user types expense description, call /api/ai/categorize-expense (debounced 500ms)
```

**You do**: Test each AI feature. Tune prompts if responses are generic. Verify NO raw data in API calls (check server logs).

---

## Day 9 — Algo Trading Signals (1.5 hrs)

### Claude Code prompt:
```
Build the Algorithmic Trading Signals feature.

Reference: /finance-dashboard/01_requirements_analysis.md → 1.6 and /finance-dashboard/02_pages_and_features.md → Page 8-9

Signal Engine (/server/services/signalService.js):
- calculateRSI(priceHistory, period=14) → RSI value
- calculateMACD(priceHistory) → { macd, signal, histogram }
- calculateMA(priceHistory, period) → MA value
- generateSignal(ticker) → fetches history, calculates all indicators, applies rules, returns signal object
- Rules: BUY if RSI < 35 AND price > 50MA AND MACD crossover positive. SELL if RSI > 70 AND price < 20MA.

Cache signals in Signal MongoDB collection (15-min TTL) to avoid recalculating constantly.

Backend:
- GET /api/signals: generate/retrieve signals for user's watchlist stocks
- GET /api/signals/:ticker: signals for one stock
- POST/DELETE /api/watchlist: add/remove stocks

Frontend (/trading):
- Signal cards: stock | BUY/SELL/HOLD badge | key indicator values | AI commentary
- Color coding: green = BUY, red = SELL, grey = HOLD
- Disclaimer banner at top
- Indicator breakdown (RSI gauge, MACD sparkline)

Watchlist (/trading/watchlist):
- Add stocks with autocomplete (reuse from portfolio)
- Price alerts: set above/below threshold
- In-app notification badge when alert triggered
```

**You do**: Add 5 stocks to watchlist, verify signals generate correctly.

---

## Day 10 — Polish, Security Audit & Deploy (2 hrs)

### Claude Code prompt (Part 1 — Security + Bug fix):
```
Perform a comprehensive code review of FinanceAI.

Check every backend route for:
1. Missing auth middleware
2. Missing input validation
3. Raw financial data going to Gemini (critical)
4. Missing try/catch blocks
5. Exposed secrets or debug logs

Check every frontend component for:
1. Missing loading states
2. Missing error states
3. Broken mobile layout (viewport < 768px)
4. Any hardcoded API URLs (should use VITE_API_BASE_URL)

Fix all issues found. Output a summary of what was fixed.
```

### Claude Code prompt (Part 2 — Deploy):
```
Prepare FinanceAI for production deployment.

1. Build optimization:
   - Add React.lazy + Suspense for all page-level routes
   - Verify all images optimized
   - Check bundle size with `npm run build`

2. Backend production config:
   - Ensure NODE_ENV=production disables verbose logging
   - Add compression middleware (express compression)
   - Verify CORS only allows production frontend URL

3. Create deployment configs:
   - vercel.json for frontend (SPA redirect config)
   - Render render.yaml or Procfile for backend
   - .env.example updated with all required vars

4. Write a proper README.md for the GitHub repo:
   - Project description with screenshots (use placeholder text for screenshots)
   - Tech stack
   - Features list
   - Local setup guide (step by step)
   - Live demo link placeholder
   - Security notes
```

**You do**: Deploy to Vercel + Render. Update README with live URLs. Push to GitHub.

---

## Stretch Goals (Days 11-15 if needed)

- Settings page (profile edit, security, data export)
- PWA: Add service worker + manifest → "Add to Home Screen" on mobile
- Email notifications for budget alerts (Resend free tier)
- Stock detail page (`/portfolio/:stockId`) with full chart
- Landing page with proper design

---

## Daily Routine Template

```
Start session:
  → Open Claude Code in project folder
  → Paste: "Read CLAUDE.md. Today's task is [X]. Spec in /finance-dashboard/[Y]."
  → Let Claude work autonomously for 30-40 min

Mid-session:
  → Review output, test in browser
  → Give corrective feedback if needed ("The portfolio table is not sorting correctly — fix it")

End session:
  → git commit -m "Day X: [feature built]"
  → Note any blockers for tomorrow
```

---

## Risk Register

| Risk | Mitigation |
|---|---|
| Yahoo Finance API breaks | Alpha Vantage fallback already coded |
| Gemini free quota hit | Daily limit per user (30 calls max) + cache daily insights |
| Running out of time | Cut Trading Signals to basic (no backtest) — core app still impresses |
| MongoDB Atlas 512MB limit | Single user for 10 days won't hit this |
| Scope creep | Refer to "Out of Scope" in 01_requirements_analysis.md |
