# 9-Sprint Product Plan — FinanceAI v2
> Supersedes `05_10day_sprint_plan.md` as the active execution plan. That plan built the engineering foundation (auth, portfolio, expenses, AI chat, trading signals, settings, PWA — all still in place and being extended, not rebuilt). This plan builds the *product* on top of it, per `17_product_strategy.md`.
> Each sprint here bundles what would have been ~10 granular day-prompts into one continuous build-and-verify session — the same pace this project actually ran at for Days 10-15 (several related features, built, tested, and live-verified in one push). Budget roughly 3-6 hours per sprint, not 10 separate 1-2hr days.
> Stack: unchanged (MERN + Gemini). Cost target: unchanged — ₹0/month, see `17_product_strategy.md` §17.

---

## Before Sprint 1 — Setup Checklist (15 min one-time)

- [ ] No new third-party accounts needed for Sprints 1-2 (pure app-side work)
- [ ] Before Sprint 3: add the `gmail.readonly` OAuth scope to the existing Google Cloud OAuth consent screen (Console → APIs & Services → OAuth consent screen → Scopes) — the existing `google.adapter.js`/login flow is unaffected, this is an additive scope
- [ ] Before Sprint 4: none — `pdf-parse` is a plain npm install, no account needed
- [ ] Before Sprint 8: none — AMFI NAV data is a public, unauthenticated file download; broker CSV import needs no API access, just an exported file from the user
- [ ] Re-read `17_product_strategy.md` in full before Sprint 1 — every sprint below assumes that document's architecture (deterministic analytics feeding Gemini, never the reverse; Financial Inbox as the shared review surface for Sprints 3-4; the P0-P4 priority table)

---

## Sprint 1 — Financial Truth: Real Net Worth Engine (4 hrs)

**Goal**: Net worth stops being a lie. `dashboard.service.js`'s `netWorth: portfolioSummary.currentValue` becomes `Σ(Account.balance) + Σ(Holding.currentValue) − Σ(Liability.balance)`, per `17_product_strategy.md` §5-6.

**Reality check this sprint fixes**: `01_requirements_analysis.md` FR-DASH-01 defines net worth as total assets − total liabilities; the current implementation has never included cash, bank, or liability data because those entities don't exist yet. See `17_product_strategy.md`'s Reality Check appendix.

### Claude Code prompt:
```
Build the Financial Truth feature per finance-dashboard/17_product_strategy.md §5-6.

Backend:
- New Account model (server/models/Account.model.js): userId, name, type
  (enum: bank, cash, fd, other_asset), balance, institution (optional string),
  lastUpdated. Manual-entry only for now — no bank sync exists yet.
- New Liability model (server/models/Liability.model.js): userId, name, type
  (enum: credit_card, personal_loan, emi, other), balance, minimumPayment (optional).
- Full layered module for both (repository extends BaseRepository, service,
  controller, validator, routes) — mirror the existing holding.* pattern exactly.
  Routes: /api/v1/accounts (CRUD), /api/v1/liabilities (CRUD). Auth-protected,
  userId-scoped like every other repository.
- Update dashboard.service.js: netWorth = sum(accounts.balance) +
  portfolioSummary.currentValue - sum(liabilities.balance). Add a new
  `assetsBreakdown: { cash, investments, other }` and `liabilitiesTotal` to the
  summary response so the frontend can show the breakdown, not just one number.
- Update server/utils/toSafeUser.js-adjacent cascade-delete pattern: add
  Account/Liability to settings.service.js's deleteAccount cascade and
  exportData aggregation (both already exist — extend them, don't rebuild).

Frontend:
- New client/src/pages/Accounts.jsx: two sections (Assets, Liabilities), each a
  list of cards with add/edit/delete, following the existing Watchlist/Holdings
  table patterns for consistency.
- Dashboard's Net Worth KPI card now shows the real computed number, with a
  breakdown on click/expand (Cash + Investments + Other − Liabilities).
- Add "Accounts" to the sidebar/mobile nav.
- Write tests for the new net-worth calculation (known-value cases: verify a
  user with ₹5L stocks + ₹3L bank + ₹2L FD + ₹1L cash − ₹4L liabilities
  computes exactly ₹7L, matching 17_product_strategy.md's own worked example).

Run the security-check skill against every new file. Live-verify in browser:
add a bank account, a liability, confirm the Dashboard's net worth number
updates correctly and matches manual arithmetic.
```

