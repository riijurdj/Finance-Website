# Requirements Analysis — FinanceAI

---

## 1. Functional Requirements

### 1.1 Authentication & User Management

- **FR-AUTH-01**: User can register with email + password
- **FR-AUTH-02**: User can login with Google OAuth 2.0
- **FR-AUTH-03**: JWT access token (15 min) + refresh token (7 days) via httpOnly cookies
- **FR-AUTH-04**: Password hashing with bcrypt (salt rounds: 12)
- **FR-AUTH-05**: User profile: name, email, avatar, currency preference (INR default), risk appetite (conservative/moderate/aggressive)
- **FR-AUTH-06**: Account deletion with full data wipe (GDPR-style)
- **FR-AUTH-07**: Session management — see active sessions, logout all

---

### 1.2 Finance Dashboard (Home)

- **FR-DASH-01**: Net worth card (total assets - total liabilities)
- **FR-DASH-02**: Portfolio snapshot (current value vs invested amount, P&L)
- **FR-DASH-03**: Monthly expense summary vs income
- **FR-DASH-04**: Top 3 AI insights of the day (auto-generated on login)
- **FR-DASH-05**: Quick-add transaction button (expense/income)
- **FR-DASH-06**: Market pulse widget (Nifty 50, Sensex, top movers)
- **FR-DASH-07**: Goal progress bars (if user has set financial goals)
- **FR-DASH-08**: Cash flow chart (last 6 months, income vs expense)

---

### 1.3 Investment Tracker

- **FR-INV-01**: Add holdings manually (stock ticker, quantity, buy price, buy date)
- **FR-INV-02**: Fetch real-time price and calculate current value, P&L %, XIRR
- **FR-INV-03**: Portfolio allocation chart (by sector, by asset class)
- **FR-INV-04**: Transaction history (buy/sell log)
- **FR-INV-05**: Compare portfolio performance vs Nifty 50 benchmark
- **FR-INV-06**: Individual stock detail view (price history chart, fundamentals)
- **FR-INV-07**: Add mutual funds, gold, FDs (non-stock assets)
- **FR-INV-08**: Export portfolio as PDF/CSV

---

### 1.4 AI Investment Suggestions

- **FR-AIINV-01**: Analyze portfolio and identify concentration risk (overweight stocks)
- **FR-AIINV-02**: Flag investments with poor fundamentals (high PE + declining revenue)
- **FR-AIINV-03**: Suggest rebalancing based on user risk appetite
- **FR-AIINV-04**: "What's wrong with my portfolio" — natural language AI analysis
- **FR-AIINV-05**: Generate weekly portfolio health report (auto-emailed or shown in app)
- **FR-AIINV-06**: Suggest SIP amount based on income/expenses data
- **FR-AIINV-07**: Compare two stocks head-to-head (AI-powered)

---

### 1.5 Expense Tracker

- **FR-EXP-01**: Add expense manually (amount, category, date, note)
- **FR-EXP-02**: Auto-categorize expense using AI (e.g., "Swiggy" → Food & Dining)
- **FR-EXP-03**: Set monthly budget per category (Food: ₹5000, Entertainment: ₹2000, etc.)
- **FR-EXP-04**: Budget vs actual chart with alerts when approaching limit
- **FR-EXP-05**: Recurring expenses management (rent, subscriptions)
- **FR-EXP-06**: AI expense reduction suggestions ("You spent ₹8000 on food this month — 40% above avg. Here are 3 ways to reduce it")
- **FR-EXP-07**: Monthly expense trend chart (last 12 months by category)
- **FR-EXP-08**: Smart search/filter across all transactions
- **FR-EXP-09**: Income tracking (salary, freelance, dividends)

---

### 1.6 Algorithmic Trading Signals (Not Auto-Trading)

> **Important**: This is a signal/alert system, NOT automated trading. No integration with broker APIs for execution.

- **FR-ALGO-01**: Monitor user's watchlist stocks in real-time (15-min delayed for free tier)
- **FR-ALGO-02**: Generate buy/sell signals based on technical indicators (RSI, MACD, Moving Averages)
- **FR-ALGO-03**: Alert when price crosses user-defined threshold
- **FR-ALGO-04**: AI commentary on signal ("RSI is oversold at 28, stock is near strong support — possible reversal")
- **FR-ALGO-05**: Backtesting of a simple strategy (not real-time — historical simulation)
- **FR-ALGO-06**: Watchlist management (add/remove stocks, set alerts)
- **FR-ALGO-07**: Signal history log

---

### 1.7 AI Chat Assistant (Cross-app)

- **FR-CHAT-01**: Floating AI assistant available on all pages
- **FR-CHAT-02**: Context-aware — knows which page you're on and your financial data summary
- **FR-CHAT-03**: Ask anything: "Should I buy more Reliance?", "How much can I save next month?", "Explain my portfolio risk"
- **FR-CHAT-04**: AI never receives raw data — only aggregated summaries (security requirement)
- **FR-CHAT-05**: Chat history saved per session

---

## 2. Non-Functional Requirements

### 2.1 Security

- **NFR-SEC-01**: All API routes protected by JWT middleware
- **NFR-SEC-02**: Input validation and sanitization on every route (express-validator + DOMPurify)
- **NFR-SEC-03**: Rate limiting on auth routes (max 5 failed logins → 15 min lockout)
- **NFR-SEC-04**: HTTPS only (enforced via Vercel/Render)
- **NFR-SEC-05**: No financial data sent to Gemini — only anonymized summaries (see Architecture)
- **NFR-SEC-06**: MongoDB queries use parameterized inputs (no injection risk)
- **NFR-SEC-07**: CORS configured to allow only frontend domain
- **NFR-SEC-08**: Secrets in environment variables only — never in code
- **NFR-SEC-09**: Google OAuth tokens validated server-side, not trusted from client

### 2.2 Performance

- **NFR-PERF-01**: Dashboard loads in < 2 seconds on 4G
- **NFR-PERF-02**: React Query caches stock prices for 60 seconds (avoid redundant API calls)
- **NFR-PERF-03**: MongoDB Atlas indexes on userId, date, category for fast queries
- **NFR-PERF-04**: Lazy load heavy chart components (Recharts bundles)
- **NFR-PERF-05**: Pagination on transaction lists (20 per page)

### 2.3 Reliability

- **NFR-REL-01**: Graceful fallback if stock API is down (show cached data + warning)
- **NFR-REL-02**: Gemini API failure handled gracefully (show "AI suggestions temporarily unavailable")
- **NFR-REL-03**: All async errors wrapped with try/catch, returned as structured JSON errors

### 2.4 Scalability (future-proofing)

- **NFR-SCALE-01**: Stateless backend — horizontal scaling possible
- **NFR-SCALE-02**: Service separation (auth, stock, AI as separate route modules)
- **NFR-SCALE-03**: Environment config drives all infrastructure choices (easy to swap DBs, APIs)

---

## 3. Out of Scope (for 10-day build)

- Automated order execution via broker APIs (Zerodha Kite, Groww)
- SMS alerts
- Mobile app (PWA possible as stretch goal)
- Tax computation (ITR filing)
- Multiple portfolio / family account support
- Social features (copy trading, leaderboards)

These are documented here to avoid scope creep during the sprint.
