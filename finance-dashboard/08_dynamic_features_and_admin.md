# Dynamic Features, Auto-Tracking & Admin Panel
> What's free, what's not, and exactly how to build it.

---

## Feasibility Summary

| Feature | Free? | Method | Manual Input |
|---|---|---|---|
| Investment auto-tracking (stocks) | ✅ Free | Zerodha / Upstox / Angel One API | None |
| Mutual fund auto-tracking | ✅ Free | AMFI + MF Central API | None |
| Expense auto-import | ✅ Free | Gmail API (bank email parsing) | ~10% cash transactions |
| Real-time stock prices | ✅ Free (15-min delay) | Yahoo Finance unofficial API | None |
| Dynamic charts & cards | ✅ Free | Recharts + real data | None |
| Algo trading signals | ✅ Free | Calculated from price history | None |
| Scheduled auto-refresh | ✅ Free | Render/Railway cron workers | None |
| AI insights (daily) | ✅ Free | Gemini 1.5 Flash | None |
| Admin panel (full control) | ✅ Free | Custom React admin + feature flags | None |
| Self-maintaining CMS | ✅ Free | Strapi self-hosted or custom | None |
| SMS expense import (web) | ❌ Web limitation | Needs Android app | Workaround: Gmail |
| True real-time market data | ❌ Paid only | NSE official feed | Use 15-min delay |
| Cross-bank balance aggregation | ❌ Paid / Complex | Plaid/AA Framework | Workaround: Gmail |

**Result: ~85% of all desired features achievable completely free.**

---

## Part 1: Investment Auto-Tracking (Zero Manual Input)

### Primary: Broker APIs (Indian Market)

These APIs are free if the user has an account. Connect once via OAuth, get live data forever.

**Zerodha Kite Connect API**
- Free developer access at: https://kite.trade
- Returns: holdings, positions, order history, P&L, margins
- Auth: OAuth 2.0 (user logs in with Zerodha credentials → grants permission)
- Rate limits: 3 requests/second, unlimited daily
- Data: REAL portfolio data — what user actually owns, at real prices

**Upstox API v2**
- Free at: https://upstox.com/developer/api-documentation/
- Returns: portfolio, holdings, funds, order history
- Auth: OAuth 2.0

**Angel One SmartAPI**
- Free at: https://smartapi.angelbroking.com/
- Returns: holdings, positions, historical data, market data
- Historical data: up to 5 years free

**Implementation Plan:**
```javascript
// server/services/brokerService.js

// Step 1: User connects broker in Settings page (OAuth flow)
// Step 2: Store encrypted access token in MongoDB (never in frontend)
// Step 3: Background cron job refreshes portfolio every 15 minutes

async function getHoldingsFromZerodha(userId) {
  const token = await getDecryptedBrokerToken(userId, 'zerodha');
  const kite = new KiteConnect({ api_key: process.env.ZERODHA_API_KEY });
  kite.setAccessToken(token);
  return await kite.getHoldings(); // returns actual holdings with live P&L
}
```

**What becomes automatic:**
- Portfolio value updates in real-time (15-min polling)
- P&L calculated automatically
- New buys/sells appear without user doing anything
- Transaction history syncs automatically

### Mutual Fund Auto-Tracking (Free)

**AMFI India (completely free, no API key)**
```javascript
// NAV data updated daily at ~6pm
// URL: https://www.amfiindia.com/spages/NAVAll.txt
// Parse → update all MF holdings values automatically

// Example cron job (runs daily at 7pm):
// GET https://www.amfiindia.com/spages/NAVAll.txt
// Parse NAV for each fund user holds → update MongoDB → dashboard updates
```

**MF Central API (free, official)**
- https://www.mfcentral.com/
- Returns: consolidated account statement (all MFs across all AMCs)
- Requires user's PAN + OTP verification (one-time setup)

---

## Part 2: Expense Auto-Tracking (Gmail API — Free)

### Why Gmail, Not SMS

Web apps cannot read SMS (browser security restriction). But Gmail works perfectly:
- Every Indian bank (HDFC, ICICI, SBI, Axis, Kotak, Yes, IndusInd) sends email alerts for every transaction
- Google Pay, PhonePe, Paytm all send email receipts
- Gmail API is completely free (part of Google Workspace APIs)
- Same coverage as SMS, works on web

### How It Works

```
User connects Gmail in Settings (one-time OAuth)
    ↓
Background job runs every 30 minutes
    ↓
Searches Gmail for: label:inbox AND from:(alerts@hdfcbank.com OR noreply@icicibank.com ...)
    ↓
Reads unprocessed email alerts (since last check)
    ↓
Extracts: amount, merchant, date, transaction type using regex + Gemini
    ↓
Auto-creates transaction in expense tracker
    ↓
AI auto-categorizes: "Swiggy payment ₹340" → Food & Dining
    ↓
Marks email as processed (adds label "FinanceAI-Imported")
```

### Gmail Parsing Implementation

