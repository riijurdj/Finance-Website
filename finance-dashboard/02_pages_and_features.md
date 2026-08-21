# Pages & Features — FinanceAI

Every page, every component, every connection.

---

## Page Map (Navigation)

```
/                        → Landing Page (unauthenticated)
/login                   → Login (email + Google OAuth)
/register                → Register
/dashboard               → Home Dashboard (protected)
/portfolio               → Investment Tracker
/portfolio/:stockId      → Individual Stock Detail
/expenses                → Expense Tracker
/expenses/budgets        → Budget Manager
/trading                 → Algo Trading Signals
/trading/watchlist       → Watchlist Manager
/ai-advisor              → AI Chat / Advisor Page
/settings                → User Settings / Profile
/settings/security       → Security (sessions, password change)
```

---

## Page 1: Landing Page (`/`)

**Purpose**: Convert visitors → registrations. Showcase key features.

**Sections**:
- Hero: "Your AI-Powered Finance Co-Pilot" + CTA (Get Started Free)
- Feature cards: Dashboard, AI Suggestions, Expense Tracker, Algo Signals
- How it works (3 steps: Sign up → Connect data → Get insights)
- Trust signals: "Your data never leaves our servers" / "AI-powered, privacy-first"
- Footer with links

**Connections**: CTA → `/register`, Login link → `/login`

**No auth required.**

---

## Page 2: Auth Pages (`/login`, `/register`)

**Login**:
- Email + Password form
- "Sign in with Google" button (OAuth popup)
- "Forgot password?" link (future)
- Error states: wrong credentials, account locked, network error

**Register**:
- Name, Email, Password, Confirm Password
- Risk appetite selector (Conservative / Moderate / Aggressive)
- Currency (INR pre-selected)
- Terms acceptance checkbox
- "Sign up with Google" button

**On success**: Redirect to `/dashboard` (first-time users see onboarding modal)

**Connections**: Auth → JWT issued → stored in httpOnly cookie → all subsequent API calls authenticated

---

## Page 3: Dashboard (`/dashboard`) — CORE PAGE

**Layout**: Sidebar navigation + main content grid

**Components**:

### Top Row (KPI Cards)
| Card | Data | Refresh |
|---|---|---|
| Net Worth | Total assets - liabilities | On login |
| Portfolio Value | Sum of holdings at current price | Every 5 min |
| This Month Expenses | Sum of current month expenses | On new transaction |
| Monthly Savings | Income - Expenses | Calculated |

### Middle Row
- **Cash Flow Chart** (Recharts LineChart): Income vs Expense last 6 months
- **Portfolio P&L Card**: Invested vs Current + % gain with color coding

### AI Insights Panel (Right Column)
- 3 AI-generated insights (lazy loaded after page render)
- Example: "Your food spending is 35% of total expenses — national avg is 22%. Reduce by ₹2000 to save ₹24K/year."
- Each insight has a "Tell me more →" button → opens AI chat with context

### Market Pulse Widget
- Nifty 50 index (current + % change)
- Sensex (current + % change)
- 3 top gainers from watchlist
- 3 top losers from watchlist

### Quick Add Button (FAB)
- Floating Action Button → Modal to add expense/income in < 10 seconds

**Connections**:
- Portfolio data → `/portfolio` page
- Expense data → `/expenses` page
- AI insights → Gemini service (anonymized summary sent)
- Market data → Stock service

---

## Page 4: Investment Tracker (`/portfolio`)

**Layout**: Full-width table + sidebar charts

**Sub-sections**:

### Portfolio Summary Bar
- Total Invested | Current Value | Overall P&L (₹ + %) | XIRR

### Holdings Table
Columns: Stock | Qty | Avg Buy Price | Current Price | Current Value | P&L (₹) | P&L (%) | Action

Features:
- Sort by any column
- Filter by sector/asset class
- Inline edit (qty, avg price)
- Delete holding

### Allocation Charts (Recharts)
- Pie chart by sector (IT, Finance, Pharma, etc.)
- Pie chart by asset class (Equity, MF, Gold, FD)

### Performance Comparison
- Line chart: Your portfolio vs Nifty 50 (same period)

### Benchmark comparison
- Show if your CAGR > or < Nifty 50 CAGR for same period

### AI Analysis Panel
- "Analyze my portfolio" button → sends anonymized summary to Gemini
- Returns: Risks identified, Overweight sectors, Suggested actions

### Add Holding Modal
Fields: Stock ticker search (autocomplete), Quantity, Buy price, Buy date, Exchange (NSE/BSE)

**Connections to**:
- Stock detail page (`/portfolio/:stockId`)
- Gemini service for AI analysis
- Stock price API (Yahoo Finance / Alpha Vantage)

---

## Page 5: Stock Detail (`/portfolio/:stockId`)

**Data shown**:
- Company name, sector, exchange
- Price chart (1D / 1W / 1M / 3M / 1Y) — Recharts AreaChart
- Fundamental metrics: PE Ratio, EPS, Market Cap, 52W High/Low, Dividend Yield
- Your holding info (if in portfolio): qty, avg price, P&L
- News feed (last 5 news items — from free news API or RSS)
- AI commentary: "Based on fundamentals, this stock is..." (Gemini call)
- Technical indicators: RSI, MACD signal (calculated client-side or server-side)

