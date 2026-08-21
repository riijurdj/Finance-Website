# FinanceAI — Claude Code Master Context

## Project
AI-powered personal finance platform. MERN stack. 2-5 users initially, architected to scale.
Full spec: `/finance-dashboard/` folder. Read relevant file before building any feature.

## Stack
- **Frontend**: React 18 + Vite + TailwindCSS + Redux Toolkit + React Query + Recharts
- **Backend**: Node.js + Express + MongoDB (Mongoose) — API versioned at `/api/v1/`
- **AI**: Google Gemini 2.5 Flash (function calling enabled)
- **Auth**: JWT HS256 (httpOnly cookie, 15min) + Refresh token (7d) + Google OAuth 2.0
- **Automation**: n8n (self-hosted) + node-cron (backup)
- **Deploy**: Vercel (frontend) + Render (backend) + MongoDB Atlas M0

## Timezone & Currency — GLOBAL RULES
- **ALL dates/times**: `Asia/Kolkata` (IST, UTC+5:30). No UTC stored without IST conversion.
- **Market hours**: 09:15–15:30 IST, Monday–Friday only
- **Currency**: INR. Format: `₹1,00,000` (Indian lakh system, NOT ₹100,000)
- **Utility**: always use `formatINR()` from `/client/src/utils/currency.js`
- **Date utility**: always use `toIST()` and `formatIST()` from `/client/src/utils/date.js`

## File Structure
```
financeai/
├── CLAUDE.md                ← YOU ARE HERE
├── client/                  ← React frontend
│   └── src/
│       ├── pages/           ← Route-level, lazy loaded
│       ├── components/      ← common/ charts/ ai/ [feature]/
│       ├── hooks/           ← useAuth, useFeatureFlag, use[Feature]
│       ├── store/slices/    ← Redux (auth.slice, ui.slice only)
│       ├── api/             ← client.js + [feature].api.js
│       ├── utils/           ← currency.js, date.js, finance.js
│       └── constants/       ← routes.js, queryKeys.js, categories.js
└── server/
    ├── routes/              ← Register handlers + middleware only
    ├── controllers/         ← Parse req → call service → send res
    ├── services/            ← ALL business logic
    ├── repositories/        ← ALL DB queries (extends BaseRepository)
    ├── adapters/            ← One file per external API
    ├── models/              ← Mongoose schemas + indexes only
    ├── middleware/          ← auth, admin, validate, rateLimitUser, errorHandler
    ├── events/              ← eventBus.js + handlers/
    ├── jobs/                ← scheduler.js + [name].job.js
    ├── config/              ← constants.js, database.js, validateEnv.js
    └── utils/               ← logger.js, errors.js, encryption.js, indianFormat.js
```

## Architecture Layers (STRICT — never cross these)
```
Route → Middleware → Controller → Service → Repository → Model
                                      ↓
                                   Adapter (external APIs)
                                   EventBus (side effects)
```
- Routes: no logic
- Controllers: no business logic, no DB calls
- Services: no req/res, no DB calls directly
- Repositories: no business logic, ALWAYS include userId in every query
- Adapters: translate external API format → internal FinanceAI format

## Non-Negotiable Security Rules
1. Every DB query scoped to `userId` — NO EXCEPTIONS
2. Gemini receives ONLY anonymized summaries — never raw financial data, never PII
3. All external tokens (broker, Gmail) encrypted with AES-256-GCM before storing
4. JWT in httpOnly + Secure + SameSite=Strict cookie — never in localStorage
5. Input validation (express-validator) on every POST/PUT route before controller runs
6. Secrets from process.env only — never hardcoded, never in frontend
7. All API routes under `/api/v1/` — auth routes excluded from JWT check
8. Use `NotFoundError`, `AuthError`, `ValidationError`, `ForbiddenError` — never raw Error
9. Never log passwords, tokens, account numbers, or full transaction descriptions

## Encryption Standards
- **Passwords**: bcryptjs, saltRounds = 12 (pure-JS bcrypt — avoids native-build toolchain and its `tar`/`node-pre-gyp` CVE chain)
- **Broker/Gmail tokens at rest**: AES-256-GCM via `/server/utils/encryption.js`
- **JWT signing**: HS256 with 512-bit secret from env
- **In transit**: HTTPS enforced (Vercel/Render handle this)
- **Key**: `ENCRYPTION_KEY` in env — 32-byte hex string

## API Response Format (FIXED — never deviate)
```json
// Success
{ "success": true, "data": {}, "meta": { "page": 1, "total": 100 } }
// Error
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "field": "amount", "statusCode": 400 } }
```

## Admin
- First admin created via one-time setup token: `GET /api/v1/admin/setup?token=ADMIN_SETUP_TOKEN`
- Subsequent admins: existing admin promotes via admin panel
- Admin routes: require both JWT + role=admin middleware
- `ADMIN_SETUP_TOKEN` in env — invalidated after first use (stored in DB as used)

## Coding Conventions
- `async/await` always — never raw Promises
- Every async function: try/catch
- Guard clauses over nested if/else
- No `console.log` — use `logger` from `/server/utils/logger.js`
- No magic strings — use `/server/config/constants.js`
- `.lean()` on all Mongoose read queries
- Functions: ≤ 20 lines, one job each
- JSDoc on all route handlers

## Patterns
- New broker → create `/server/adapters/[broker].adapter.js` implementing BrokerAdapter interface
- New background job → create `/server/jobs/[name].job.js` + one require in scheduler.js
- New event side effect → create `/server/events/handlers/on[Event].js` + one require in events/index.js
- New feature → create behind feature flag, add entry to CLAUDE.md when done

## Feature Flags
- All new features gated behind DB-stored feature flags
- Check: `await featureFlagService.isEnabled('flagName')`
- Admin can toggle from admin panel — no redeployment needed

## Testing
- Backend: Jest + Supertest. Files: `__tests__/[name].test.js`
- Frontend: Vitest + React Testing Library
- Run: `npm test` (backend), `npm run test` (frontend)
- Services must have unit tests. Routes must have integration tests.
- Mock via dependency injection — never `jest.mock()` at module level

## Git Convention
```
feat(scope): description
fix(scope): description
security(scope): description
Scopes: auth, portfolio, expenses, stocks, ai, admin, ui, jobs
```

## Sensitive Info Handling
- Whenever a task surfaces sensitive/important info (API keys, DB connection strings, OAuth
  client secrets, tokens, account credentials) — whether given by the user or generated —
  log it in `/CREDENTIALS.md` (gitignored, never committed) in addition to putting the
  working value in `.env`.
- `CREDENTIALS.md` is the human-readable record of what exists and where it came from;
  `.env` is what the app actually reads. Keep both in sync.
- Never put real secret values in any file that gets committed (code, docs, checkpoint.md,
  compressed specs) — reference `.env` by variable name only.

## Checkpoint
- After each session: update `/finance-dashboard/checkpoint.md`
- Format: completed today | current state | next task | open issues