```javascript
// server/services/gmailService.js

const BANK_SENDERS = [
  'alerts@hdfcbank.com',
  'noreply@icicibank.com',
  'sbiatm@sbi.co.in',
  'alerts@axisbank.com',
  'alerts@kotak.com',
  'noreply@yesbank.in',
  'noreply@gpay.com',           // Google Pay
  'noreply@phonepe.com',
  'noreply@paytm.com'
];

// Regex patterns for Indian bank email formats
const PATTERNS = {
  hdfc: /Rs\.?\s*([\d,]+\.?\d*)\s+(?:debited|credited).*?(?:at|to|from)\s+([A-Za-z0-9\s]+)/i,
  icici: /INR\s+([\d,]+\.?\d*)\s+(?:debited|credited).*?(?:at|to)\s+([A-Za-z0-9\s]+)/i,
  gpay: /paid\s+Rs\.?\s*([\d,]+)\s+to\s+([A-Za-z0-9\s]+)/i,
  // ... more patterns
};

async function importNewTransactions(userId) {
  const gmailToken = await getDecryptedGmailToken(userId);
  const gmail = google.gmail({ version: 'v1', auth: gmailToken });
  
  // Get unprocessed bank emails since last import
  const messages = await gmail.users.messages.list({
    userId: 'me',
    q: `from:(${BANK_SENDERS.join(' OR ')}) -label:FinanceAI-Imported after:${lastImportDate}`
  });
  
  for (const message of messages.data.messages) {
    const email = await gmail.users.messages.get({ userId: 'me', id: message.id });
    const transaction = parseEmailToTransaction(email); // extract amount, merchant, date
    
    if (transaction) {
      // Use Gemini to auto-categorize (cheap — very short prompt)
      transaction.category = await geminiService.categorizeExpense(transaction.description);
      await Transaction.create({ ...transaction, userId, source: 'gmail_auto' });
      
      // Mark as processed
      await gmail.users.messages.modify({
        userId: 'me',
        id: message.id,
        requestBody: { addLabelIds: ['FinanceAI-Imported'] }
      });
    }
  }
}
```

**Coverage of Gmail auto-import:**
- ✅ Credit/debit card transactions (email alert per transaction)
- ✅ UPI payments (Google Pay, PhonePe, Paytm send emails)
- ✅ Bank transfers (NEFT/IMPS/RTGS — email confirmation)
- ✅ EMI deductions (bank alerts)
- ❌ Cash transactions (no digital trail — only ~5-10% of urban spending)
- ❌ If user has email alerts disabled (they can enable in bank app in 30 seconds)

**Result: 90%+ of transactions imported automatically. Near-zero manual input.**

---

## Part 3: Dynamic Charts & Cards (All Free)

All charts in FinanceAI are already using Recharts which renders dynamically. The issue was previously static/manual data feeding them. With broker APIs + Gmail auto-import, all charts become fully dynamic automatically:

| Chart | Data Source | Updates When |
|---|---|---|
| Portfolio value over time | Zerodha/Upstox API + MongoDB | Every 15 min (market hours) |
| P&L chart | Broker API | Every 15 min |
| Sector allocation pie | Broker holdings data | On every portfolio sync |
| Expense category bar | Gmail auto-import | Every 30 min |
| Cash flow (income vs expense) | Gmail auto-import | Every 30 min |
| Net worth over time | Portfolio + expenses combined | Daily |
| MF NAV chart | AMFI daily data | Daily at 7pm |
| Algo signal indicators | Calculated from price history | Every 15 min |

**Dashboard KPI cards (Net Worth, Portfolio Value, Expenses, Savings Rate) all update automatically — no user action required.**

### Scheduled Jobs Architecture (Free on Render/Railway)

```javascript
// server/jobs/scheduler.js

import cron from 'node-cron';

// Market hours refresh (9:15am – 3:30pm IST, Mon-Fri)
cron.schedule('*/15 9-15 * * 1-5', refreshAllPortfolios, { timezone: 'Asia/Kolkata' });

// Gmail expense import (every 30 min, all day)
cron.schedule('*/30 * * * *', importAllUserExpenses);

// Daily MF NAV update (7:30pm IST)
cron.schedule('30 19 * * 1-5', updateMutualFundNAVs, { timezone: 'Asia/Kolkata' });

// Daily AI insights generation (8am IST — ready when user wakes up)
cron.schedule('0 8 * * *', generateDailyInsightsForAllUsers, { timezone: 'Asia/Kolkata' });

// Signal generation (every 15 min, market hours)
cron.schedule('*/15 9-15 * * 1-5', regenerateAllSignals, { timezone: 'Asia/Kolkata' });
```

All of this runs automatically. The website maintains itself during market hours.

---

## Part 4: Admin Panel (Full Website Control Without Code)

### What Admin Controls

The admin panel lets you control the entire website from a UI — no code changes, no redeployment needed.

**Feature Flags** (toggle features on/off instantly):
```javascript
// Admin toggles "Trading Signals" OFF → feature disappears from all users' nav
// Admin toggles "Gmail Auto-Import" ON → feature appears for all users
// Admin changes "AI Daily Insights" from once/day to twice/day → cron updates

const featureFlags = {
  tradingSignals: true,
  gmailAutoImport: true,
  mutualFundTracking: true,
  algoBacktesting: false,    // not built yet — hidden from users
  maintenanceMode: false     // if true → shows maintenance page to all users
};
```