**Connections**:
- Back to portfolio
- Add to watchlist button
- Add to portfolio button

---

## Page 6: Expense Tracker (`/expenses`)

**Layout**: Split — transaction list (left) + insights sidebar (right)

**Transaction List**:
- Date | Category | Description | Amount | Actions (edit/delete)
- Filter bar: date range, category, amount range
- Search bar (fuzzy search across description)
- Pagination (20/page)
- Quick Add button (same FAB as dashboard)

**Category Breakdown (This Month)**:
Horizontal bar chart — each category bar shows: spent / budget

**Add Expense Modal**:
Fields: Amount, Date, Category (dropdown + AI auto-suggest), Description, Is Recurring (toggle)

**Income Section** (tab):
- Salary, Freelance, Dividends, Other
- Monthly income total

**AI Insight Sidebar**:
- "Reduce your subscriptions" — lists subscriptions detected, estimates savings
- "Your food spending pattern" — highlights peak days
- Custom query: "How can I save ₹5000 next month?" → Gemini responds

**Connections**:
- Budget Manager (`/expenses/budgets`)
- Dashboard (expense summary syncs)
- Gemini service (expense summaries — never raw data)

---

## Page 7: Budget Manager (`/expenses/budgets`)

**Features**:
- Set monthly budget for each category
- Visual progress bars (₹ spent / ₹ budget)
- Color coding: Green < 70%, Yellow 70-90%, Red > 90%
- Alert configuration: "Notify me when I hit 80% of Food budget"
- Copy budgets from last month (one-click)
- Historical view: Which months did you overspend in each category?

**Connections**:
- Expense Tracker (reads transaction data)
- Notifications system (in-app alerts)

---

## Page 8: Algo Trading Signals (`/trading`)

**IMPORTANT NOTE in UI**: "These are AI-generated signals for educational purposes. Not financial advice. Always do your own research."

**Layout**: Full-width signal dashboard

**Signal Feed**:
- Each signal card: Stock | Signal (BUY/SELL/HOLD) | Indicator | Confidence | AI Commentary
- Color coded: Green = BUY, Red = SELL, Grey = HOLD
- Filter: by signal type, by indicator

**Technical Indicator Panel**:
For each watchlist stock:
- RSI (14-day) with overbought/oversold markers
- MACD line + signal line
- 20-day & 50-day Moving Average cross status
- Volume spike detection

**Signal Logic** (server-side, simple rule engine):
```
BUY signal when: RSI < 35 AND price > 50-day MA AND MACD crossover positive
SELL signal when: RSI > 70 AND price < 20-day MA AND MACD crossover negative
```

**AI Commentary per signal**:
Sends: {ticker, RSI value, MACD status, price vs MA} → Gemini → Plain English explanation

**Backtest Module** (stretch goal):
- Select strategy + stock + date range → simulate + show results

**Connections**:
- Watchlist Manager (`/trading/watchlist`)
- Stock detail page (click ticker → detail view)
- Stock price API (historical + current)

---

## Page 9: Watchlist Manager (`/trading/watchlist`)

- Add/remove stocks from watchlist
- Set price alerts (above/below threshold)
- See all active alerts
- Alert triggered → in-app notification badge

---

## Page 10: AI Advisor (`/ai-advisor`)

**Full-screen AI chat interface**

**Context injected automatically** (never raw data — only summaries):
```
User context: {
  portfolioSummary: "12 stocks, total value ₹4.2L, 18% gain overall",
  topHoldings: "Reliance 28%, Infosys 15%, HDFC 12%",
  expenseSummary: "Monthly avg ₹32,000, highest category: Food (₹8,000)",
  riskAppetite: "moderate"
}
```

**Suggested prompts** (chips at top):
- "What's wrong with my portfolio?"
- "How can I reduce my expenses by 20%?"
- "Explain my biggest losing stock"
- "Create a savings plan for ₹1 lakh goal"

**Chat history**: Saved per user, last 10 conversations accessible

---

## Page 11: Settings (`/settings`)

**Tabs**:
- Profile: name, email, avatar upload, currency, risk appetite
- Security: change password, active sessions, logout all
- Notifications: configure budget alert thresholds
- Data: export all data (JSON), delete account
- AI Preferences: what data AI can access (toggle each data type)

---

## Component Library (Shared)

| Component | Used In |
|---|---|
| `<KPICard />` | Dashboard, Portfolio |
| `<AIInsightCard />` | Dashboard, Expenses, Portfolio |
| `<StockMiniChart />` | Portfolio table, Watchlist |
| `<TransactionRow />` | Expenses list |
| `<AIChatWidget />` | All pages (floating) |
| `<AddTransactionModal />` | Dashboard, Expenses |
| `<LoadingSkeleton />` | All data-loading states |
| `<ErrorBoundary />` | All pages |
| `<ProtectedRoute />` | All auth-required routes |
| `<Sidebar />` | All authenticated pages |

---

## Page Connection Map

```
Landing
  └── Login / Register
        └── Dashboard (hub)
              ├── Portfolio → Stock Detail
              ├── Expenses → Budget Manager
              ├── Trading → Watchlist
              ├── AI Advisor
              └── Settings → Security
```

Every page shares: Sidebar, AIChatWidget, Notification system, Auth context.