**You do**: nothing — no new external accounts needed.
**Deliverable**: Net Worth on the Dashboard is provably correct against manual arithmetic, not just "portfolio value" relabeled.

---

## Sprint 2 — Goals (3 hrs)

**Goal**: Goals exist. Per `17_product_strategy.md` §11 — a goal is a projection (required pace, projected completion), not a static target number.

**Reality check**: `01_requirements_analysis.md` mentions goal progress tracking; zero goal-related code exists anywhere in the current codebase.

### Claude Code prompt:
```
Build the Goals feature per finance-dashboard/17_product_strategy.md §11.

Backend:
- New Goal model (server/models/Goal.model.js): userId, name, targetAmount,
  currentAmount, targetDate (optional), category (optional, for linking to a
  budget category later), createdAt.
- Full layered module (repository/service/controller/validator/routes) at
  /api/v1/goals, mirroring the Budget module's patterns.
- goal.service.js computes, per goal: progressPct, remaining amount, and EITHER
  requiredMonthlyContribution (if targetDate is set — remaining / months-left)
  OR projectedCompletionDate (if not set — based on the average monthly
  contribution rate observed from currentAmount's growth, or a manually-entered
  monthly contribution field if that's simpler to implement correctly this
  sprint). Status field: on_track / behind / at_risk based on comparing actual
  vs. required pace.
- Add Goal to settings.service.js's cascade-delete and data export, same as
  Sprint 1's Account/Liability additions.

Frontend:
- New client/src/pages/Goals.jsx: goal cards showing target, current, progress
  bar, required pace vs actual pace, status badge (reuse the SignalBadge-style
  color pattern: green=on_track, amber=at_risk, red=behind).
- Add/edit goal modal.
- Add "Goals" to nav.

Tests: goal-service unit tests covering the required-pace and
projected-completion math with known-value examples (mirror
finance-dashboard/17_product_strategy.md's Emergency Fund worked example:
₹3,00,000 target, ₹1,84,000 current, ₹12,000/month actual contribution →
verify the required-pace and status-vs-pace numbers match).

Security-check skill on all new files. Live-verify: create a goal with a
target date, confirm required-monthly-contribution and on-track/behind status
compute correctly against manual arithmetic.
```

**You do**: nothing.
**Deliverable**: a real Goals page where the numbers are provably correct, not decorative.

---

## Sprint 3 — Financial Inbox: Gmail Auto-Import (6 hrs)

**Goal**: The first real automated data-ingestion pipeline. Per `17_product_strategy.md` §8-9 — Gmail → parse → dedup → review queue → confirmed Transaction. This is the single highest-priority feature identified in the strategy doc's Reality Check.

**Reality check**: fully designed with code sketches in `09_compensation_strategies_and_ai_agent.md` §Layer 1, zero of it built. `Transaction.model.js`'s `source: 'gmail_auto'` enum value has never once been set by real code.

