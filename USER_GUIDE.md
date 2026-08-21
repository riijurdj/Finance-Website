# FinanceAI — User Guide

A plain-English walkthrough of everything the app does and how to actually use it to
track and improve your finances. No jargon, no assumed knowledge — just what each
screen is for and how to get the most out of it.

---

## 1. What is FinanceAI?

FinanceAI is a personal finance tracker for Indian users. In one place it:

- Tracks your **net worth** — bank accounts, cash, investments, minus loans/credit cards
- Tracks your **spending and income** — manually, or auto-imported from Gmail/PDF/CSV
- Tracks your **investments** — stocks and mutual funds, with live prices
- Helps you set and hit **budgets and savings goals**
- Gives you an AI chat advisor that explains your numbers and can make small changes
  for you (with your confirmation)
- Scores your overall financial health out of 100 and tells you what to fix

All amounts are in ₹ (Indian Rupees), all dates/times are IST.

---

## 2. Getting started

1. **Register** with your name, email, and password (or sign in with Google).
2. You'll land on the **Dashboard** — it'll be empty at first, that's normal.
3. The fastest way to make the app useful is, in order:
   - Add your **Accounts** (bank, cash, FDs) and any **Liabilities** (loans, credit
     cards) — this is what makes your Net Worth number real instead of ₹0.
   - Add a few recent **Expenses/Income** via Quick Add.
   - If you hold stocks/mutual funds, add them under **Portfolio**.
   - Everything else (budgets, goals, AI insights) gets more useful once there's
     real data behind it.

There's also a **Demo** mode (linked from the landing page, no login needed) if you
just want to click around with pre-filled sample data first.

---

## 3. Dashboard — your daily home screen

This is what you see after logging in. Top to bottom:

- **AI Financial Brief** — a short, plain-English daily summary of how you're doing,
  written by AI but based only on numbers this app itself calculated (see §10 —
  the AI never invents numbers).