**Page/Component Visibility Control:**
- Show/hide any page in the sidebar
- Show/hide any dashboard widget (e.g., hide "Market Pulse" if NSE API is down)
- Reorder dashboard cards drag-and-drop
- Change page titles, descriptions without code

**Announcement System:**
- Create in-app banners ("Market holiday tomorrow — signals paused")
- Set banner display duration, color, dismissibility

**User Management:**
- View all registered users
- Ban/unban accounts
- See per-user AI quota usage
- Reset user data if requested

**API Health Monitor:**
- Live status of all connected APIs (Zerodha, Gmail, AMFI, Yahoo Finance, Gemini)
- If any API is down → admin sees red indicator → can toggle fallback mode

### Implementation: Custom React Admin (Free)

```
client/src/pages/admin/          # Only accessible to users with role: "admin"
  ├── AdminDashboard.jsx         # Overview: users, API health, active flags
  ├── FeatureFlags.jsx           # Toggle all features on/off
  ├── PageControl.jsx            # Show/hide pages, reorder sidebar
  ├── WidgetControl.jsx          # Dashboard widget management
  ├── UserManagement.jsx         # User list, ban, quota
  ├── Announcements.jsx          # Create/manage in-app banners
  └── APIHealth.jsx              # Live API status monitor
```

**Admin access control:**
```javascript
// User model: role field
role: { type: String, enum: ['user', 'admin'], default: 'user' }

// Middleware for admin routes
const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
  next();
};
```

**Feature flags stored in MongoDB** (not code):
```javascript
// FeatureFlag model
{
  name: String,           // "tradingSignals"
  enabled: Boolean,
  description: String,
  updatedAt: Date,
  updatedBy: ObjectId     // which admin changed it
}
```

**Frontend reads feature flags on app load** (cached for 5 min):
```javascript
// client/src/hooks/useFeatureFlag.js
const { data: flags } = useQuery(['featureFlags'], fetchFlags, { staleTime: 5 * 60 * 1000 });
const isEnabled = (name) => flags?.[name] ?? false;

// Usage anywhere in app:
const showTrading = useFeatureFlag('tradingSignals');
// If admin disables it → nav link disappears, /trading route returns 404
```

### Optional: Strapi as Headless CMS (Free, Self-Hosted)

For even more control (blog posts, marketing content, dynamic copy changes):
- Strapi is open source, runs free on Render
- Admin can change: page headings, feature descriptions, landing page copy — all from Strapi UI
- Frontend fetches from Strapi API instead of having text hardcoded

---

## Part 5: Self-Maintaining Architecture

With all of the above, here's what the website does on its own every day with no human intervention:

**During Market Hours (9:15am – 3:30pm IST):**
- Fetches updated stock prices for all users' portfolios every 15 min
- Recalculates P&L, portfolio value, signals every 15 min
- All dashboard charts update automatically (React Query polls on window focus)

**Throughout the Day:**
- Imports new transactions from Gmail every 30 min
- Auto-categorizes new expenses with AI
- Checks price alerts and creates in-app notifications

**Daily (automated):**
- Updates mutual fund NAVs at 7pm
- Generates fresh AI insights for all users at 8am (ready for morning check)
- Runs portfolio health analysis

**What requires human input (now <5% of interaction):**
- First-time broker connection (once, then automatic)
- First-time Gmail connection (once, then automatic)
- Cash transactions (no digital trail — genuinely irreducible)
- Setting financial goals / budgets (personal preferences)
- Reviewing and acting on AI suggestions

---

## Revised Tech Stack (Updated for Dynamic Features)

| Addition | Purpose | Cost |
|---|---|---|
| `kiteconnect` npm | Zerodha API client | Free |
| `upstox-js-sdk` | Upstox API client | Free |
| `googleapis` npm | Gmail API client | Free |
| `node-cron` | Scheduled background jobs | Free |
| `node-cache` or MongoDB TTL | Cache API responses | Free |
| `crypto` (built-in Node) | Encrypt broker tokens at rest | Free |

---

## Setup Flow for Users (One-Time)

```
1. Register / Google Login
2. Onboarding wizard (3 steps):
   Step 1: Connect your broker (Zerodha / Upstox / Angel One / Skip)
   Step 2: Connect Gmail for expense import (or Skip)
   Step 3: Set monthly income + budget preferences
3. Done — dashboard populates automatically within 2 minutes
```

After onboarding: user never needs to manually enter data again (except cash transactions).

---

## What NOT to Build (Saves Scope, No Free Solution)

| Feature | Why Skip |
|---|---|
| Cross-bank balance auto-sync | Requires RBI Account Aggregator license — not a 10-day build |
| Real-time (0-delay) price feed | All legitimate sources are paid |
| Automated trade execution | Regulatory and security risk; out of scope |
| SMS parsing on web | Browser cannot read SMS; Gmail covers same data |