### Claude Code prompt:
```
Build Gmail Auto-Import per finance-dashboard/17_product_strategy.md §8-9.
Read 09_compensation_strategies_and_ai_agent.md's Layer 1 section for the
original intent, but note per 17_product_strategy.md's Reality Check that none
of it was ever implemented — build this from scratch against the current
codebase, not against any old partial implementation.

Prerequisite (confirm before starting): the gmail.readonly OAuth scope has
been added to the Google Cloud OAuth consent screen per this plan's setup
checklist. Existing login-via-Google flow (google.adapter.js) must be
unaffected — this is a separate, additive scope requested only when a user
opts in to Gmail import, not at login time.

Backend:
- New server/adapters/gmail.adapter.js: fetches recent messages via the
  Gmail API (readonly scope) matching bank/UPI transaction-alert patterns
  (subject/sender heuristics — start with common Indian bank alert formats:
  "debited", "credited", "transaction alert", sender domains like
  @hdfcbank.net, @icicibank.com, etc. Document the exact patterns matched, this
  will need tuning).
- New TransactionCandidate model (server/models/TransactionCandidate.model.js):
  userId, rawSource ('gmail'), extractedAmount, extractedMerchant,
  extractedDate, suggestedCategory, confidence (high/low), status (pending/
  confirmed/rejected), rawSnippet (the parsed text, for user review — never the
  full raw email body, per the project's existing "never log full transaction
  descriptions" discipline).
- Parser: regex-based extraction of amount/merchant/date from email subject +
  snippet. Route each candidate through the EXISTING hybrid categorization
  strategy (server/strategies/categorization/hybrid.strategy.js — already
  built, do not rebuild) for suggestedCategory.
- Deduplication: before creating a candidate, check existing Transactions for
  the same userId with matching amount + date within a small window (e.g. ±1
  day) + fuzzy description similarity. Skip candidates that already exist as
  confirmed transactions. This is new logic — nothing like it exists in the
  codebase yet.
- New routes: POST /api/v1/inbox/sync-gmail (triggers a fetch+parse pass),
  GET /api/v1/inbox (list pending candidates), POST /api/v1/inbox/:id/confirm
  (creates a real Transaction with source: 'gmail_auto', matching the schema's
  existing enum value), POST /api/v1/inbox/:id/reject. All auth-protected,
  userId-scoped.
- Gmail's OAuth access/refresh tokens must be encrypted at rest — use the
  existing AES-256-GCM encryption utility pattern the project's coding rules
  already mandate for broker/Gmail tokens (server/utils/encryption.js is
  referenced in CLAUDE.md's non-negotiable rules — if it doesn't exist yet,
  build it now, it's a hard requirement before storing any Gmail token).

Frontend:
- New client/src/pages/FinancialInbox.jsx: "N new financial events found",
  card per candidate (source icon, extracted amount/merchant/category,
  confidence badge), Confirm/Reject actions per card, "Confirm All High
  Confidence" bulk action.
- "Connect Gmail" flow: a settings toggle that requests the additional OAuth
  scope, stores the token (encrypted), and offers a manual "Sync now" trigger
  (no live push/webhook this sprint — polling/manual sync is enough to prove
  the pipeline).

Tests: dedup logic (exact-match skip, near-match skip, genuinely-new-transaction
passes through), candidate-to-confirmed-transaction flow, token encryption.

Security-check skill — pay special attention to: token encryption at rest,
never logging raw email content, userId scoping on every new query. Live-
verify with a real Gmail account: connect, sync, confirm at least one real
parsed transaction end-to-end.
```

**You do**: add the `gmail.readonly` scope in Google Cloud Console (per setup checklist) before starting; connect your own Gmail account during live verification.
**Deliverable**: a real transaction, parsed from a real email, reviewed and confirmed through the Financial Inbox — not a mocked demo.

---

## Sprint 4 — Statement Import: Bank PDF Parsing (4 hrs)

**Goal**: The second Financial Inbox source. Per `17_product_strategy.md` §8-9 — upload a bank statement PDF, extract transactions, route through the same review queue Sprint 3 built.

**Reality check**: `09_compensation_strategies_and_ai_agent.md` §Layer 2 names a specific library and includes a working code sketch. None of it exists in the repo — no upload route, no PDF dependency installed.

### Claude Code prompt:
```
Build Bank Statement PDF Import per finance-dashboard/17_product_strategy.md
§8-9, sharing the TransactionCandidate model and Financial Inbox review UI
built in Sprint 3 — this is a second ingestion source feeding the same queue,
not a separate feature.

Backend:
- Install pdf-parse (free, open-source, no account needed) and multer (file
  upload handling — check if already installed, likely not).
- New route POST /api/v1/inbox/upload-statement (multipart file upload,
  auth-protected). Validate file type/size before processing.
- Parser: extract raw text via pdf-parse, then bank-format detection + regex
  extraction. Scope to 1-2 real formats to start (pick based on whichever
  bank's statement format is easiest to get a real sample of) rather than
  attempting universal coverage in one sprint — note explicitly in the
  checkpoint which banks are supported and which are a known gap.
- Feed extracted rows through the same dedup + categorization +
  TransactionCandidate pipeline Sprint 3 built — do not duplicate that logic.
- Uploaded PDF files are processed in-memory and discarded, never persisted to
  disk/storage — no file-storage service is configured for this project (per
  CLAUDE.md's existing note on avatar upload being deferred for the same
  reason), and there's no product reason to retain the original file once
  parsed.

Frontend:
- Add a "Upload Statement" drag-drop control to the Financial Inbox page
  (client/src/pages/FinancialInbox.jsx from Sprint 3) — same review queue
  handles both Gmail and PDF-sourced candidates, distinguished by a source
  icon/label.
- Progress feedback during parse ("Detecting bank... Parsing N transactions...
  N new, N already exist (skipped)").

Tests: PDF parsing against a sample statement (real or realistic synthetic —
never commit a real personal statement to the repo, generate a synthetic one
matching the target format's structure for the test fixture), dedup against
Sprint 3's existing logic (a transaction already imported via Gmail should be
skipped if the same one appears in an uploaded statement).

Security-check skill — confirm uploaded files are never written to disk/logged,
size limits are enforced (prevent a trivial DoS via huge uploads), and
auth/userId scoping is correct on the new route. Live-verify: upload a real
bank statement PDF, confirm transactions are extracted and reviewable.
```