- **KPI cards**: Net Worth (tap to expand and see the breakdown + "why did this
  change"), Portfolio Value, This Month's Income, This Month's Expenses, Savings Rate.
- **Cash Flow chart** — income vs. expenses over time. Use the period selector
  (top right) to switch between this month / last 3 months / this year / etc.
- **Financial Health Score** — a score out of 100 with a breakdown of what's pulling
  it up or down (savings rate, emergency fund, debt, investing, diversification,
  spending control). Tap it to see the sub-scores.
- **Coming Up** — upcoming recurring bills/subscriptions with a due date.
- **Recent Activity** — your 5 newest transactions.
- **Market Pulse** — a quick snapshot of the broader market.
- **+ button (bottom right, or bottom-center on mobile)** — Quick Add a transaction
  from anywhere in the app.

---

## 4. Expenses & Budgets

**Expenses page** (`Expenses` in the sidebar):
- Add income/expense transactions manually, with a category, description, date,
  and optional tags.
- Leave the category blank and the app will **auto-categorize** it for you based on
  the description (a mix of keyword matching and AI).
- Search, filter by category/date range, and switch between the Expense and Income
  tabs.
- **Import CSV**: upload a bank statement export and the app will map columns and
  import transactions in bulk (skips ones you already have).
- **AI Suggestions** panel: nudges based on your recent spending patterns.

**Budgets page** (`Expenses → Budgets`):
- Set a monthly ₹ limit per category. A progress bar turns amber then red as you
  approach/exceed it.
- **Copy from last month** to avoid re-typing every month.
- If you've turned on email notifications, you'll get an email when a budget
  crosses 70% and 90% of its limit (see §11).

**Rules page**: teach the app to always categorize (and optionally tag) transactions
that contain a certain word — e.g. "whenever the description contains 'Swiggy',
categorize as Food & Dining and tag 'takeout'." Rules always win over auto-categorization.

**Categories** (`Settings → Categories`): the app ships with common built-in
categories, but you can add your own (e.g. "Pet Care") — they show up everywhere a
category is picked, right alongside the built-in ones.

---

## 5. Accounts, Liabilities & Net Worth

**Accounts page**: add every bank account, cash-in-hand, or fixed deposit you have,
with its current balance. Add **Liabilities** (credit cards, loans) the same way.

Your **Net Worth** on the Dashboard = all accounts + investments − all liabilities.
It's manual-entry — there's no live bank-account sync — so update balances
periodically for an accurate number. If you haven't added anything yet, the card
will say **"Not set"** instead of showing a misleading ₹0.

---

## 6. Portfolio (Stocks & Mutual Funds)

**Portfolio page**: add each stock or mutual fund holding (ticker, quantity, average
buy price). The app pulls live prices and shows your invested amount, current value,
and P&L (profit/loss).

- **Portfolio Health Score**: diversification, concentration risk, and
  performance vs. the NIFTY50 benchmark.
- **Import CSV**: currently supports Zerodha Console's holdings export only.
- **Stock Detail page**: tap any holding to see its price history and fundamentals.
- **AI Portfolio Analysis**: a plain-English read on your allocation.

> Note: this app does **not** place trades. It's a tracker, not a broker — you buy/sell
> through your actual broker and just record it here.

---

## 7. Goals

**Goals page**: set a savings target (e.g. "Emergency Fund — ₹3,00,000 by
Dec 2026"), your current progress, and how much you're contributing monthly. The
app tells you if you're **on track / at risk / behind**, and what monthly
contribution you'd actually need to hit the deadline.

---

## 8. Recurring Bills & Subscriptions

The app watches your transaction history and **suggests** things it thinks repeat —
a monthly rent payment, a Netflix charge, etc. On the **Recurring** and
**Subscriptions** pages:

- **Keep** a suggestion to turn it into a tracked item (shows up on the Dashboard's
  "Coming Up" widget once it has a next-due date).
- **Ignore** a suggestion you don't want tracked — it won't be suggested again
  (you can undo this in `Settings → Data → Ignored suggestions`).
- Or just **add one manually** if the app hasn't spotted it yet.

Subscriptions and Recurring bills are the same underlying feature — Subscriptions is
just the "these are subscriptions specifically" filtered view.

---

## 9. Financial Inbox — automatic transaction import

This is the "stop typing every transaction by hand" feature. Three ways in:

1. **Gmail auto-import**: connect your Gmail account (read-only access) and the app
   scans for bank/UPI transaction alert emails, extracts the amount/merchant/date,
   and drops them into a review queue. **Nothing is added automatically** — you
   confirm or reject each one. Runs automatically once a day, or hit "Sync now."
   > If Gmail won't connect and you see a Google "app hasn't been verified" or
   > "access blocked" screen, this is a one-time Google Cloud Console setup step
   > (adding your account as an approved tester) — not something wrong with your
   > data. Ask whoever manages the app's Google project to fix it if you're not
   > the owner.
2. **Upload a bank statement PDF**: currently supports HDFC Bank savings-account
   statements. Same review-queue flow.
3. **CSV import**: see §4 (Expenses page).

Every source feeds the same review queue, and duplicate detection runs across all
three so re-uploading the same statement (or having Gmail and a PDF both catch the
same transaction) won't double-count it.

---

## 10. AI Advisor

A chat interface (`AI Advisor` in the sidebar) that answers questions about your
finances — "why did my spending go up?", "how's my savings rate trending?", "should
I be worried about my debt?" — using only the numbers this app has already computed
for you. It never fabricates a number.

**What it can do for you (with your confirmation):**
- Adjust a budget limit for a category
- Create a new savings/investment goal

When you ask for one of these, the AI proposes it as a card in the chat with
**Confirm** / **Cancel** buttons — nothing changes until you tap Confirm. You also
get a **60-second Undo** window after confirming, in case you change your mind.

**What it currently can't do via chat** (a known limitation, not a bug): asking it
to "add an expense" or "log a transaction" won't produce a confirm button, because
adding transactions isn't one of the two actions the AI is currently wired to
propose — for now, add transactions via the **Quick Add** button (§3) or the
Expenses page instead. This is a planned expansion, not something broken.

---

## 11. Notifications

If email notifications are configured (via Resend), you'll get an email when a
budget crosses 70%/90% of its limit for a category, once per threshold per month.

> Stock buy/sell alert emails and an IPO tracker are **not built yet** — if you were
> expecting those, they're on the feature backlog, not a bug. The closest thing that
> exists today is the **Market Signals** page (below), which you have to check
> manually — it doesn't email you.

---

## 12. Market Signals & Watchlist

**Market Signals page**: rule-based BUY/SELL/HOLD signals for stocks on your
watchlist, based on RSI, MACD, moving averages, and volume — plus a **Track Record**
(how these signals have actually performed historically) and a **Backtest** tool to
test the rules against past data yourself.

**Watchlist page**: add stocks you want to keep an eye on, and set price alerts
(above/below a threshold) — these show as a badge in the sidebar when triggered, but
are **not** emailed to you currently.

> This is a rule-based signal engine, not AI-driven fundamental/technical analysis —
> deliberately kept as "here's what a simple, transparent rule says" rather than a
> black-box AI recommendation. A deeper AI-based analysis feature is not built yet.

---

## 13. Settings

- **Profile**: name, risk appetite.
- **Security**: change password, log out of all devices.
- **Tags**: manage the free-form labels you can attach to transactions.
- **Categories**: manage your custom expense categories (§4).
- **Data**:
  - **Export as JSON** — every piece of data this app has for you, downloadable.
    *(A dedicated Excel/PDF export button isn't built yet — the JSON export today is
    the way to get your data out; you can open it in Excel/Sheets by importing it as
    JSON, or ask someone to convert it for you.)*
  - **Restore ignored suggestions** — undo any Recurring/Subscription suggestions
    you'd dismissed.
  - **Wipe my data** — deletes everything (transactions, accounts, holdings, etc.)
    but keeps your login — a clean slate without losing your account.
  - **Delete account** — permanently deletes everything, including your login.

---

## 14. Tips for actually using this well

- **Add accounts/liabilities first.** Net Worth means nothing until it's populated.
- **Let auto-categorization + Rules do the work.** Set up 3-4 Rules for your most
  frequent merchants (Swiggy, Uber, rent, etc.) once, and most future transactions
  will categorize themselves correctly.
- **Connect Gmail or use CSV import** instead of typing every transaction by hand —
  it's built specifically so you review, don't retype.
- **Check the Financial Health Score's sub-scores**, not just the headline number —
  the breakdown tells you exactly which lever to pull (e.g. "diversification" low
  means your portfolio is too concentrated in one stock/sector).
- **Set a Goal with a target date**, not just an amount — that's what makes the app
  tell you the actual monthly pace you need, instead of just a progress bar.
- **Ask the AI Advisor "why" questions** ("why did my savings rate drop?") — it's
  built to answer those specifically, using the same analytics data the Health
  Score is built from.
- **Review the Financial Inbox regularly** if you've connected Gmail or upload
  statements — items sit in the queue until you confirm/reject them, they don't
  auto-post.

---

## 15. Known gaps (so you don't think something's broken)

These are real, acknowledged missing features — not bugs:

| Missing today | Closest thing that exists |
|---|---|
| Excel/PDF dashboard export | JSON export (Settings → Data) |
| IPO tracker + email alerts | None yet |
| Stock buy/sell email alerts | Watchlist price alerts (in-app badge only, no email) |
| AI-based fundamental/technical stock analysis | Rule-based Market Signals (RSI/MACD/MA) |
| AI chat can "add an expense" for you | Use Quick Add or the Expenses page directly |
| Broker CSV import beyond Zerodha | Zerodha Console export only |
| Bank statement PDF import beyond HDFC | HDFC savings-account statements only |
| Live bank account sync | Manual balance entry (Accounts page) |

If you hit something else that seems missing or broken, that's useful to know —
flag it and it can be scoped into a future sprint.