## Key Reference Files
- **Product strategy (read first — this is the active north star)**: `/finance-dashboard/17_product_strategy.md`
- **Active sprint plan (what to build next)**: `/finance-dashboard/18_9sprint_product_plan.md` — supersedes `05_10day_sprint_plan.md`, which is kept for architecture/history reference only
- **Next proposed sprint (scoped, NOT started — read before starting Sprint 6)**: `/finance-dashboard/19_sprint6_actions_reports_ipo_plan.md` — add_transaction AI Action, dashboard Excel/PDF export, stock alert audit, AI stock analysis narrative, and a fully-decided IPO Tracker (Finnhub `/calendar/ipo`, no scraping, hybrid manual-add + auto-detect-by-window)
- **UI overhaul plan (Phase 1 DONE, Phase 2 now covers 8 of ~30 pages as of 2026-08-19 — read `checkpoint.md`'s Decisions section before touching more pages)**: `/finance-dashboard/20_ui_overhaul_and_voice_chatbot_plan.md` — (1) ✅ AI auto-confirm toggle + global voice/text chatbot, see this file's "AI Auto-Confirm Toggle + Global Voice/Text Chatbot" entry — **its floating-widget VISUAL layer is now superseded by `21_jarvis_3d_ai_assistant_plan.md`, see below**; (2) ◐ blue 3D-glass theme — 2D glass on `/login`/`/register`; genuine WebGL 3D ("full 3D") on `/` (Landing) plus Dashboard/Portfolio/Expenses/Settings(+sub-tabs), see this file's "UI Overhaul Phase 2" entries (there are three: the 2D auth theme, the 3D Landing scene, and the 4-page 3D rollout); every other authenticated page (Accounts, Goals, Financial Inbox, Trading/Watchlist, AI Advisor, Admin, Rules, Recurring, Subscriptions, IPO Tracker, Demo, StockDetail, Budgets) is still on the original palette, not extended further without being asked
- **JARVIS 3D AI Assistant (scoped, NOT started — read before touching the assistant widget again)**: `/finance-dashboard/21_jarvis_3d_ai_assistant_plan.md` — replaces the Phase 1 chat widget's CSS/SVG orb with a real-time WebGL 3D presence (React Three Fiber core, concentric orbital HUD, cyan+amber energy, 8-state machine, audio-reactive voice I/O, floating + full-screen modes). Reuses the existing `POST /ai/chat` endpoint and the 5-action AI Actions system as-is — only the visual/interaction layer changes. Blocked on: reference voice audio being unavailable to inspect (same limitation hit for the Phase 1 widget's sound cues) — flag this to the user before implementing TTS voice selection, don't guess a voice profile
- Requirements: `/finance-dashboard/01_requirements_analysis.md`
- Pages/features: `/finance-dashboard/02_pages_and_features.md` (original 10-day scope — cross-check against `17_product_strategy.md` §14's out-of-scope list before building anything from here)
- **UI/UX design system (read before building ANY page or component)**: `/finance-dashboard/16_ui_ux_design_system.md`
- Architecture: `/finance-dashboard/03_tech_architecture.md`
- HLD: `/finance-dashboard/10_high_level_design.md`
- LLD: `/finance-dashboard/11_low_level_design.md`
- Coding rules: `/finance-dashboard/12_coding_rules.md`
- Security: `/finance-dashboard/14_security_practices.md`
- Architect decisions: `/finance-dashboard/15_architect_decisions.md`

## Portfolio — Added 2026-08-11
Files: `server/models/Holding.model.js`, `server/repositories/holding.repository.js`,
`server/services/portfolio.service.js`, `server/controllers/portfolio.controller.js`,
`server/validators/portfolio.validator.js`, `server/routes/portfolio.routes.js`
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/auth.service.js` (constructor-injected deps, both
singleton + class exported for testing)
Special rules: `getSummary()`'s `currentValue` uses `avgBuyPrice` as a placeholder until
Day 4's stock service exists — P&L is intentionally always 0 until then.

## Stock Data — Added 2026-08-11
Files: `server/adapters/yahooFinance.adapter.js`, `server/adapters/alphaVantage.adapter.js`,
`server/models/StockCache.model.js`, `server/repositories/stockCache.repository.js`,
`server/services/stock.service.js`, `server/controllers/stock.controller.js`,
`server/validators/stock.validator.js`, `server/routes/stock.routes.js`
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/auth.service.js` (DI); `server/adapters/google.adapter.js`
(adapter pattern for external APIs)
Special rules: `portfolio.service.js`'s `getSummary()` placeholder pricing (noted above)
is now resolved — it uses real prices from `stockService` as of this feature. Stock
routes are intentionally unauthenticated (public market data).

## Expense Tracker + Dashboard — Added 2026-08-11
Files: `server/strategies/categorization/*`, `server/repositories/transaction.repository.js`,
`server/repositories/budget.repository.js`, `server/services/expense.service.js`,
`server/services/dashboard.service.js`, `server/controllers/expense.controller.js`,
`server/controllers/dashboard.controller.js`, `server/validators/expense.validator.js`,
`server/routes/expense.routes.js`, `server/routes/dashboard.routes.js`
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/auth.service.js` (DI); Strategy Pattern from
`13_best_practices.md` §3 for categorization (swap via `CATEGORIZATION_STRATEGY` env var)
Special rules: expense auto-categorization is keyword-only for now — Day 8 adds a
`gemini.strategy.js` and a `hybrid.strategy.js` to the same `strategies/categorization/`
folder, no changes needed to `expense.service.js` itself. Dashboard's `netWorth` =
portfolio value only (no cash/bank tracking exists in this app).

## Design System Foundation + Dashboard/Portfolio Frontend — Added 2026-08-12
Files: `client/src/styles/tokens.css`, `client/tailwind.config.js`,
`client/src/store/slices/ui.slice.js` (+theme), `client/src/components/common/ThemeSync.jsx`,
`client/src/components/common/{Skeleton,EmptyState,ErrorState,Card,KPICard,Modal,FAB,
ThemeToggle,AddTransactionModal}.jsx`, `client/src/components/layout/{Sidebar,AppLayout,
MobileTopBar,MobileTabBar}.jsx`, `client/src/hooks/useChartColors.js`,
`client/src/api/{portfolio,stocks,dashboard,expenses}.api.js`,
`client/src/hooks/use{Portfolio,Stocks,Dashboard,Expenses}.js`,
`client/src/pages/{Dashboard,Portfolio}.jsx`, `client/src/components/portfolio/*`,
`client/src/components/dashboard/*`, `client/src/components/charts/*`,
`client/src/utils/finance.js`
Feature flag: none (core feature, not gated)
Pattern reference: `finance-dashboard/16_ui_ux_design_system.md` is the source spec for
every visual decision — read it before touching any new page/component
Special rules: Tailwind color tokens are plain CSS-var strings, NOT the opacity-callback
function pattern (`({opacityValue}) => ...`) — that pattern silently renders full opacity
regardless of the intended alpha; see checkpoint.md's 2026-08-12 Decisions for the full
story if this needs revisiting. Recharts colors come from `useChartColors()` (reads
resolved CSS vars at runtime), never hardcoded hex — keeps charts in sync with the
active theme automatically. **`colors.borderSubtle` is hairline-opacity only (~0.08-0.1)
— never use it as a chart `fill` for a bar/area meant to be visually compared against
something else, use `colors.neutral` instead** (solid text-tertiary color, apply
`fillOpacity` if you want it softer). Getting this backwards was a real bug caught
during Day 7 verification (a chart bar rendered solid black in light mode).

## Expense Tracker Frontend + Budget Extensions — Added 2026-08-12
Files: `client/src/pages/{Expenses,Budgets}.jsx`, `client/src/components/expenses/*`,
`client/src/components/charts/CategoryBreakdownChart.jsx`,
`client/src/components/common/Pagination.jsx`, `server/utils/regex.js` (+ small
additions to `expense.service.js`/`controller.js`/`validator.js`/`routes.js`: search
filter, `copyBudgetsFromPreviousMonth`)
Feature flag: none (core feature, not gated)
Pattern reference: reuses Day 6's `Card`/`KPICard`/`Modal`/`FAB`/`AddTransactionModal`/
`useChartColors` — read `finance-dashboard/16_ui_ux_design_system.md` §11 before adding
anything new here
Special rules: `GET /expenses` search is a regex match — always escape user input via
`server/utils/regex.js`'s `escapeRegex()` before building the `$regex` filter, never
pass raw user text into a MongoDB regex (ReDoS risk).

## Gemini AI Integration — Added 2026-08-12
Files: `server/adapters/gemini.adapter.js`, `server/services/ai.service.js`,
`server/services/aiUsage.service.js`, `server/controllers/ai.controller.js`,
`server/validators/ai.validator.js`, `server/routes/ai.routes.js`,
`server/models/{AIUsage,AIInsightCache}.model.js`,
`server/repositories/{aiUsage,aiInsightCache}.repository.js`,
`server/strategies/categorization/{gemini,hybrid}.strategy.js`, `server/utils/dateKey.js`,
`client/src/api/ai.api.js`, `client/src/hooks/useAI.js`,
`client/src/components/dashboard/AIInsightsPanel.jsx`,
`client/src/components/portfolio/PortfolioAnalysisPanel.jsx`,
`client/src/components/expenses/ExpenseAISuggestions.jsx`, `client/src/pages/AIAdvisor.jsx`
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/auth.service.js` (DI); default categorization
strategy is now `'hybrid'` (was `'keyword'`)
Special rules: only anonymized summaries ever reach Gemini — see
`finance-dashboard/compressed/ai-integration.md` for the exact shape; never pass raw
tickers/quantities/prices/names/emails/userId. 30 calls/day/user quota
(`aiUsage.service.js`), IST date-keyed. Gemini call failures must go through
`ai.service.js`'s private `#callGemini()` wrapper so the client only ever sees a
friendly `ServiceUnavailableError`, never raw upstream error text (NFR-REL-02).
`ai.validator.js`'s `history.*.text` cap is 2000 chars, not 500 — a real AI reply
routinely exceeds 500 chars once echoed back as chat history on the next turn; capping
it at the same 500 as the outgoing `message` field breaks multi-turn conversations
after one exchange (a real bug, found live and fixed this session).

## Algo Trading Signals + Watchlist — Added 2026-08-12
Files: `server/services/signal.service.js`, `server/services/watchlist.service.js`,
`server/repositories/{signal,watchlist}.repository.js`,
`server/controllers/{signal,watchlist}.controller.js`,
`server/validators/{signal,watchlist}.validator.js`,
`server/routes/{signal,watchlist}.routes.js`,
`client/src/components/common/StockAutocomplete.jsx` (extracted, now shared),
`client/src/components/trading/*`, `client/src/pages/{Trading,Watchlist}.jsx`,
`client/src/hooks/{useSignals,useWatchlist}.js`
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/auth.service.js` (DI); `signal.service.js`
exports its pure calculation functions (`calculateRSI`, `calculateMACD`,
`calculateMA`, `detectVolumeSpike`, `applySignalRules`) alongside the class, for
direct unit testing without mocking the service
Special rules: `Signal` is a **shared, ticker-keyed** 15-min TTL cache — not
user-scoped, since technical indicators are public market data. Its AI commentary
therefore calls `gemini.adapter.js` directly, bypassing `ai.service.js`/
`aiUsageService` entirely — routing a shared resource's one Gemini call through one
user's 30/day quota would be wrong. BUY/SELL rules both require MACD confirmation
(`histogram > 0`/`< 0`) — this is a simplified *current-state* read, not true
crossover-event detection; see `signal.service.js` for why. `PUT
/watchlist/:ticker/alert` only touches threshold fields actually present in the
request body — sending just `alertAbove` must never silently clear `alertBelow`
(a real bug, found during this session's security-check pass and fixed before any
browser testing).

## Settings Pages (Profile, Security, Data) — Added 2026-08-13
Files: `server/services/settings.service.js`, `server/repositories/settings.*`
(profile/password/delete additions to `user.repository.js`; `findAllForUser`/
`deleteAllForUser` additions to `holding`/`transaction`/`budget.repository.js`;
`deleteForUser` on `watchlist.repository.js`), `server/controllers/settings.controller.js`,
`server/validators/settings.validator.js`, `server/routes/settings.routes.js`,
`server/utils/toSafeUser.js` (extracted, now shared with `auth.service.js`),
`client/src/pages/{Settings,SettingsSecurity,SettingsData}.jsx`,
`client/src/components/settings/SettingsTabs.jsx`, `client/src/hooks/useSettings.js`,
`client/src/context/AuthContext.jsx` (+`updateUser` in the exposed context value)
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/auth.service.js` (DI, bcrypt password verification)
Special rules: scope is deliberately narrower than `02_pages_and_features.md` Page
11's full spec (Profile/Security/Notifications/Data/AI Preferences) — Notifications
and AI Preferences tabs are deferred since they have no backing feature yet (avatar
upload also deferred — no file-storage service configured). `toSafeUser()` now
returns a derived `hasPassword` boolean (never the hash itself) so the frontend can
hide the change-password form for Google-only accounts. Account deletion requires
typing `DELETE` plus the current password (if one exists) and cascades to every
related collection (Holding/Transaction/Budget/Watchlist) — always test this against
`mongodb-memory-server`, never against the real Atlas dev DB.

## PWA (Service Worker + Manifest) — Added 2026-08-13
Files: `client/vite.config.js` (`vite-plugin-pwa`), `client/index.html` (favicon/
theme-color/apple-touch-icon meta), `client/public/{icon-192,icon-512,
icon-maskable-512,apple-touch-icon}.png`, `.claude/launch.json` (+`preview` config
for testing the production build locally)
Feature flag: none (core feature, not gated)
Special rules: **no `runtimeCaching` rules for `/api/*` were added, intentionally**
— only the app shell (JS/CSS/fonts/icons) is precached via the default
`globPatterns`, so financial data always hits the network fresh and never serves a
stale cached balance or price. `start_url` is `/dashboard`, not `/` — an installed
home-screen icon is for returning users who already have an account (falls back to
`/login` via `ProtectedRoute` if the session expired). Icons were generated with a
small dependency-free Node script (no image-conversion tool was available on this
machine) rather than hand-designed artwork — a plain accent-blue rounded square with
a white "F" monogram; revisit with real brand artwork before a public launch. To
verify PWA behavior locally, use `preview_start {name: "preview"}` (serves the real
production build on port 4173) — `npm run dev`'s dev server does not generate the
manifest/service worker.

## Email Notifications for Budget Alerts (Resend) — Added 2026-08-13
Files: `server/adapters/resend.adapter.js`, `server/services/email.service.js`,
`server/events/handlers/onTransactionCreated.js` (+registered in `events/index.js`),
`server/utils/indianFormat.js` (new — server-side `formatINR`, mirrors
`client/src/utils/currency.js`), `Budget.model.js` (+`alertsSent: [Number]` per
budget line), `budget.repository.js` (+`markAlertSent`)
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/auth.service.js` (DI); NFR-REL-02 graceful
degradation pattern from `ai.service.js`'s `#callGemini` — email failures never
throw, never block the transaction-save flow that triggers them
Special rules: fires on the existing `transaction.created` event (already emitted by
`expense.service.js`), not a new route — checks whether the transaction's category
just crossed `BUDGET_ALERT_THRESHOLDS` (70%/90%, same breakpoints as
`BudgetCard.jsx`'s green/amber/red bar) and sends at most once per threshold per
category per month via `alertsSent`. **`RESEND_API_KEY`/`RESEND_FROM_EMAIL` must be
in Jest's `__tests__/setup/env.js`** — the Resend SDK throws at construction time
(not lazily) if the key is missing, unlike `gemini.adapter.js`'s `GoogleGenAI`. Free
tier without a verified domain only delivers to the Resend account's own signup
email — see `CREDENTIALS.md`; verified end-to-end with the real API key, a real
`Invalid \`to\` field` rejection for the demo account's `@example.com` address, and
confirmed the failure was caught gracefully without crashing the transaction POST.

## Stock Detail Page — Added 2026-08-13
Files: `client/src/pages/StockDetail.jsx`, `client/src/components/charts/PriceChart.jsx`,
`client/src/api/stocks.api.js` (+`getStockHistory`/`getStockFundamentals`),
`client/src/hooks/useStocks.js` (+`useStockHistory`/`useStockFundamentals`),
`client/src/components/portfolio/HoldingsTable.jsx` (ticker/name cell now links here)
Feature flag: none (core feature, not gated)
Special rules: **no new backend routes** — `GET /stocks/history/:ticker` and
`GET /stocks/fundamentals/:ticker` already existed since Day 4. The `:stockId` route
param is the Holding's Mongo `_id`, resolved client-side from the already-cached
`useHoldings()` list (no new `GET /portfolio/:id` endpoint needed) — this also means
transaction history for the holding comes straight from the Holding doc's embedded
`transactions` array, already present in the existing `GET /portfolio` response.

## Landing Page Redesign — Added 2026-08-13
Files: `client/src/pages/Landing.jsx`, `client/src/styles/tokens.css` (+gradient-mesh
keyframes: `gradient-drift-{a,b,c}`)
Feature flag: none (core feature, not gated)
Special rules: the animated gradient mesh is a **deliberate, narrow exception** to
the "no indefinitely-looping animations" convention — `16_ui_ux_design_system.md`
§11 explicitly calls this out as the one page allowed a hero flourish. All three
blobs animate via `transform` only (never `background-position`/`filter`, which are
more expensive), run 24–32s per loop (spec requires 20s+), and freeze to their
static starting position automatically under `prefers-reduced-motion: reduce` via
the same global override rule that already covers `shimmer`/`modal-in`/
`signal-badge-in` — no page-specific reduced-motion code needed.

## Financial Truth: Accounts + Liabilities (Sprint 1) — Added 2026-08-14
Files: `server/models/{Account,Liability}.model.js`, `server/repositories/
{account,liability}.repository.js`, `server/services/{account,liability}.service.js`,
`server/controllers/{account,liability}.controller.js`, `server/validators/
{account,liability}.validator.js`, `server/routes/{account,liability}.routes.js`,
`client/src/pages/Accounts.jsx`, `client/src/components/accounts/*`,
`client/src/components/dashboard/NetWorthCard.jsx`, `client/src/api/
{accounts,liabilities}.api.js`, `client/src/hooks/{useAccounts,useLiabilities}.js`
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/portfolio.service.js` (DI, layered CRUD);
`client/src/components/expenses/BudgetCard.jsx` (inline-edit card pattern)
Special rules: this is Sprint 1 of `finance-dashboard/18_9sprint_product_plan.md`,
the plan that now supersedes `05_10day_sprint_plan.md` for what to build next.
`dashboard.service.js`'s `netWorth` is no longer `portfolioValue` — it's
`Σ(Account.balance) + Holding.currentValue − Σ(Liability.balance)`, per
`17_product_strategy.md` §5-6. Accounts/Liabilities are manual-entry only (no bank
sync exists yet — `lastUpdated` timestamps the last manual edit, not a live sync).
`useSettings.js`'s account-deletion hook was renamed `useDeleteAccount` →
`useDeleteUserAccount` to avoid colliding with the new financial-Account entity's
identically-named CRUD hook in `useAccounts.js` — if you're looking for "delete the
user's whole account," it's `useDeleteUserAccount` now.

## Goals (Sprint 2) — Added 2026-08-14
Files: `server/models/Goal.model.js`, `server/repositories/goal.repository.js`,
`server/services/goal.service.js`, `server/controllers/goal.controller.js`,
`server/validators/goal.validator.js`, `server/routes/goal.routes.js`,
`client/src/pages/Goals.jsx`, `client/src/components/goals/*`,
`client/src/api/goals.api.js`, `client/src/hooks/useGoals.js`
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/account.service.js` (layered CRUD, DI);
`server/services/signal.service.js` (exports pure calculation functions
alongside the class, for direct unit testing without mocking the service)
Special rules: `goal.service.js` exports `computeProgressPct`/`computeRemaining`/
`computeRequiredMonthlyContribution`/`computeProjectedCompletionDate`/
`computeStatus` — pure functions verified against `17_product_strategy.md` §11's
Emergency Fund worked example. `requiredMonthlyContribution` and `status` are
both `null` whenever a goal has no `targetDate` (no deadline means no "required"
pace to compare against). `monthlyContribution` is manually entered, not derived
from transaction history — there's no category-to-goal linkage yet to compute a
real rate from. `DAYS_PER_MONTH = 30` is a deliberate flat-month simplification,
not calendar-accurate.

## Financial Inbox: Gmail Auto-Import + PDF Statement Import (Sprints 3-4) — Added 2026-08-14
Files: `server/utils/encryption.js` (new — AES-256-GCM, was referenced but
never built until now), `server/models/{GmailConnection,TransactionCandidate}.model.js`,
`server/repositories/{gmailConnection,transactionCandidate}.repository.js`,
`server/services/{dedup,inbox}.service.js`, `server/adapters/{gmail,pdfStatement}.adapter.js`,
`server/controllers/inbox.controller.js`, `server/validators/inbox.validator.js`,
`server/routes/inbox.routes.js`, `client/src/pages/FinancialInbox.jsx`,
`client/src/components/inbox/*`, `client/src/api/inbox.api.js`,
`client/src/hooks/useInbox.js`
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/account.service.js` (layered CRUD);
`server/services/ai.service.js`'s `#callGemini` (graceful degradation — raw
upstream errors never reach the client); `server/services/signal.service.js`
(exported pure functions — see `gmail.adapter.js`'s `parseTransactionEmail`,
`pdfStatement.adapter.js`'s `parseStatementText`)
Special rules: Gmail OAuth uses `google-auth-library`'s existing `OAuth2Client`
(no new `googleapis` dependency) with `'postmessage'` as the redirect_uri —
required because the frontend uses `@react-oauth/google`'s popup `flow:
'auth-code'`, a separate additive scope request from the existing ID-token
login flow (`GoogleAuthButton.jsx`/`google.adapter.js` are untouched).
`gmail.adapter.js` only ever fetches `format=metadata` + Subject/From headers
+ Gmail's own short `snippet` — **never the full email body**. PDF import uses
`pdf-parse@1.1.1` (pinned — v2 requires Node ≥20.16/22.3 and crashes on this
project's Node 20.11) with `multer`'s `memoryStorage()` — **uploaded files are
never written to disk**, 10MB cap enforced. Gmail tokens are AES-256-GCM
encrypted via `server/utils/encryption.js` before storage; plaintext only ever
exists as short-lived local variables in `inbox.service.js`, never logged.
`dedup.service.js` and `inbox.service.js`'s private `#createCandidate`/
`#alreadySeen` are genuinely shared (not duplicated) between `syncGmail` and
`uploadStatement` — both sources feed the same `TransactionCandidate` pipeline,
and a transaction imported via one source correctly dedupes against the other.
PDF import currently supports **only HDFC Bank's savings-account statement
format** — every other bank is a known, documented gap (extend
`pdfStatement.adapter.js`'s `detectBankFormat`/`parseStatementText` for more).
**Neither ingestion source has been live-tested against real data** — parser
regexes, OAuth refresh-token behavior, and the whole PDF pipeline are
unit/integration-tested against mocks and synthetic fixtures only; expect
real-world tuning once actually connected/uploaded for real (`gmail.readonly`
scope still needs adding in Google Cloud Console — see checkpoint.md).

## Financial Intelligence: Deterministic Analytics Engine + Health Score (Sprint 5) — Added 2026-08-14
Files: `server/analytics/*.js` (7 analyzer modules + `mathUtils.js`),
`server/services/{financialHealthScore,analytics}.service.js`,
`server/models/NetWorthSnapshot.model.js`,
`server/repositories/netWorthSnapshot.repository.js`,
`server/controllers/analytics.controller.js`, `server/routes/analytics.routes.js`,
`client/src/components/dashboard/{HealthScoreWidget,MonthExpensesCard}.jsx`,
`client/src/components/dashboard/NetWorthCard.jsx` (extended),
`client/src/api/analytics.api.js`, `client/src/hooks/useAnalytics.js`
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/signal.service.js` (exported pure
calculation functions); `server/repositories/aiInsightCache.repository.js`
(upsert-by-`userId`+date pattern, mirrored by `netWorthSnapshot.repository.js`)
Special rules: **hard rule, non-negotiable** — every number in
`server/analytics/` and both new services is computed by our own code;
Gemini is never imported or called anywhere in this pipeline (verified via
direct grep during the security-check pass, not just a visual scan).
`NetWorthSnapshot` carries both net worth AND Health Score fields together
(one model, not two) and is captured **lazily on read, no cron job** —
history only accumulates on days a user actually opens the Dashboard/Health
Score. `financialHealthScore.service.js`'s 6 sub-score weights
(20/20/15/15/15/15, summing to exactly 100) and target bands are documented,
named constants — illustrative/tunable per the sprint's own note, not yet
validated against real usage. `goalAnalyzer.js` is built and tested but not
wired into any endpoint yet (the Health Score's own sub-score table has no
Goals component) — Sprint 6's AI Financial Brief is its natural first
consumer. `spendingAnalyzer.js` returns `deltaPct: null` (never `Infinity`)
for a category with zero prior-month spend.

## AI Financial Brief + Copilot Upgrade (Sprint 6) — Added 2026-08-14
Files: `server/services/ai.service.js` (rewritten — `getFinancialBrief` replaces
`getDailyInsights`, `chatWithAdvisor` rewritten, new `buildBriefContext` helper),
`server/models/AIInsightCache.model.js` (`insights` field now `Schema.Types.Mixed`),
`server/config/constants.js` (`DAILY_INSIGHTS_COUNT` → `FINANCIAL_BRIEF_HIGHLIGHTS_COUNT`),
`server/controllers/ai.controller.js`, `server/routes/ai.routes.js`
(`GET /financial-brief` replaces `GET /daily-insights`),
`client/src/api/ai.api.js`, `client/src/hooks/useAI.js` (`useFinancialBrief`),
`client/src/constants/queryKeys.js`, `client/src/components/dashboard/FinancialBriefCard.jsx`
(new — replaces deleted `AIInsightsPanel.jsx`), `client/src/pages/Dashboard.jsx`
(brief card now full-width above the KPI grid), `client/src/pages/AIAdvisor.jsx`
(suggested prompts updated)
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/ai.service.js`'s own existing `#callGemini`
graceful-degradation pattern; `server/analytics/goalAnalyzer.js` (Sprint 5,
unwired until now — this is its first real consumer)
Special rules: `getDailyInsights` was fully consolidated into `getFinancialBrief`,
not kept running alongside it — old route/hook/component deleted outright, no
back-compat shim (see `finance-dashboard/checkpoint.md`'s Sprint 6 Decisions for
why). `buildBriefContext()` is the only thing sent to Gemini — category names,
rounded percentages, and already-computed scores only, never merchant text,
userId, email, or name (same boundary as `getExpenseSuggestions`); see
`finance-dashboard/compressed/ai-integration.md` for the exact shape.
`chatWithAdvisor`'s system instruction now includes the savings rate's trend vs.
last month, not just its current value — needed to actually answer "why did my
savings rate drop?" instead of guessing. `FinancialBriefCard` is placed full-width
at the top of the Dashboard (not the sidebar) per `17_product_strategy.md` §4's
"reason to open the app" framing.

## AI Actions: Confirm / Audit / Undo (Sprint 7) — Added 2026-08-14
Files: `server/models/AuditLog.model.js`, `server/repositories/auditLog.repository.js`,
`server/services/action.service.js`, `server/controllers/action.controller.js`,
`server/validators/action.validator.js`, `server/routes/action.routes.js` (mounted
inside `ai.routes.js` at `/actions`), `server/repositories/budget.repository.js`
(+`removeBudgetLine`), `server/adapters/gemini.adapter.js` (+`sendChatMessageJSON`),
`server/services/ai.service.js` (`chatWithAdvisor` rewritten), `server/services/
settings.service.js` (+`auditLogRepo` cascade delete), `client/src/api/actions.api.js`,
`client/src/hooks/useActions.js`, `client/src/components/ai/ActionConfirmCard.jsx`,
`client/src/pages/AIAdvisor.jsx` (renders proposed actions inline)
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/auth.service.js` (DI); every mutation in
`action.service.js` delegates to an EXISTING service method
(`expenseService`/`goalService`) — never duplicated; security shape (propose/
confirm/audit/undo, no cross-user access) was pre-designed in
`09_compensation_strategies_and_ai_agent.md`, this sprint built it
Special rules: `ACTION_TYPES` (`constants.js`) is a deliberately small, closed
allow-list — `adjust_budget_limit`, `create_goal`, `update_goal`,
`delete_duplicate_transaction` — enforced at three layers (AuditLog schema enum,
`action.validator.js`, and the dispatch-object lookup in `propose`/`confirm`/`undo`,
which throws on any unrecognized type before anything is created). `propose()`
never mutates; `confirm()` is the only path to a real mutation; `undo()` reverses
purely from server-captured `previousState`/`resultState`, never client input.
Every AuditLog read/write is userId-scoped via `BaseRepository` — a cross-user
confirm/undo is a 404 (invisible), not a 403. `delete_duplicate_transaction`'s
propose step re-runs Sprint 3's `dedup.service.js` (`findNearMatches` +
`isDuplicateTransaction`) against the transaction and refuses if it isn't
genuinely flagged. Chat can only trigger `adjust_budget_limit`/`create_goal` —
`update_goal`/`delete_duplicate_transaction` need a real Mongo id Gemini never
sees (not in the anonymized chat context), so those two stay reachable only via
the direct `POST /ai/actions/propose` API for a future dedicated UI affordance.
`sendChatMessageJSON` gives `chatWithAdvisor` a structured `{reply, action}`
envelope (never freeform-parsed); any action Gemini proposes is always
re-validated through `actionService.propose()` before becoming a real AuditLog
row, so Gemini's output can never reach a mutation directly — an
invalid/hallucinated proposal degrades silently to a plain-text reply.
`AI_ACTION_PROPOSAL_TTL_MS` (5 min, propose→confirm) and `AI_ACTION_UNDO_WINDOW_MS`
(60s, confirm→undo, per spec) are both checked lazily, no new cron job.

## Investment Intelligence: Portfolio Health, Benchmark, Broker CSV, MF NAV (Sprint 8) — Added 2026-08-14
Files: `server/services/portfolioHealthScore.service.js`, `server/analytics/mathUtils.js`
(+`clamp`/`linearScore`, moved here from `financialHealthScore.service.js`),
`server/analytics/portfolioAnalyzer.js` (+`resolveBenchmarkPeriod`/`computeBenchmarkReturn`),
`server/adapters/brokerCsv.adapter.js`, `server/adapters/amfi.adapter.js`,
`server/models/AmfiNavCache.model.js`, `server/repositories/amfiNavCache.repository.js`,
`server/services/stock.service.js` (+`getMutualFundNAV`), `server/services/portfolio.service.js`
(+`getPortfolioHealth`/`getBenchmarkComparison`/`importFromCsv`, mutual_fund pricing branch),
`server/controllers/portfolio.controller.js`, `server/routes/portfolio.routes.js`
(+`GET /health`, `GET /benchmark`, `POST /import-csv`), `client/src/components/portfolio/
{PortfolioHealthWidget,BenchmarkComparisonCard,ImportCsvCard}.jsx`, `client/src/pages/Portfolio.jsx`,
`client/src/components/portfolio/HoldingsTable.jsx` (NAV badge)
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/financialHealthScore.service.js` (deterministic
0-100 score, Gemini-never-computes rule); `server/adapters/pdfStatement.adapter.js`
(one documented external-format parser, other formats a known gap)
Special rules: Portfolio Health Score's Diversification sub-score reuses
`financialHealthScore.service.js`'s own exported concentration constants — same
metric, not a second opinion. Performance sub-score is alpha-based (portfolio return
vs. NIFTY50), not an arbitrary absolute target, since the sprint built the benchmark
comparison in the same pass. Benchmark period snaps to the nearest PRESET window
(1m/3m/1y that `stockService.getPriceHistory` already supports) rather than a custom
date range — deliberate, per the sprint's "don't rebuild getPriceHistory" scope.
Broker CSV import supports **only Zerodha Console's holdings export** — every other
broker is a known, documented gap; dedup-by-ticker **skips** an existing ticker,
never merges quantities (a blind merge could fabricate numbers). `Holding.ticker`
stores the AMFI scheme code (not a Yahoo ticker) for `assetClass: 'mutual_fund'`
holdings — same field, different meaning, no schema change. `AmfiNavCache` is its
own single-document/whole-file model (12h TTL) — deliberately NOT folded into
`StockCache`, whose TTL index applies one fixed 5-minute expiry to every document in
the collection, wrong for a once-daily-published file. A CSV row whose ticker would
fail `Holding.model.js`'s own `TICKER_REGEX` is skipped at parse time (caught during
this sprint's security-check pass) — the CSV path has no `express-validator` gate the
way the manual add-holding route does, so this check is `brokerCsv.adapter.js`'s own
responsibility.

## Market Signals Credibility + Demo Mode + Landing Repositioning (Sprint 9) — Added 2026-08-15
Files: `server/models/SignalHistory.model.js`, `server/repositories/signalHistory.repository.js`,
`server/jobs/{signalForwardReturn.job.js,scheduler.js}` (node-cron, newly installed),
`server/services/signal.service.js` (+SignalHistory wiring, `computeTrackRecordStats`,
`getTrackRecord`, `runBacktest`), `server/analytics/backtestEngine.js`,
`server/adapters/yahooFinance.adapter.js` (+`getPriceHistoryRange`),
`server/validators/signal.validator.js` (+`backtestRules`), `server/controllers/
signal.controller.js`, `server/routes/signal.routes.js` (+`GET /track-record`,
`POST /backtest`), `server/services/demo.service.js`, `server/controllers/demo.controller.js`,
`server/routes/demo.routes.js` (mounted at `/api/v1/demo` in `routes/v1/index.js`),
`client/src/components/trading/{TrackRecordCard,BacktestPanel}.jsx`, `client/src/pages/
{Trading,Demo,Landing}.jsx`, `client/src/hooks/{useSignals,useDemo}.js`,
`client/src/api/{signals,demo}.api.js`, `client/src/components/layout/Sidebar.jsx`
(nav label rename)
Feature flag: none (core feature, not gated) — **this is the final sprint of
`18_9sprint_product_plan.md`; all 9 sprints are now complete**
Pattern reference: `server/services/financialHealthScore.service.js`/
`portfolioHealthScore.service.js` (deterministic scoring, reused verbatim by
`demo.service.js` rather than re-derived); `server/adapters/pdfStatement.adapter.js`
(one real historical-data-shape precedent)
Special rules: "Trading" → "Market Signals" is a rename only — routes (`/trading`)
and `signal.service.js`'s underlying rule engine are unchanged, per §12's "don't
oversell an unproven rule engine" guidance. `SignalHistory` is a PERMANENT record,
distinct from `Signal.model.js`'s unchanged 15-min TTL live-signal cache — appended
only on a FRESH non-HOLD signal, best-effort (a write failure never blocks returning
the signal). Track record win-rate is **direction-aware**: a SELL signal wins on a
NEGATIVE forward return, not just BUY on positive — the sprint spec's own example
only describes BUY, but scoring every SELL as an automatic loss would understate the
real track record by roughly half its history (a resolved spec ambiguity, documented
in `computeTrackRecordStats`'s own comment). `backtestEngine.js` reuses Day 9's
`calculateRSI`/`calculateMACD`/`calculateMA`/`applySignalRules` **verbatim** — the
only new code is the historical walk + trade-log bookkeeping; `signal.service.js`
requires `backtestEngine.js` **lazily** (inside `runBacktest()`, not at module top)
specifically to break a circular require, since `backtestEngine.js` itself requires
`signal.service.js` at its own top level. **Demo Mode is a fully static,
hand-authored dataset, never a seeded database user** — `demo.service.js` never
touches MongoDB or `req.user`, which is a structurally stronger "can't leak/mutate
real data" guarantee than a real demo account with extra isolation checks; its two
Health Scores and track record numbers are computed by calling the SAME real pure
scoring functions the authenticated app uses, not hand-faked round numbers.
`demo.routes.js` has no auth middleware AND no POST/PUT/DELETE handler exists on it
at all — read-only is structural, not a runtime check. The demo frontend
(`pages/Demo.jsx`) is one consolidated read-only page, not a parallel authenticated
app shell — it renders zero edit/delete controls anywhere, by construction.

## Admin Panel + Dynamic Feature Flags (post-plan, P4) — Added 2026-08-15
Files: `server/middleware/admin.middleware.js`, `server/services/admin.service.js`,
`server/models/FeatureFlag.model.js`, `server/repositories/featureFlag.repository.js`,
`server/services/featureFlag.service.js`, `server/controllers/admin.controller.js`,
`server/validators/admin.validator.js`, `server/routes/admin.routes.js` (mounted at
`/api/v1/admin`), `server/repositories/user.repository.js` (+`countByRole`/
`updateRole`/`findAllUsers`), `server/services/auth.service.js` (+`reissueTokens`),
`server/services/action.service.js` (+featureFlagService kill-switch),
`client/src/pages/Admin.jsx`, `client/src/hooks/useAdmin.js`, `client/src/api/admin.api.js`,
`client/src/components/layout/Sidebar.jsx` (admin-only nav link)
Feature flag: N/A — this IS the feature-flag system
Pattern reference: `server/services/auth.service.js` (DI); `User.role`/`ROLES.ADMIN`/
`ADMIN_SETUP_TOKEN` all already existed since the Day 1 scaffold — this feature is
wiring them up, not new infrastructure
Special rules: `POST /admin/setup` (not GET+query string — a GET would leak the
secret token into morgan's access logs, caught during this feature's own
security-check pass) promotes the CALLING user and is blocked once ANY admin
exists, checked via `User.countByRole` rather than a permanent one-time-use flag —
recoverable if the sole admin is later demoted, unlike the original spec's design.
`auth.middleware.js` reads `role` straight from the JWT (stateless) — promoting
yourself doesn't take effect on your OWN current session without a fresh token, so
`admin.controller.js`'s `setup` handler calls the new `authService.reissueTokens()`
immediately after promotion. Promoting/demoting a DIFFERENT user does NOT
force-refresh their live session (same stateless-JWT tradeoff already present
everywhere else in this codebase — worst case ~15min staleness). `demoteUser`
refuses self-demotion. `featureFlagService.isEnabled(key, defaultValue)` —
`defaultValue` is chosen per call site: `false` for a new feature's gradual
rollout (fail closed), `true` for a kill switch on something already shipped (fail
open, so the mere absence of a flag row never silently breaks a live feature).
`ai_actions_enabled` (default `true`) is the system's first real consumer — gates
`action.service.js`'s `propose()`/`confirm()` only, never `undo()`, so a user can
always reverse an already-executed mutation regardless of the flag.

## Transaction Foundations: Tags, Rules, Dedup, Global Period (Improvement Sprint 1) — Added 2026-08-17
Files: `server/models/{Tag,Rule}.model.js`, `server/repositories/{tag,rule}.repository.js`,
`server/services/{tag,rule}.service.js`, `server/controllers/{tag,rule}.controller.js`,
`server/validators/{tag,rule}.validator.js`, `server/routes/{tag,rule}.routes.js`,
`server/models/Transaction.model.js` (+`tags`, `fingerprint`), `server/services/
expense.service.js` (+rule application, `buildFingerprint`/`findMatchingRule` exported
pure functions), `server/models/User.model.js` (+`selectedPeriod`), `server/services/
dashboard.service.js` (period-aware cash flow), `client/src/pages/{Rules,SettingsTags}.jsx`,
`client/src/components/expenses/TagPickerModal.jsx`, `client/src/components/common/
PeriodSelector.jsx`
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/account.service.js` (layered CRUD, DI)
Special rules: `Transaction.fingerprint` has a sparse unique index on `{userId, fingerprint}`
— a duplicate-key error (11000) is caught in `addTransaction` and converted to a friendly
`ValidationError`, never a raw Mongo error. Rules are checked (via `findMatchingRule`,
substring match on `whenText`) BEFORE the keyword/hybrid categorizer, not after — an
enabled rule always wins. `selectedPeriod` only drives `dashboard.service.js`'s cash-flow
chart lookback window — Net Worth, Portfolio Value, Month Expenses, and Health Score stay
"this month" by design, not period-aware. See `finance-dashboard/compressed/
transaction-foundations.md`.

## CSV Import + Document Persistence (Improvement Sprint 2) — Added 2026-08-17
Files: `server/utils/gridfs.js`, `server/models/Document.model.js`, `server/repositories/
document.repository.js`, `server/services/document.service.js`, `server/controllers/
document.controller.js`, `server/validators/document.validator.js`, `server/routes/
document.routes.js`, `server/adapters/csvStatement.adapter.js`, `server/services/
expense.service.js` (+`previewCsvImport`/`importFromCsv`), `client/src/components/inbox/
{UploadDocumentCard,DocumentsList}.jsx`, `client/src/components/expenses/
CsvImportModal.jsx`
Feature flag: `FEATURE_FLAG_KEYS.CSV_TRANSACTION_IMPORT_ENABLED` — fail-closed default
(off until an admin enables it), opposite posture from `ai_actions_enabled`'s kill-switch
Pattern reference: `server/services/account.service.js` (layered CRUD); `server/adapters/
pdfStatement.adapter.js` (one real historical-data-shape precedent for a generic-format
CSV parser)
Special rules: documents are stored in GridFS (`mongoose.mongo.GridFSBucket`, bucketName
`'documents'`) — no new object-storage provider, reuses the existing MongoDB Atlas
connection. `gridFsFileId` is stripped from every API response via `document.controller.js`'s
`toSafeDocument()` — it's an internal storage reference, never meant to leave the server.
Document downloads go through an authenticated `apiClient` blob-fetch, never a raw
`<a href>` link — a raw link would silently fail to send the httpOnly cookie once frontend
(Vercel) and backend (Render) are on different production domains. `settings.service.js`'s
`deleteAccount` cascade goes through `documentService.deleteAllForUser` (not
`documentRepo` directly) specifically to avoid orphaning GridFS blobs. See
`finance-dashboard/compressed/csv-import-and-documents.md`.

## Recurring Bills + Subscriptions (Improvement Sprint 3) — Added 2026-08-17
Files: `server/analytics/recurringDetector.js`, `server/models/{RecurringItem,
DismissedRecurringPattern}.model.js`, `server/repositories/{recurringItem,
dismissedRecurringPattern}.repository.js`, `server/services/recurringItem.service.js`,
`server/controllers/recurringItem.controller.js` (+`makeRecurringItemController` factory),
`server/validators/recurringItem.validator.js`, `server/routes/{recurring,
subscription}.routes.js`, `server/services/dashboard.service.js` (+`comingUp` field),
`client/src/components/recurring/{RecurringItemsPage,SuggestionCard,ConfirmedItemCard,
AddRecurringItemModal}.jsx`, `client/src/pages/{Recurring,Subscriptions}.jsx`,
`client/src/components/dashboard/ComingUpWidget.jsx`, `client/src/hooks/
{useRecurring,useSubscriptions}.js`
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/signal.service.js` (exported pure calculation
functions); `server/controllers/recurringItem.controller.js`'s factory function mirrors
the shared-model-plus-boolean-flag design already used by `RecurringItem.isSubscription`
Special rules: one shared `RecurringItem` model (`isSubscription` boolean) serves both the
Recurring and Subscriptions pages, not two collections — deliberate, avoids duplicating
near-identical CRUD. Suggestions are NEVER persisted server-side — `recurringDetector.js`
recomputes them fresh from real transaction history on every `GET`, and the client
round-trips the full suggestion payload back to the server on Keep (`patternKey =
${normalizedMerchant}|${cadence}`). Dismissed-pattern state (`DismissedRecurringPattern`)
is genuinely shared between both pages — ignoring a suggestion on either page hides it on
both — and its count/restore endpoints are mounted only once, on `/api/v1/recurring`, not
duplicated under `/subscriptions`. A hint-less candidate (no subscription/bill keyword
match) is held to a stricter bar (3+ occurrences, ≤3% amount variation, monthly+ cadence
only) and is only ever surfaced on the Recurring page, never Subscriptions — no signal it's
actually a subscription. Dashboard's "Coming Up" widget reads directly off
`dashboard.service.js`'s `getSummary()` response (`comingUp` field, top 5 active items with
a future `nextDate`, soonest first) — no separate fetch. See `finance-dashboard/compressed/
recurring-and-subscriptions.md`.

## Dashboard & Automation Polish (Improvement Sprint 4, final) — Added 2026-08-17
Files: `server/models/Category.model.js`, `server/repositories/category.repository.js`,
`server/services/category.service.js`, `server/controllers/category.controller.js`,
`server/validators/category.validator.js`, `server/routes/category.routes.js`,
`server/repositories/transaction.repository.js` (+`findRecentTransactions`),
`server/services/dashboard.service.js` (+`recentActivity`, `netWorthIsSet`),
`server/validators/{expense,rule}.validator.js` (static `isIn(EXPENSE_CATEGORIES)` →
async `isValidCategory` custom validator), `server/models/Rule.model.js` (`thenCategory`
enum → plain String), `server/services/action.service.js` (+`categoryService` DI),
`server/services/ai.service.js` (+`categoryService` DI, chat prompt includes custom
categories), `server/strategies/categorization/gemini.strategy.js` (+`categoryService`
DI, classification prompt includes custom categories), `server/repositories/
gmailConnection.repository.js` (+`findAllConnected`), `server/jobs/gmailAutoSync.job.js`
(new, registered in `jobs/scheduler.js`), `server/services/settings.service.js`
(+`#cascadeDeleteAllData` private helper shared by `deleteAccount`/new `wipeData`),
`server/controllers/settings.controller.js` (+`wipeData`), `server/validators/
settings.validator.js` (+`wipeDataRules`), `server/routes/settings.routes.js`
(+`POST /wipe-data`), `client/src/pages/SettingsCategories.jsx`, `client/src/hooks/
useCategories.js` (+`useCategoryNames` flat-list selector), `client/src/components/
dashboard/RecentActivityWidget.jsx`, `client/src/components/dashboard/NetWorthCard.jsx`
("Not set" state), `client/src/pages/Dashboard.jsx` (+Income KPICard)
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/tag.service.js` (idempotent-duplicate-on-create,
mirrored by `category.service.js`); `server/services/auth.service.js` (DI)
Special rules: categories are additive-only — a custom category can't duplicate a
built-in name (case-insensitively) and built-ins can never be deleted; every former
`EXPENSE_CATEGORIES.includes()`/`isIn(EXPENSE_CATEGORIES)` check across the codebase now
goes through `categoryService.getAllCategoryNames(userId)`/`isValidCategory(userId, name)`
instead, so a user's custom categories work everywhere a category is picked or validated.
`gmailConnectionRepo.findAllConnected()` is deliberately unscoped (no userId filter) —
correct, since its only caller is the internal daily cron job, never a route.
`gmailAutoSync.job.js` reuses `inboxService.syncGmail(userId)` verbatim per connected
user, best-effort (one user's failure never blocks the rest) — no new sync logic, purely
the iteration layer. `wipeData(userId, password)` shares its cascade-delete list with
`deleteAccount` via `#cascadeDeleteAllData`, but skips `userRepo.deleteAccount` so the
login session survives; emits `user.dataWiped` instead of `user.deleted`.
`gmailAutoSync.job.test.js`'s dependencies are injected as function parameters, not
`jest.mock()`ed — this project's testing rule ("mock via DI, never `jest.mock()` at
module level") was briefly violated in a first draft and fixed before merge. See
`finance-dashboard/compressed/dashboard-automation-polish.md`.

## Multi-Provider AI: Gemini + Groq (Sprint 5) — Added 2026-08-18
Files: `server/adapters/groq.adapter.js`, `server/services/aiProvider.service.js`,
`server/config/constants.js` (+`AI_PROVIDERS`, `GROQ_MODEL`, `GROQ_MAX_TOKENS`),
`server/models/User.model.js` (+`aiProvider`), `server/services/settings.service.js`
(+`aiProvider` in `updateProfile`), `server/validators/settings.validator.js`
(+`aiProvider` rule), `server/services/ai.service.js` (`#callGemini` → `#callAI` with
fallback; new `chatCompare`), `server/controllers/ai.controller.js` (+`chatCompare`),
`server/routes/ai.routes.js` (+`POST /chat/compare`), `client/src/pages/SettingsAI.jsx`,
`client/src/components/settings/SettingsTabs.jsx` (+AI tab), `client/src/pages/
AIAdvisor.jsx` (+Compare Gemini & Groq toggle), `client/src/api/ai.api.js`
(+`chatCompare`), `client/src/hooks/useAI.js` (+`useChatCompare`)
Feature flag: none (core feature, not gated)
Pattern reference: `server/services/ai.service.js` (DI, existing `#callGemini` NFR-REL-02
pattern — friendly errors only, never raw upstream text); `strategies/categorization/`'s
factory pattern (mirrored by `aiProvider.service.js`)
Special rules: `groq.adapter.js` mirrors `gemini.adapter.js`'s exact 4-function interface
against Groq's OpenAI-compatible `/chat/completions` endpoint. Groq's hosted models
(default `openai/gpt-oss-20b`) are reasoning models — a too-small `max_tokens` truncates
before any visible `content` is produced (confirmed live: 20 fails, 300 succeeds), so
`GROQ_MAX_TOKENS` is a generous 1024, and the adapter throws a clear
"truncated by max_tokens" error rather than a cryptic `JSON.parse(undefined)` failure.
`#callAI(preferredProvider, fn, friendlyMessage)` tries the user's `User.aiProvider`
preference first (default `gemini`) and automatically falls back to the other provider
on any failure — only throws `ServiceUnavailableError` if both fail. `chatCompare`
queries every provider via `Promise.allSettled` (one provider's failure never blocks the
other's reply), charges the user's 30/day AI quota exactly once regardless of provider
count, and deliberately never proposes an AI Action — no sensible confirm UI exists for
two different models potentially proposing two different mutations. The user's submitted
ChatGPT/OpenAI API key failed live verification against OpenAI's own API and was never
stored as working (`OPENAI_API_KEY` is blank in `.env`) — Groq was substituted as the
free second provider instead. See `finance-dashboard/compressed/multi-provider-ai.md`.

## AI Actions/Reports/Stock Alerts/AI Stock Analysis/IPO Tracker (Sprint 6) — Added 2026-08-18
Files: `server/config/constants.js` (+`ACTION_TYPES.ADD_TRANSACTION`,
`IPO_CALENDAR_CACHE_TTL_SECONDS`, `IPO_CALENDAR_LOOKBACK_DAYS`,
`IPO_CALENDAR_LOOKAHEAD_DAYS`, `IPO_WINDOW_TO_DAYS`, `IPO_REMINDER_LEAD_DAYS`,
`FEATURE_FLAG_KEYS.IPO_TRACKER_ENABLED`), `server/services/action.service.js`
(+`#proposeAddTransaction`, wired into propose/confirm/undo dispatch tables),
`server/models/AuditLog.model.js` (`actionType` enum now derives from
`ACTION_TYPES`), `server/services/ai.service.js` (+`add_transaction` in
`CHAT_ACTIONABLE_TYPES` + chat system instruction; new `analyzeStock`,
+`signalService`/`stockService` DI), `server/controllers/ai.controller.js`
(+`analyzeStock`), `server/validators/ai.validator.js` (+`stockAnalysisRules`),
`server/routes/ai.routes.js` (+`POST /stock-analysis/:ticker`),
`server/services/dashboardExport.service.js` (new — `exceljs`+`pdfkit`, pure
functions, no DI), `server/controllers/dashboard.controller.js`
(+`exportDashboard`), `server/validators/dashboard.validator.js`
(+`exportDashboardRules`), `server/routes/dashboard.routes.js`
(+`GET /export`), `server/models/Watchlist.model.js` (+`stocks[].alertSentAt`),
`server/repositories/watchlist.repository.js` (+`findAllWithPendingAlerts`,
`markAlertSent`; `setAlert` resets `alertSentAt`), `server/services/
email.service.js` (+`sendStockAlertEmail`, `sendIpoReminderEmail`),
`server/jobs/stockAlert.job.js` (new), `server/adapters/finnhub.adapter.js`
(new), `server/models/{IpoCalendarCache,IPOWatch}.model.js` (new),
`server/repositories/{ipoCalendarCache,ipoWatch}.repository.js` (new),
`server/services/ipo.service.js` (new), `server/controllers/ipo.controller.js`
(new), `server/validators/ipo.validator.js` (new), `server/routes/
ipo.routes.js` (new, mounted at `/api/v1/ipo`), `server/jobs/
ipoReminder.job.js` (new), `server/jobs/scheduler.js` (+2 jobs, now 4 total),
`server/services/settings.service.js` (+`ipoWatchRepo` cascade delete +
export), `client/src/api/{dashboard,ai,ipo}.api.js`, `client/src/hooks/
{useDashboard,useAI,useIpo}.js`, `client/src/pages/Dashboard.jsx` (+export
buttons), `client/src/components/portfolio/StockAnalysisPanel.jsx` (new, on
`StockDetail.jsx`), `client/src/pages/IpoTracker.jsx` (new),
`client/src/components/ipo/AddIpoModal.jsx` (new), `client/src/components/
trading/AlertModal.jsx` (copy fix — now accurately says email, not just
in-app), `client/src/constants/routes.js` (+`IPO_TRACKER`), `client/src/
components/layout/Sidebar.jsx` (+nav entry)
Feature flag: `FEATURE_FLAG_KEYS.IPO_TRACKER_ENABLED` — fail-closed default
(off until an admin enables it), same posture as `csv_transaction_import_enabled`
Pattern reference: `server/services/action.service.js`'s existing propose/
confirm/undo dispatch tables (`add_transaction` is a 5th slot, not new
infrastructure); `server/repositories/amfiNavCache.repository.js` (shared
single-doc cache pattern, reused verbatim by `ipoCalendarCache.repository.js`);
`server/services/email.service.js`'s existing graceful-degradation
`sendBudgetAlertEmail` pattern (mirrored by the two new send functions)
Special rules: `add_transaction` closes the exact gap the user originally
reported ("add the expense of this category on this day... it will not do
it") — chat can now trigger it since, like `adjust_budget_limit`/
`create_goal`, it needs no pre-existing Mongo id. Dashboard export reuses
`dashboard.service.js`'s `getSummary()` verbatim — no new aggregation
query. **Stock price-alert emails never existed before this sprint** —
`watchlist.service.js`'s `alertTriggered` flag was always computed
on-demand only (page-load-triggered, no persistence, no email); `
stockAlert.job.js` is the actual notification path, checked every 30 min
during market hours (09:00-16:00 IST, weekdays), deduped via the new
`alertSentAt` field which resets whenever the user edits the threshold so a
new threshold re-arms. `analyzeStock` follows the same non-negotiable rule
as every AI surface in this codebase — the AI provider only narrates
`signal.service.js`/`stock.service.js`'s already-computed numbers, never
calculates anything itself; it's public market data so the usual PII
anonymization boundary doesn't apply, but it still costs 1 of the user's
30/day AI quota. **IPO Tracker data source is Finnhub's free `/calendar/ipo`
endpoint, no scraping** — a deliberate decision made explicitly by the user
(see `finance-dashboard/19_sprint6_actions_reports_ipo_plan.md`). Both the
window-filtered auto-detect browse (1m/3m/6m/1y) and the manual-add search
read from the SAME shared `IpoCalendarCache` (30 days back to 1 year
forward, 12h TTL) — no per-window Finnhub call. `AddIpoModal.jsx`'s manual
add is a dynamic search-and-pick over real Finnhub data, never free-text
typing, per the decided design. IPO reminder emails fire once per tracked
IPO, `IPO_REMINDER_LEAD_DAYS` (3) days before `expectedDate` — flagged as an
undecided detail in the sprint plan doc, chosen as the simplest reasonable
default. **Neither the stock-alert nor IPO-reminder cron jobs have been
tested against real live data this session** — both are unit/integration-
tested against mocks only. See `finance-dashboard/compressed/
sprint6-actions-reports-ipo.md`.

## AI Auto-Confirm Toggle + Global Voice/Text Chatbot (UI Overhaul Phase 1) — Added 2026-08-18
Files: `server/models/User.model.js` (+`aiAutoConfirm`), `server/services/
settings.service.js` (+`aiAutoConfirm` in `updateProfile`), `server/
validators/settings.validator.js` (+rule), `server/services/action.service.js`
(+`userRepo` DI, auto-confirm branch in `propose()`), `client/src/pages/
SettingsAI.jsx` (+toggle card), `client/src/components/chat/{ChatWidget,
ChatPanel,HudOrb}.jsx` (new), `client/src/hooks/{useSpeechRecognition,
useVoiceLevel,useSpeechSynthesis}.js` (new), `client/src/utils/chatSound.js`
(new), `client/src/styles/chatWidget.css` (new), `client/src/components/
layout/AppLayout.jsx` (+mount)
Feature flag: none (core feature) — auto-confirm still passes through the
existing `ai_actions_enabled` kill-switch since it calls the real `confirm()`
Pattern reference: `server/services/action.service.js`'s own propose/confirm
dispatch tables; `client/src/pages/AIAdvisor.jsx`'s chat/`ActionConfirmCard`
reuse pattern (the widget is a second, independent consumer of the same
`POST /ai/chat` + actions infra, not a fork of it)
Special rules: `User.aiAutoConfirm` (default `false`) is checked inside
`action.service.js`'s `propose()` itself, not in the chat layer — after
creating the proposed `AuditLog` it immediately calls its own `confirm()`
when the flag is on, so EVERY `propose()` caller (chat today, any future
direct-API caller) gets the same behavior from one place. A failed
auto-confirm falls back to leaving the action `'proposed'` (never falsely
reports `'executed'`) and is logged via `logger.warn`, not silently
swallowed — found and fixed during this feature's own `security-check`
pass. The global chat widget (`components/chat/`) is mounted once in
`AppLayout.jsx` so it persists across route navigation on every
authenticated page, and reuses the **exact same** `POST /ai/chat` request
shape and `ActionConfirmCard` component `/ai-advisor` already uses — the
backend never knows whether a message came from voice or the keyboard.
**Deliberately its own independent conversation thread, not shared state
with `/ai-advisor`** — the simplest safe default; that page is untouched.
Voice input (`useSpeechRecognition.js`, Web Speech API) and the voice-
reactive orb glow (`useVoiceLevel.js`, a SEPARATE `getUserMedia` +
`AnalyserNode` tap, since `SpeechRecognition` never exposes raw audio) are
both feature-detected with a typed-only fallback — neither has been tested
against real microphone input, only code-reviewed (no mic available in the
browser-automation verification environment this session). Spoken replies
(`useSpeechSynthesis.js`) default OFF, toggleable via `localStorage`. HUD
sound cues (`chatSound.js`) are synthesized Web Audio oscillator chirps, not
audio assets — an original approximation of the user-provided reference
video's style, since that video's audio track couldn't be heard through any
available tool (only a single visual frame was inspectable). New `.chat-
widget`-scoped color tokens in `chatWidget.css` are deliberately NOT merged
into the site-wide `tokens.css` — this widget is brand-new UI free to adopt
the new blue-glass aesthetic immediately, while Phase 2 owns migrating the
other existing pages. See `finance-dashboard/compressed/
phase1-ai-confirm-and-chat-widget.md` and `finance-dashboard/
20_ui_overhaul_and_voice_chatbot_plan.md` for the full 2-phase plan.

## UI Overhaul Phase 2 — scoped to Landing/Login/Register (2026-08-18)
Files: `client/src/styles/authTheme.css` (new), `client/src/pages/{Landing,
Login,Register}.jsx` (rewritten)
Feature flag: none — pure CSS/markup, no backend involvement
Pattern reference: `client/src/styles/chatWidget.css` (same self-contained
scoped-stylesheet pattern — a `.{scope}` wrapper class owns its own token
set, nothing added to the site-wide `tokens.css`)
Special rules: **this was attempted first as a full ~30-page site-wide
token migration and then explicitly walked back to exactly these 3 pages**,
per the user's mid-session correction — don't read this entry as "Phase 2 is
done," it's a deliberately narrow slice; every other page (Dashboard,
Portfolio, Settings, Admin, etc.) is unchanged and still uses the original
Apple-glass palette in `tokens.css`. The new theme's dark values are literal
`Updated Design.md` values (bg `#020814`, accent `#00F0FF`); light values
are a symmetric derivation the spec itself doesn't provide (crisp border +
soft shadow instead of a blur-halo — same intent, different technique, not
a color inversion). Exo 2 (`@fontsource/exo-2`, weights 400/500/700) is
imported only inside `authTheme.css`, which only these 3 already-lazy-loaded
route chunks import — every other page's bundle pays zero cost for a font
it doesn't use, confirmed via the production build's per-route chunk sizes.
No new global Tailwind color/radius keys were added (arbitrary values like
`rounded-[16px]` and inline `style` used instead) — a deliberate choice to
make it structurally impossible for this change to leak into any other
page. See `finance-dashboard/compressed/phase2-auth-theme.md` and
`checkpoint.md`'s Decisions section for the full story of the scope
correction — read that before assuming Phase 2 continues to more pages
without being asked again.

## UI Overhaul Phase 2 — genuine WebGL 3D on Landing only (2026-08-18)
Files: `client/src/components/three/{LandingScene,AmbientGeometry,
CameraRig}.jsx` (new), `client/src/hooks/{usePointerTilt,
useReducedMotion}.js` (new), `client/src/pages/Landing.jsx` (rewritten),
`client/src/styles/authTheme.css` (+`.auth-tilt-card`), `Updated Design.md`
(repo root, +"3D Visual System" section)
New deps: `three`, `@react-three/fiber@8`, `@react-three/drei@9` (free,
MIT-licensed)
Feature flag: none — pure frontend, no backend involvement
Pattern reference: `client/src/styles/authTheme.css`/`chatWidget.css`'s
scoped-stylesheet discipline; r3f's standard "mutate refs inside
`useFrame`, never React state" performance pattern
Special rules: **this is a genuine WebGL scene (real `PerspectiveCamera`,
depth-separated layers, ambient rotating geometry, `drei` `<Sparkles>`
particles, cyan+amber point lights, pointer-driven camera parallax via
r3f's built-in `state.pointer`) — not CSS/SVG pretending to be 3D**, per
the user's own explicit spec in `Updated Design.md`'s new "3D Visual
System" section. Scoped to **Landing only in this round** — Login/Register
keep the existing 2D `authTheme.css` glass treatment; **the same full-3D
treatment was later extended to Dashboard/Portfolio/Expenses/Settings, see
the entry below** — every other page remains untouched. `usePointerTilt.js`'s ±4° card tilt is CSS
`transform`-based, which the spec itself explicitly allows as a
"supporting effect" layered on top of the real WebGL scene, not a
substitute for it. Performance safeguards: `dpr` capped `[1, 1.5]`,
render loop paused via `document.visibilitychange`, `useReducedMotion`
(matchMedia) freezes all animation without unmounting the scene. **Known,
accepted cost**: Landing's JS chunk grew to ~237KB gzipped from Three.js —
inherent to genuine WebGL, isolated entirely to Landing's own lazy-loaded
route chunk (confirmed via the production build's per-route sizes), paid
by zero other pages. See `finance-dashboard/compressed/
phase2-landing-3d.md` and `checkpoint.md` for the full story — including
that this stops at Landing pending the user's explicit review before
continuing to more pages, per their own instruction.

## UI Overhaul Phase 2 — 3D glass theme on Dashboard/Portfolio/Expenses/Settings (2026-08-19)
Files: `client/src/styles/tokens.css` (+`.theme-blue-glass` scoped
light/dark palette, `.glass-hero` utility), `client/src/components/
common/Card.jsx` (+`hero` tier in `GLASS_TIER_CLASS`), `client/src/
components/common/KPICard.jsx` (+`tier` prop passthrough), `client/src/
components/three/LandingScene.jsx` (+`mode` — `'absolute'` Landing hero
vs `'fixed'` full-viewport in-app — and `density` — `'full'` vs
`'reduced'` particle/light count — props), `client/src/hooks/
useChartColors.js` (+optional `scopeRef` param, `useMemo` → `useLayoutEffect`),
`client/src/components/charts/{CashFlowChart,AllocationPieChart,
CategoryBreakdownChart}.jsx` (+`colorScopeRef` prop), `client/src/pages/
{Dashboard,Portfolio,Expenses,Settings,SettingsSecurity,SettingsAI,
SettingsData,SettingsTags,SettingsCategories}.jsx` (each wrapped in
`.theme-blue-glass` + mounts `<LandingScene mode="fixed" density="reduced" />`),
`client/src/components/dashboard/{NetWorthCard,HealthScoreWidget,
FinancialBriefCard,MonthExpensesCard}.jsx` and `client/src/components/
portfolio/{PortfolioHealthWidget,BenchmarkComparisonCard}.jsx` (Card
instances → `tier="hero"`)
Feature flag: none — pure frontend, no backend involvement
Pattern reference: this file's own "genuine WebGL 3D on Landing only"
entry above (same `LandingScene`, extended via new props rather than
forked); `Card.jsx`'s pre-existing `ultrathin/thin/regular/thick` tier
map (mirrored by the new `hero` tier)
Special rules: **`.theme-blue-glass` redefines the same CSS custom
property names every existing component already reads** (`--color-bg-base`,
`--color-accent`, `--glass-bg`, plus new `--glow-*`/`--glass-hero-a`/
`--chart-cat-*` overrides) — applying the class to a page's content div
re-themes nearly everything with zero per-component edits, since CSS
custom properties cascade normally through DOM nesting (unlike
`getComputedStyle(document.documentElement)`, which does NOT see nested
overrides — the exact bug `useChartColors.js` had and was fixed for,
found proactively before it could ship). Scoped to **each page's own
content div, never `AppLayout.jsx`'s shared Sidebar/topbar/chat-widget
shell** — deliberate, since only 4 of ~26 authenticated pages are in
scope; verified live this reads as an intentional chrome-vs-content
layering, not a bug. **Hero tier is reserved for summary/hero numbers
and charts** (KPI rows, Net Worth, Health Score, Financial Brief, Cash
Flow chart, Portfolio Health, Benchmark Comparison, allocation pie
charts, Budget vs Actual chart) — **dense tabular/form surfaces stay on
the default tier** (Holdings table, transaction list, Import CSV, AI
suggestion panels, every Settings form card) per the session's
established intensity-calibration principle. `LandingScene`'s Three.js
chunk is a single shared chunk across all 5 pages that mount it
(confirmed via the production build), so the ~237KB gzipped WebGL cost
from the Landing-only entry above is paid once per session, not once per
page. Still not extended to the ~22 remaining authenticated pages
(Accounts, Goals, Financial Inbox, Trading/Watchlist, AI Advisor, Admin,
Rules, Recurring, Subscriptions, IPO Tracker, Demo, StockDetail,
Budgets) — confirmed unaffected, don't extend further without being
asked. See `finance-dashboard/compressed/phase2-4page-3d-rollout.md`
and `checkpoint.md` for the full story.