**You do**: have a real bank statement PDF ready for live verification (or a synthetic one matching a real format).
**Deliverable**: Financial Inbox now has two working ingestion sources feeding one review queue.

---

## Sprint 5 — Financial Intelligence: Deterministic Analytics Engine + Health Score (5 hrs)

**Goal**: Per `17_product_strategy.md` §7 and §10 — build the analytics layer that computes real facts, so Gemini has something true to explain instead of reasoning from raw aggregates inline in a prompt.

### Claude Code prompt:
```
Build the deterministic analytics engine and Financial Health Score per
finance-dashboard/17_product_strategy.md §7 and §10. Hard rule from that
document: every number here is computed by our own code — Gemini is never
asked to produce a score or a fact, only to narrate one already computed.

Backend:
- New server/analytics/ directory, one pure-function module per analyzer
  (matching signal.service.js's existing pattern of exporting pure calculation
  functions for direct unit testing):
  - savingsAnalyzer.js: savings rate trend, month-over-month delta
  - spendingAnalyzer.js: category-level month-over-month deltas ("why did
    expenses increase" breakdown — Food +₹3,240, Shopping +₹2,100, etc.)
  - portfolioAnalyzer.js: return, volatility basics
  - concentrationAnalyzer.js: sector/asset-class concentration vs. a
    recommended range (reuse the sector-grouping logic already in
    Portfolio.jsx's groupBy, moved server-side)
  - goalAnalyzer.js: aggregate on-track/behind status across all goals
  - anomalyDetector.js: flag transactions/categories that deviate
    significantly from the user's own historical average (simple statistical
    threshold, e.g. > N standard deviations or > X% above 3-month average —
    document the exact method used)
  - recurringExpenseDetector.js: detect actual recurring patterns from
    transaction history (same merchant/amount appearing on a regular cadence)
    — this is the real version of the isRecurring flag that today is only a
    manual checkbox with no detection behind it
- financialHealthScore.service.js: combines the analyzers into sub-scores
  (Savings, Emergency Fund, Debt, Investing, Diversification, Spending
  Control per 17_product_strategy.md §7) and an overall 0-100 score, plus a
  one-line deterministic explanation of what moved the score since last
  calculation.
- New endpoints: GET /api/v1/analytics/health-score, GET
  /api/v1/analytics/spending-breakdown, GET /api/v1/analytics/net-worth-change
  (the "why did X change" breakdowns from 17_product_strategy.md §7/§10's
  worked examples). All auth-protected, userId-scoped, all read-only.

Frontend:
- Financial Health Score widget (score + sub-score breakdown) on the
  Dashboard.
- "Why did this change?" expandable breakdown wherever a summary number
  already exists (net worth, monthly expenses) — clicking shows the analyzer
  output, e.g. the Food/Shopping/Transport delta table from
  17_product_strategy.md §14's worked example.

Tests: unit tests for every analyzer with known-value fixtures (mirror
signal.calculations.test.js's approach of hand-computable synthetic inputs),
and a health-score test confirming the overall score is a deterministic
function of its inputs — running it twice on identical data must produce the
identical score.

Security-check skill on all new files. Live-verify: confirm the health score
and spending-breakdown numbers match manual arithmetic against real seeded
data.
```

**You do**: nothing.
**Deliverable**: a Health Score and "why" breakdowns that are provably deterministic — same inputs always produce the same output, no LLM variance.

---

## Sprint 6 — AI Financial Brief + Copilot Upgrade (4 hrs)

**Goal**: Per `17_product_strategy.md` §10 — give the user a reason to open the app on a day they didn't plan to, and upgrade the existing AI Advisor to reason over Sprint 5's real analytics instead of ad-hoc aggregation.

