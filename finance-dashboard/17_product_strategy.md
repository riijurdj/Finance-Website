# FinanceAI — Product Strategy & Reset

**Status**: Adopted 2026-08-13, supersedes feature-collection thinking in `01_requirements_analysis.md` / `02_pages_and_features.md` where they conflict with this document.
**Companion doc**: `18_9sprint_product_plan.md` is the execution plan for everything below — this document is the *why*, that one is the *how/when*.

This document exists because a product/UX/security review of the working app (not just the code) concluded: **the engineering is ahead of the product.** FinanceAI has 15 "days" of genuinely working, tested, live-verified features — auth, portfolio, expenses, budgets, AI chat, trading signals, watchlist, settings, PWA, email alerts — and still isn't something a real person would open every week. The fix is not more features. It's the right features, in the right order, built on a data model that tells the truth.

---

## 1. Product North Star

> **FinanceAI tells you where your money is, what changed, and what you should do next.**

Not "AI-powered personal finance dashboard" (a feature description). Not "Mint + Zerodha + TradingView + ChatGPT" (a feature collection). A single sentence a user could say back to a friend.

Every feature added from here on must serve one of three verbs: **see** (where is my money), **understand** (what changed and why), or **act** (what should I do). A feature that does none of the three doesn't ship, regardless of how technically interesting it is.

---

## 2. Target User

One person, not a market segment: an Indian salaried professional or early-career investor who:
- Has money spread across 3-6 places (bank accounts, a brokerage, maybe an FD, cash) and no single view of all of it
- Logs expenses inconsistently — starts strong, abandons after two weeks because manual entry is tedious
- Checks their portfolio reactively (when the market moves), not as part of a routine
- Wants to save/invest more but doesn't know *where the leak is*
- Would trust a deterministic number ("you spent ₹6,650 more than last month") far more than a vibe ("your spending increased")

This is not a trader. Not a high-net-worth individual with a wealth manager. Not a small business owner needing GST/invoicing. Scope creep toward any of those is a distraction — see §14.

---

## 3. Core Problem

**Nobody has an accurate, low-effort, up-to-date picture of their own finances — and even when they do, they don't know what to do about it.**

Two failures compound: (1) building the picture is manual and people give up, and (2) even a perfect picture is inert without something telling you what changed and why. FinanceAI's job is to solve both — automated data capture, and an explanation layer on top of it — not to be a better spreadsheet or a better stock screener.

---

## 4. Core User Journey

```
Connect once  →  FinanceAI keeps the picture current  →  Understand what changed  →  Act on it
```

