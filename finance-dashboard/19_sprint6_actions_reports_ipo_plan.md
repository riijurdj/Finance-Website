# Sprint 6 — Actions / Reports / Alerts / AI Stock Analysis / IPO Tracker

**Status: PLANNED, NOT STARTED.** This is a scoping document only — no code
has been written for anything in this file. Do not begin building from this
doc without an explicit "start sprint 6" instruction from the user, per the
established pattern for every prior sprint in this project.

This supersedes the verbal Sprint 6 proposal made earlier in the session
that first scoped it (Actions/Reports/Alerts/AI Stock Analysis) by adding a
fully-decided IPO Tracker item, per the user's explicit answers below.

## Why this sprint exists
User-reported missing features (verbatim, condensed): AI can't take action on
a request without a confirm step existing yet (partially already solved by
the existing AI Actions system — `adjust_budget_limit`/`create_goal`/
`update_goal`/`delete_duplicate_transaction` — this sprint's item 1 below
extends it, doesn't rebuild it); no dashboard export to Excel/PDF; unclear if
stock buy/sell email alerts actually fire; no AI fundamental/technical stock
analysis narrative; no IPO tracker.

---

## Item 1 — `add_transaction` AI Action
Extend the existing `ACTION_TYPES` allow-list (`server/config/constants.js`)
with a 5th type: `add_transaction`. Follows the exact same propose → confirm
→ audit → undo shape already built in `action.service.js` — chat can
already trigger `adjust_budget_limit`/`create_goal`; this adds a transaction-
creating action reachable the same way ("add ₹500 for groceries today").
`propose()` delegates to the existing `expenseService.addTransaction()`,
`undo()` deletes the created transaction via its captured `resultState._id`.
No new infrastructure — purely a new entry in the existing dispatch table.

## Item 2 — Dashboard export (Excel + PDF)
`GET /api/v1/dashboard/export?format=xlsx|pdf`. Reuses
`dashboard.service.js`'s existing `getSummary()` aggregation — no new data
layer. Excel via `exceljs` (actively maintained, no native build step, unlike
`xlsx`/`node-xlsx`'s abandoned-package risk). PDF via `pdfkit` (already have
`pdf-parse` as a dependency for the *reading* direction; `pdfkit` is the
lightweight, pure-JS *writing* counterpart, no headless-Chromium dependency
like `puppeteer` would need). Follows `settings.service.js`'s `exportData()`
precedent (JSON export) — same auth-scoped, no-new-infra-required shape.

## Item 3 — Verify stock buy/sell email alerts actually fire
Not a new feature — an audit + likely bug-fix task. `signal.service.js`
already computes BUY/SELL signals per watchlist stock; `watchlist.service.js`
supports `alertAbove`/`alertBelow` price thresholds. Need to trace whether a
triggered signal or crossed threshold actually reaches `email.service.js` —
this pathway was never explicitly confirmed working end-to-end (unlike the
budget-alert path, which was live-verified with a real Resend send in
Sprint 13's original build). First task of this item: read the current
watchlist/signal code, confirm whether an email-sending hook exists at all,
and report back before assuming it's "just a bug."

## Item 4 — AI fundamental + technical stock analysis narrative
New `POST /api/v1/ai/stock-analysis/:ticker` (or extend the existing stock
detail page's data). Pulls real numbers already available in this codebase —
`signal.service.js`'s RSI/MACD/MA (technical) and `stock.service.js`'s
fundamentals endpoint (already exists, used by `StockDetail.jsx`) — and asks
Gemini/Groq (via the Sprint 5 multi-provider `#callAI`) for a plain-English
narrative over those *already-computed* numbers. Same non-negotiable rule as
every other AI surface in this app: Gemini/Groq never computes a number,
they only narrate numbers this codebase already computed deterministically.
Counts against the user's 30/day AI quota, same as `getExpenseSuggestions`.

---

## Item 5 — IPO Tracker (DECIDED, this session)

### The decision
User was asked to choose between (1) manual-only, (2) scraping a public IPO
listing page, or (3) a paid data provider, since no free *official* source
existed at scoping time. User's answer:

1. **Both** manual add and auto-detect, not just one — manual add via a
   dynamic searchable list of IPO names (not free-text typing); auto-detect
   with a time-window picker (1 month / 3 months / 6 months / 1 year) that
   returns every IPO in that window.
2. **No scraping** — explicitly rejected.
3. **Use the Finnhub free-tier key already provided and verified this
   session** (`FINNHUB_API_KEY` in `.env`, confirmed live during Sprint 5
   setup with a real quote fetch) — this resolves the "no free official
   source" blocker. Finnhub's `/calendar/ipo?from=&to=&token=` endpoint
   returns upcoming/recent IPOs with symbol, company name, date, exchange,
   number of shares, and price range — free tier, no scraping needed.

### What this means for both manual-add and auto-detect
Both flows are powered by the **same Finnhub `/calendar/ipo` data** — there
is no separate "free text search" against an unstructured source:
- **Auto-detect** (`GET /api/v1/ipo/upcoming?window=1m|3m|6m|1y`): computes
  a `from`/`to` date range server-side from the window param, calls Finnhub,
  returns the list. Cache like `AmfiNavCache` (Sprint 8 precedent — one
  shared, non-user-scoped document with a TTL, e.g. 12h) since IPO calendar
  data changes at most a few times a day and this isn't user-specific.
- **Manual add via dynamic search** (`GET /api/v1/ipo/search?q=`): searches
  a broader Finnhub calendar pull (e.g. the next 2 years, cached the same
  way) by company name/symbol substring server-side, returning a short list
  the frontend renders as autocomplete options — the user picks from real
  IPOs, never types a free-form name that has to be guessed/matched.

### Personal tracking + reminders
`POST /api/v1/ipo/watch` adds a Finnhub IPO record to the user's personal
tracked list (new model, e.g. `IPOWatch{userId, symbol, name, expectedDate,
priceRange, status, source: 'manual'|'auto'}` — userId-scoped like every
other model in this codebase). A reminder job (new, node-cron, same pattern
as `signalForwardReturn.job.js`/`gmailAutoSync.job.js`) emails the user via
the existing `email.service.js`/Resend adapter — reuses the Sprint 13
email-notification infrastructure verbatim, doesn't rebuild it. Reminder
timing (e.g. "X days before the expected date") is a build-time decision,
not yet locked.

### Explicitly out of scope
No apply-for-IPO or allotment-status functionality — this is a tracking/
reminder feature only, not a brokerage integration. That would cross into
real financial transaction execution, which this app doesn't do anywhere
else either (see `03_tech_architecture.md`'s security boundary).

### New infrastructure needed (for the build session, not now)
- `server/adapters/finnhub.adapter.js` — new adapter, `getIpoCalendar(from, to)`
- New cache model (mirrors `AmfiNavCache`) for the shared calendar pull
- `server/models/IPOWatch.model.js` + repository (userId-scoped)
- `server/services/ipo.service.js` (browse/search/watch/unwatch)
- `server/routes/ipo.routes.js` (`GET /upcoming`, `GET /search`,
  `POST /watch`, `DELETE /watch/:id`)
- New reminder cron job
- `settings.service.js` cascade-delete + export entry for `IPOWatch`
  (every other user-data model in this codebase has one — must not be
  missed, per this project's own settings-page audit pattern)
- Frontend: new IPO Tracker page — window-picker chips (1M/3M/6M/1Y) for
  the auto-detect browse list, a search-and-add modal for manual add
  (dynamic autocomplete, following `StockAutocomplete.jsx`'s established
  pattern), and a "My Tracked IPOs" section
- Feature flag: candidate name `ipo_tracker_enabled`, fail-closed default
  (off until an admin enables it) — same posture as
  `csv_transaction_import_enabled`, since this is new and unverified against
  real Finnhub IPO-calendar data (never tested live this session — only
  the quote endpoint was verified).

---

## Not yet decided (surface these at the start of the actual build session)
- Exact reminder timing for IPO alerts (e.g. 3 days before? 1 day + on
  open-date?).
- Whether Item 4 (AI stock analysis) becomes its own dedicated page/section
  or an expansion of the existing `StockDetail.jsx` page.
- Whether all 5 items ship as one sprint or get split further once actual
  build time is estimated.