### Claude Code prompt:
```
Build the AI Financial Brief and upgrade the AI Copilot per
finance-dashboard/17_product_strategy.md §4 and §10.

Backend:
- New function in server/services/ai.service.js: getFinancialBrief(userId).
  Pulls Sprint 5's analytics engine output (health score delta, net worth
  delta, savings rate delta, top 2-3 anomalies/insights), builds the SAME
  anonymized-summary pattern every other ai.service.js function already uses
  (never raw amounts tied to specific merchants beyond category-level
  aggregates — follow the exact anonymization boundary documented in
  finance-dashboard/compressed/ai-integration.md), sends to Gemini for the
  narrative wrapper, wraps the call in the existing #callGemini graceful-
  degradation pattern. Cache once per IST day, same pattern as
  getDailyInsights (which this function effectively replaces/upgrades — check
  whether to keep both or consolidate).
- Upgrade chatWithAdvisor's system-instruction context to pull from Sprint 5's
  analytics engine (health score, concentration, recent anomalies) instead of
  the current raw ad-hoc aggregation — same anonymization discipline applies.
- New route: GET /api/v1/ai/financial-brief.

Frontend:
- Financial Brief card, shown prominently on Dashboard first-load (replaces or
  sits alongside the existing AIInsightsPanel — decide based on which reads
  better, they may be the same feature renamed).
- Update AI Advisor's suggested prompts to reflect what the upgraded context
  can actually answer well (e.g. "Why did my savings rate drop?" now has a
  real analytics-backed answer, not just an LLM guess).

Tests: verify the Financial Brief's anonymization boundary the same way
ai.service.test.js already tests analyzePortfolio — assert raw
merchant/amount data never appears in the Gemini prompt, only the aggregated
facts from Sprint 5's analyzers.

Security-check skill — this is a Gemini-touching feature, so the anonymization
check is the priority. Live-verify: confirm the Brief's narrative correctly
reflects real analytics numbers (spot-check against Sprint 5's endpoints
directly).
```

**You do**: nothing.
**Deliverable**: opening the app produces a real, factually-grounded morning brief — not a static empty dashboard.

---

## Sprint 7 — AI Actions: Confirm / Audit / Undo (4 hrs)

**Goal**: Per `17_product_strategy.md` §10 — the AI agent, built last and small on purpose. The security shape (explicit confirmation, audit log, 60s undo, no arbitrary external calls, no cross-user access) was already designed correctly in `09_compensation_strategies_and_ai_agent.md`; this sprint finally builds it.

**Reality check**: the security design is genuinely good and pre-existing in the docs — but zero of the actual confirm/audit/undo/execute machinery exists. The current AI Advisor is read-only chat.

### Claude Code prompt:
```
Build the AI Actions framework per finance-dashboard/17_product_strategy.md
§10, using the security model already designed in
09_compensation_strategies_and_ai_agent.md (explicit confirmation, audit
logging, 60-second undo, no arbitrary external calls, no cross-user access —
keep all of that, it's correct, it's just never been built).

Backend:
- New AuditLog model (server/models/AuditLog.model.js): userId, actionType,
  payload, status (proposed/confirmed/executed/undone/expired), createdAt,
  undoExpiresAt.
- New action.service.js with a SMALL, explicit allow-list of action types —
  start with exactly these three, do not generalize beyond them this sprint:
  1. adjust_budget_limit (category, newLimit)
  2. create_goal / update_goal (delegates to Sprint 2's goal.service.js)
  3. delete_duplicate_transaction (transactionId — only allowed if the
     transaction was actually flagged as a likely duplicate by Sprint 3/4's
     dedup logic, never an arbitrary delete)
  Each action: propose() validates + creates a 'proposed' AuditLog entry
  (no mutation yet), confirm() executes the actual mutation via the EXISTING
  service methods (budgetService/goalService/transactionRepo — never
  duplicate mutation logic, always delegate), marks 'executed', sets
  undoExpiresAt = now + 60s. undo() within the window reverses the mutation
  and marks 'undone'.
- New routes under /api/v1/ai/actions: POST /propose, POST /:id/confirm,
  POST /:id/undo. Auth-protected, userId-scoped — an action proposed by user A
  can never be confirmed by user B, verify this explicitly in tests.
- Wire chatWithAdvisor to recognize action-shaped requests ("set my food
  budget to ₹7,000") and respond with a proposed action instead of just text —
  this needs a small addition to the Gemini prompt/response contract to
  distinguish "explain" replies from "propose an action" replies (e.g. a
  structured JSON field the frontend can detect, rather than parsing free text).

Frontend:
- In the AI Advisor chat, when the AI proposes an action, render a
  confirmation card in the message stream ("FinanceAI wants to: change your
  Food budget from ₹8,000 → ₹7,000. [Cancel] [Confirm]") instead of a plain
  text bubble.
- After confirm, show an undo toast for the 60-second window.

Tests: the cross-user rejection case is critical — write an explicit test
proving user B cannot confirm/undo user A's proposed action. Test the full
propose → confirm → undo cycle for each of the 3 action types, including that
undo genuinely reverses the mutation (re-read the budget/goal/transaction
state after undo and confirm it matches pre-confirm state).

Security-check skill — this is the highest-risk sprint in the whole plan
(it's the first feature that lets AI output cause a real mutation). Do not
relax the userId-scoping or confirmation-required checks for convenience.
Live-verify the full propose/confirm/undo cycle for at least one action type.
```