Concretely, session by session:
- **First session**: onboarding (§16's baseline calculation), connect what you can (bank/Gmail/broker/manual), see a real net worth number for the first time.
- **Every return visit**: a Financial Brief (§10) — net worth delta, savings rate delta, 2-3 things worth knowing — not a blank dashboard waiting for input.
- **Weekly**: Financial Inbox (§8) has new events to confirm; goal progress ticks forward automatically.
- **Occasionally**: ask the AI Copilot a question, or approve an AI-proposed action (§10).

The test for "is this the right journey": would a user who did *nothing* except open the app still see something true and useful? Today the answer is no (empty dashboard, ₹0 everything, manual add is the first CTA). That has to become yes.

---

## 5. Financial Data Model

The current model only has two kinds of money: `Holding` (investments) and `Transaction` (cash flow, no source-of-truth balance). Missing entirely: **cash, bank balances, and liabilities** — which is exactly why net worth is wrong today (§ Reality Check below).

New/extended entities:

| Entity | Purpose | Status |
|---|---|---|
| `Account` | A cash/bank/other-asset holding point: type (`bank`, `cash`, `fd`, `other_asset`), balance, institution name | **New** |
| `Liability` | A debt: type (`credit_card`, `personal_loan`, `emi`, `other`), balance, minimum payment | **New** |
| `Holding` | Existing — stocks/MF/gold/FD investment lots | Exists |
| `Transaction` | Existing — income/expense events | Exists, `source` enum (`gmail_auto`/`pdf_import`/`broker_sync`) is schema-only, never set by real code (see Reality Check) |
| `Goal` | Target amount, target date, linked category/account | **New** |
| `FinancialEvent` | A normalized log of *anything* that happened financially — see §9 | **New** |

`Account` and `Liability` start manual-entry-only (Sprint 1) — no bank integration exists yet, and building one is its own multi-sprint effort (§9). Manual entry with a "last updated" timestamp is honest; a fabricated real-time sync is not.

---

## 6. Financial State Model

Net worth stops being `portfolioValue` and becomes a real, computed aggregate:

```
Net Worth = Σ(Account.balance) + Σ(Holding.currentValue) − Σ(Liability.balance)
```

`dashboard.service.js` becomes the one place this is computed (already the pattern — it just needs the missing terms added once `Account`/`Liability` exist). The Financial State also includes the numbers §7's health score is built from: savings rate, investment rate, emergency-fund-months, debt-to-income — all derived, all deterministic, none of them Gemini output.

---

## 7. Financial Health Score

A single 0-100 number, **computed by our own code, never generated by an LLM**. Gemini's job is to *explain* the score, never to invent it — this is a hard architectural rule, not a preference (an LLM-generated financial score that varies between identical inputs is a trust failure for a finance product).

Sub-scores (illustrative weights, tune during Sprint 5):
| Component | What it measures |
|---|---|
| Savings | savings rate vs. a target band |
| Emergency Fund | months of expenses covered by liquid `Account` balances |
| Debt | liability-to-income ratio |
| Investing | investment rate vs. a target band |
| Diversification | portfolio concentration (reuses §11's concentration analyzer) |
| Spending Control | expense volatility / anomaly frequency |

Displayed with a one-line deterministic explanation of what moved it ("dropped 4 points because discretionary spending rose 19%") — the number and the reason are both facts, not narrative.

---

## 8. Financial Inbox

The single highest-leverage feature not yet built. Replaces "Add your first expense" as the first-run experience with a review queue of financial events FinanceAI *found*, not events the user typed:

```
Financial Inbox
27 new financial events found.

  HDFC Credit Card — Swiggy ₹487 — Food & Dining ✓ auto-categorized
  Zerodha — Bought RELIANCE ×10 ₹14,820 ✓ investment detected
  ICICI Bank — Salary credited ₹92,000 ✓ income detected

  [Review 27 transactions]
```

Feeds: Gmail parsing (Sprint 3), PDF statement upload (Sprint 4), broker CSV import (Sprint 8, scoped down — see §9's note). Every candidate goes through categorization (existing hybrid strategy, already built) and dedup (new — §9) before landing in the review queue. **Nothing auto-inserts without a first pass through review** — trust has to be earned before automation goes silent.

---

## 9. Automation Architecture

```
Gmail / PDF upload / broker CSV
        ↓
   Raw extraction (adapter per source)
        ↓
   Transaction candidate (normalized shape)
        ↓
   Deduplication (amount + date + fuzzy description match against existing Transactions)
        ↓
   Categorization (existing hybrid strategy — keyword → Gemini fallback, already built)
        ↓
   Financial Inbox (user review, confirm/reject)
        ↓
   Confirmed Transaction
```

Scope decisions, made deliberately narrower than `09_compensation_strategies_and_ai_agent.md`'s original plan:
- **Broker sync is CSV/manual import, not a live broker API integration.** No real Zerodha/Upstox OAuth integration exists or is planned near-term — that's a real regulatory and access-approval undertaking, not a weekend build. CSV import from a broker's own export is the free, feasible, honest version.
- **No custom Account Aggregator (AA) integration.** India's RBI AA framework is the *correct* long-term path for consent-based bank data sharing, but building a compliant AA integration is out of scope for this project's current stage — use it later via a legitimate licensed provider, never a homegrown pseudo-AA.
- **n8n stays undeployed for now.** It's designed across three planning docs and never once actually stood up (no docker-compose, no workflow file exists in the repo). Gmail/PDF ingestion can be built directly in the Node backend without it; revisit n8n only if a genuine multi-step external workflow need appears that the backend itself shouldn't own.

---

## 10. AI Intelligence Architecture

The architectural rule that fixes today's "AI bolted on beside everything" feeling:

```
Raw data → Financial Events → Financial State → Analytics Engine (deterministic) → Gemini (explains) → Financial Brief / Copilot / Actions
```

Gemini never computes a number — it receives structured facts (already-anonymized, per the existing non-negotiable rule) and produces the sentence around them. This is exactly how `ai.service.js`'s `analyzePortfolio`/`getExpenseSuggestions` already work today (anonymized structured context → Gemini → explanation) — the pattern is right, it just needs a real analytics layer feeding it instead of a handful of one-off aggregates.

**Financial Brief** (new): the thing that gives someone a reason to open the app on a day they didn't plan to.
```
Good morning. Net worth ₹12.84L ↑2.1%. Savings rate 47.6% ↓3.4%.
3 things worth knowing:
  ⚠ Food spending is 28% above your 6-month average
  📈 Portfolio concentration in financials rose to 38%
  🎯 You're ₹2,400 ahead of your emergency-fund target
```

**AI Copilot** (upgrade of the existing AI Advisor, same route/UI, smarter context): answers "why" questions using the analytics engine's output, not raw aggregation done inline in a prompt.

**AI Actions** (agent, deliberately last — see the 9-sprint roadmap): propose → explicit confirm → execute → audit log → 60-second undo. The security shape for this was already designed in `09_compensation_strategies_and_ai_agent.md` (explicit confirmation, audit logging, undo window, no arbitrary external calls, no cross-user access) and that design is sound — it's just never been built. Build the confirm/audit/undo scaffolding once, keep the action list small (adjust a budget, create a goal, delete a duplicate) and never let it write anything the user didn't explicitly ask for.

**Guardrail, not a suggestion**: the AI layer stays in analysis/education territory — explaining what happened, surfacing options, never issuing individualized "buy this / sell that" investment instructions. India's SEBI investment-adviser framework puts real responsibility on advisers (and, by extension, tools that act like one) for AI-derived advice and client-data handling. A disclaimer banner is not a substitute for staying on the right side of that line. This applies most directly to §11's Market Signals and to anything the AI Copilot says about specific securities.

---

## 11. Goals Architecture

A goal is a projection, not a static number:

```
Goal: Emergency Fund
Target ₹3,00,000 · Current ₹1,84,000 · Remaining ₹1,16,000
Monthly contribution ₹12,000 · Required pace ₹10,545/month
Status: ON TRACK (₹1,455/month ahead of required pace)
Estimated completion: February 2027
```

Fields: target amount, target date (optional — if set, required-pace is computed backward from it; if not set, estimated-completion is computed forward from current contribution rate), linked category or account (so contributions can be detected automatically once §8/§9 exist, not just manually logged).

---

## 12. Feature Priorities

| Feature | User Value | Priority |
|---|---|---|
| Real Net Worth (Accounts + Liabilities) | 🔥🔥🔥🔥🔥 | P0 |
| Financial Goals | 🔥🔥🔥🔥🔥 | P0 |
| Financial Inbox (review queue + dedup) | 🔥🔥🔥🔥🔥 | P0 |
| Gmail auto-import | 🔥🔥🔥🔥🔥 | P0 |
| Bank statement PDF import | 🔥🔥🔥🔥🔥 | P0 |
| Financial Health Score | 🔥🔥🔥🔥 | P1 |
| Deterministic analytics engine (anomaly/recurring/concentration) | 🔥🔥🔥🔥 | P1 |
| AI Financial Brief | 🔥🔥🔥🔥🔥 | P1 |
| AI Copilot (upgraded) | 🔥🔥🔥🔥 | P1 |
| AI Actions (agent, confirm/audit/undo) | 🔥🔥🔥🔥 | P2 |
| Broker CSV import | 🔥🔥🔥🔥 | P2 |
| Mutual fund tracking (AMFI NAV) | 🔥🔥🔥🔥 | P2 |
| Portfolio Health + benchmark comparison | 🔥🔥🔥 | P2 |
| Market Signals track record + backtesting | 🔥🔥🔥 | P2 |
| Trading signals (existing feature, reframed) | 🔥🔥 | P3 |
| Admin panel | 🔥 | P4 |
| CMS / dynamic feature flags beyond current basic flag check | 🔥 | P4 |

---

## 13. Roadmap

Full detail lives in `18_9sprint_product_plan.md`. Summary — 9 sprints, each sized like this project's Day 10-15 stretch-goal sessions (several related features built and live-verified in one continuous push, not one feature per day):

1. Financial Truth — real Net Worth engine (Accounts, Liabilities)
2. Goals
3. Financial Inbox — Gmail auto-import
4. Statement Import — bank PDF parsing
5. Financial Intelligence — deterministic analytics engine + Health Score
6. AI Financial Brief + Copilot upgrade
7. AI Actions (agent: confirm/audit/undo)
8. Investment Intelligence — Portfolio Health, benchmark, broker CSV import, MF tracking
9. Market Signals credibility — track record, backtesting, demo mode, repositioned landing page

---

## 14. Explicitly Out of Scope

Banned until there's a specific, user-driven reason to revisit — not because these ideas are bad, but because none of them serve §1's north star and every one of them adds surface area this project doesn't need yet:

Social feed · copy trading · leaderboards · fully-automated (non-signal) trading · a complex admin CMS · more dashboard chart widgets for their own sake · generic chatbot features unrelated to the user's own data · crypto tracking · tax filing · family/shared accounts · a broad multi-broker API integration matrix · microservices · Kubernetes · WebSockets for things that don't need real-time push · a homegrown Account Aggregator.

If a future sprint plan wants to bring one of these back in, it needs its own justification against §1, not just "it'd be cool."

---

## 15. Success Metrics

The metric that matters is **not** page count, API count, or AI-feature count. It's how much of the user's financial picture FinanceAI maintains without them typing it in:

```
Financial Automation Rate = automatically-captured events / total financial events this month
```

Secondary, in rough order of what to watch first: weekly active users, financial events processed per user, categorization accuracy (Financial Inbox confirm vs. reject rate is a direct proxy), duplicate-detection accuracy, goal completion rate, AI Brief engagement (did they open it, did they act on anything in it), AI action confirm rate.

---

## 16. Demo Experience

A visitor should be able to click **Try Demo** on the landing page and immediately see a fully-populated, realistic (fictional) financial picture — Net Worth, Portfolio, Expenses, Goals, AI Brief, Signals — with zero registration. This does two jobs at once: it's the fastest way for a real visitor to understand what this product is *for* (a screenshot of an empty dashboard convinces nobody), and it's the single best artifact for showing this project to anyone else (portfolio, resume, open-source README). Build it once real data exists to seed it from (post-Sprint 5 is the natural point — enough features exist by then to make a demo worth seeing).

---

## 17. Open-Source Strategy & Cost Model

**Target**: the entire core product runs on ₹0/month indefinitely, for a small/personal user base, with zero paid dependencies baked in as a hard requirement anywhere in the core path.

| Component | Free option | Confidence |
|---|---|---|
| App hosting (frontend) | Vercel Hobby | Free for personal/non-commercial use |
| App hosting (backend) | Render free tier | Free but sleeps/limited — fine for this stage, not for real production scale |
| Database | MongoDB Atlas M0 | Free forever, 512MB cap |
| AI | Gemini free tier | Free within quota; `aiUsage.service.js`'s 30/day/user cap already exists specifically to stay inside it |
| Gmail import | Gmail API | Free within Google's standard quota |
| Bank PDF import | Open-source parser, self-hosted processing | Free, no external service |
| Stock prices | Yahoo Finance (existing) + Alpha Vantage fallback (existing) | Free tier, already the app's pattern |
| Mutual fund NAV | AMFI daily NAV file | Free, public |
| Email (budget alerts) | Resend free tier | Free, but sandbox-restricted to the account's own signup address without a verified domain — already documented in `CREDENTIALS.md` |
| n8n (if ever deployed) | Self-hosted Community Edition | Free software, but still needs a free-tier machine to run on, and its own license terms apply if ever exposed as part of a monetized offering |

**Not free, deliberately deferred, not blocking anything above**: a custom domain, and any hosting tier built for real production scale (thousands-to-millions of users). Neither is needed to execute the 9-sprint roadmap. "Free forever" is a promise this project makes at *this* user scale — it is explicitly not a promise that survives a jump to mass-market scale, and no roadmap item here should be designed as if it does (no architecture decision should assume infinite free AI calls, infinite free email sends, or infinite free DB storage).

---

## Reality Check: Designed vs. Actually Built

The planning docs (`08_dynamic_features_and_admin.md`, `09_compensation_strategies_and_ai_agent.md`, `10_high_level_design.md`) describe several features in real implementation detail — including, for the PDF importer, a specific open-source library name and working code sketch — that were never actually built. Verified directly against the codebase on 2026-08-13:

| Feature | Documented in | Actually built? | Evidence |
|---|---|---|---|
| Gmail transaction auto-import | `09_compensation_strategies_and_ai_agent.md` §Layer 1, `08_dynamic_features_and_admin.md` | ❌ No | No Gmail API adapter exists. `Transaction.model.js`'s `source` enum includes `'gmail_auto'` as a placeholder value, but `expense.service.js`'s `addTransaction` never sets anything other than the default `'manual'` — nothing in the codebase ever produces a `gmail_auto` transaction. |
| Bank statement PDF import | `09_compensation_strategies_and_ai_agent.md` §Layer 2 (names `ChandakAshwin/bank-statement-parser` specifically, includes a code sketch for `POST /api/upload/bank-statement`) | ❌ No | No upload route, no PDF-parsing dependency installed, no such endpoint exists anywhere in `server/routes/`. |
| Transaction deduplication | `09_compensation_strategies_and_ai_agent.md` (described as "check if transaction already exists — same date + amount + description") | ❌ No | Zero matches for dedup logic anywhere in `server/`. `expense.service.js.addTransaction` inserts unconditionally. |
| Broker synchronization | `CLAUDE.md`'s "New broker → adapter" pattern note, `09_compensation_strategies_and_ai_agent.md` | ❌ No | `server/adapters/` contains only `yahooFinance`, `alphaVantage` (price data, not account sync), `google` (login OAuth, not Gmail), `gemini`, `resend`. No broker OAuth/API adapter exists. The `'broker_sync'` value on `Transaction.source` is, like `'gmail_auto'`, an unused placeholder. |
| n8n automation layer | `09_compensation_strategies_and_ai_agent.md` §Layer 3, `10_high_level_design.md`, `14_security_practices.md`, `15_architect_decisions.md` | ❌ No | Mentioned in four planning docs, present in zero repo files — no `docker-compose.yml`, no workflow export, no n8n config anywhere. |
| Cash/bank account tracking | `01_requirements_analysis.md` FR-DASH-01 ("Net worth card: total assets − total liabilities") | ❌ No | No `Account` or `Liability` model exists. `dashboard.service.js` computes `netWorth: portfolioSummary.currentValue` — portfolio only, with a code comment already acknowledging this is a placeholder pending a cash-tracking feature. |
| Financial goals | `01_requirements_analysis.md` (goal progress tracking mentioned) | ❌ No | No `Goal` model, no goals route, no goals page. Zero matches for `goal` anywhere in `server/` or `client/src/`. |
| Financial Health Score | Implicit in the product's stated ambitions, not a prior day's spec | ❌ No | Never designed or built prior to this document. |
| AI Action Agent (confirm/audit/undo) | `09_compensation_strategies_and_ai_agent.md` (full security model: explicit confirmation, audit logging, 60s undo, no arbitrary external calls, no cross-user access) | ❌ No | The security *design* is genuinely good and worth keeping (see §10) — but no audit-log model, no undo mechanism, no action-execution framework exists in the codebase. The AI Advisor built in Day 8 is read-only chat; it cannot take any action. |
| Signal track record / backtesting | `02_pages_and_features.md` mentions backtesting as a stretch goal | ❌ No | `Signal.model.js` is a 15-minute TTL cache (documents auto-delete via `expireAfterSeconds`) — it holds only the *current* signal, never a history. No backtest engine, no forward-performance tracking, no win-rate calculation exists anywhere. |
| Recurring expense / subscription detection | Implied by the `isRecurring`/`recurringFrequency` fields on `Transaction` | ⚠️ Partial | The fields exist and are settable, but only as a manual flag the user sets when logging a transaction by hand. There is no analyzer that *detects* recurrence from transaction history — the intelligent version of this feature does not exist. |
| Demo mode | Not previously documented | ❌ No | No demo route, no seeded fictional dataset, no no-auth browsing path exists. |
| AI expense categorization | `05_10day_sprint_plan.md` Day 5/8 | ✅ **Yes** | Fully built and tested — `keyword`/`gemini`/`hybrid` strategies in `server/strategies/categorization/`, `hybrid` is the live default. This is the one ingestion-adjacent capability from the original plan that's genuinely real, and Sprints 3-4 will plug straight into it. |

**Takeaway**: every capability that would make FinanceAI *actually reduce manual effort* — the entire premise of `09_compensation_strategies_and_ai_agent.md` — is undesigned-in-practice despite being extensively designed on paper. This is precisely why the 9-sprint plan leads with Financial Inbox / Gmail / PDF import (Sprints 3-4) immediately after fixing the net-worth lie (Sprint 1) and adding goals (Sprint 2), rather than treating any of Sprints 6-9's AI/investment-intelligence work as more urgent.