**You do**: nothing.
**Deliverable**: a real AI action, proposed by Gemini, confirmed by the user, executed, and reversible — with an audit trail proving it never bypassed confirmation.

---

## Sprint 8 — Investment Intelligence (5 hrs)

**Goal**: Per `17_product_strategy.md` §12 (P2 tier) — Portfolio Health, benchmark comparison, and the free/feasible version of broker sync (CSV import, not a live API integration — see `17_product_strategy.md` §9's explicit scope decision) and mutual fund tracking.

### Claude Code prompt:
```
Build Investment Intelligence per finance-dashboard/17_product_strategy.md
§9 and §12. Two explicit scope boundaries from that document, do not exceed
them this sprint: broker sync is CSV import only (no live broker API/OAuth
integration — that's a real regulatory and access-approval undertaking, out
of scope); no custom Account Aggregator integration of any kind.

Backend:
- Portfolio Health Score: extend Sprint 5's concentrationAnalyzer with
  risk/performance sub-scores, combine into a 0-100 score following the same
  deterministic-only rule as the Financial Health Score (Gemini explains,
  never computes).
- Benchmark comparison: the app already has MARKET_INDICES.NIFTY50 and
  getIndexQuote in stock.service.js/yahooFinance.adapter.js — use these, don't
  rebuild. Fetch NIFTY50's return over the same period as the portfolio's
  holding period, compute alpha (portfolio return − benchmark return).
- Broker CSV import: new route accepting an uploaded CSV export (support
  Zerodha's and/or Groww's common export column format — pick based on
  whichever's easiest to get a real sample of), parse rows into Holding
  creation calls, dedup against existing holdings by ticker (skip if a holding
  with the same ticker already exists, or offer to merge — decide the simpler
  correct behavior and document the choice).
- Mutual fund NAV: Holding.model.js's assetClass already includes
  'mutual_fund' — it just has no real price-lookup path today (MF holdings
  currently silently use the same Yahoo-Finance-ticker lookup path meant for
  equities, which doesn't work for MF scheme codes). Add a NAV lookup path:
  fetch AMFI's public daily NAV file (free, no auth), match by scheme code,
  use that instead of the equity price path when assetClass === 'mutual_fund'.

Frontend:
- Portfolio Health widget (mirrors the Financial Health Score widget's style)
  on the Portfolio page.
- Benchmark comparison chart/stat (portfolio return vs. NIFTY50 vs. alpha).
- "Import from Broker" CSV upload flow on the Portfolio page, reusing the
  drag-drop pattern from Sprint 4's statement upload.
- MF holdings now show a real current price/value instead of a broken/
  placeholder equity-path lookup.

Tests: benchmark alpha calculation (known-value fixture), CSV parsing +
dedup-by-ticker, MF NAV lookup path (mock the AMFI fetch, verify correct
scheme-code matching).

Security-check skill. Live-verify: upload a real or synthetic broker CSV,
confirm holdings import correctly; add a mutual fund holding, confirm its
price comes from the AMFI NAV path, not a broken equity lookup.
```

**You do**: have a broker CSV export (real or synthetic, matching a real export format) ready for live verification.
**Deliverable**: Portfolio Health Score, a real benchmark comparison, working broker CSV import, and mutual funds that actually price correctly (a real bug in the current app, quietly fixed as part of this sprint).

---

## Sprint 9 — Market Signals Credibility, Demo Mode, Landing Repositioning (5 hrs)

**Goal**: Per `17_product_strategy.md` §12/§14 — Trading Signals gets renamed and earns its "AI" framing with an actual track record, and the product gets a demo experience and a landing page that reflects the new north star instead of the old feature-collection pitch.

**Reality check**: `Signal.model.js` is a 15-minute TTL cache — it holds only the current signal, never history. No backtest engine, no forward-performance tracking exists anywhere in the codebase despite being mentioned as a stretch goal in `02_pages_and_features.md`.

### Claude Code prompt:
```
Build Market Signals credibility + Demo Mode + Landing repositioning per
finance-dashboard/17_product_strategy.md §12 and §16, and rename per §12's
"don't oversell an unproven rule engine" guidance from the strategy review.

Backend:
- Rename "Trading Signals" → "Market Signals" throughout nav/UI copy (routes
  and underlying signal.service.js logic are unchanged — this is framing, not
  a rebuild).
- New SignalHistory model (server/models/SignalHistory.model.js) — distinct
  from the existing Signal cache (which stays a 15-min TTL cache for serving
  the live signal, unchanged). SignalHistory is a PERMANENT snapshot: every
  time generateSignal computes a new BUY/SELL signal (not HOLD), append a
  SignalHistory row (ticker, signal, price-at-generation, generatedAt).
- New scheduled job (server/jobs/, registered in scheduler.js per the existing
  node-cron pattern) that, daily, checks SignalHistory rows from 1/5/20 days
  ago and records the ticker's forward return at that horizon.
- New endpoint GET /api/v1/signals/track-record: aggregate win rate (% of
  historical BUY signals with positive forward return), average return, and a
  simple profit-factor calculation across all recorded signal history.
- Backtesting: a simple historical simulation endpoint —
  POST /api/v1/signals/backtest {ticker, startDate, endDate} — runs the
  EXISTING applySignalRules/calculateRSI/calculateMACD pure functions (already
  exported and unit-tested from Day 9, do not rebuild them) against historical
  price data for the given range, returns the simulated trade log and
  aggregate performance. This reuses Day 9's calculation functions verbatim —
  the only new code is the historical-data walk and trade-log aggregation.
- Demo Mode: a seeded fictional dataset (one demo user with realistic-looking
  net worth, portfolio, expenses, goals, and signal history) plus a public
  route (e.g. GET /api/v1/demo/dashboard, etc. — or a special demo JWT/session
  that's clearly read-only) that lets a visitor browse without registering.
  Never let demo-mode data be mutated by a real request — read-only,
  enforced server-side, not just hidden in the UI.

Frontend:
- Market Signals page shows the track record (win rate, avg return, profit
  factor) prominently — this is what makes the BUY/SELL badges credible
  instead of decorative, per 17_product_strategy.md §12.
- Backtest UI: pick a ticker + date range, show the simulated trade log +
  performance summary.
- "Try Demo" CTA on the Landing page → loads the read-only demo experience
  covering Dashboard, Portfolio, Expenses, Goals, AI Brief, Market Signals.
- Landing page copy rewrite per 17_product_strategy.md §1's north star:
  "Know exactly where your money stands" positioning, not the old generic
  "AI-Powered Finance Co-Pilot" framing. Keep the existing gradient-mesh hero
  animation (Day 15 work) — this is a copy/CTA change, not a visual rebuild.

Tests: track-record win-rate/profit-factor calculation (known-value fixture),
backtest engine (verify it reuses Day 9's pure functions rather than
reimplementing signal logic), demo-mode read-only enforcement (explicit test
that a mutating request against demo data is rejected).

Security-check skill — pay attention to demo mode specifically: it must be
impossible for a demo session to read or write any real user's data. Live-
verify: view the Market Signals track record with real accumulated history (or
seeded historical fixtures if not enough real history has accumulated yet),
run a backtest, browse the full demo experience without logging in.
```

**You do**: nothing new required, though real signal history takes time to accumulate — seed historical fixtures for demo purposes if needed rather than waiting weeks for real data.
**Deliverable**: Market Signals with an honest, checkable track record; a working backtest; a public demo anyone can browse; a landing page that pitches the real product.

---

## After Sprint 9

Re-run the P0-P4 table in `17_product_strategy.md` §12 against what's now built. Expect most of P0/P1 to be done, P2 mostly done, and a natural next question of whether Day 10 Part 2 (actual deployment — `vercel.json`, `render.yaml`, production CORS/env hardening) finally makes sense now that there's a product worth deploying. That decision — and any 10th sprint — comes after this plan, not before it.
