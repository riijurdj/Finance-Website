# High Level Design (HLD) — FinanceAI
> Designed for 2-5 users today. Scales to 1M+ users tomorrow. Addition, not modification.

---

## 1. System Context (C4 Level 1)

Who uses the system and what external systems it touches:

```
┌─────────────────────────────────────────────────────────────────────┐
│                        EXTERNAL ACTORS                              │
│                                                                     │
│  [User]──────────────────────────────────────────────────────────┐ │
│    ↓ HTTPS                                                         │ │
│  [Admin]─────────────────────────────────────────────────────────┤ │
│                                                                   ↓ │
│  [Google OAuth] ←── auth handshake ──→ [ FinanceAI Platform ]    │ │
│  [Gmail API]    ←── expense import ──→                            │ │
│  [Gemini API]   ←── AI analysis   ──→                            │ │
│  [Zerodha API]  ←── portfolio data ──→                            │ │
│  [Yahoo Finance]←── stock prices  ──→                            │ │
│  [AMFI India]   ←── MF NAV data   ──→                            │ │
│  [n8n Automator]←── event triggers ──→                           │ │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 2. Container Architecture (C4 Level 2)

The system is split into independent deployable units (containers):

```
┌───────────────────────────────────────────────────────────────────┐
│                        FinanceAI Platform                         │
│                                                                   │
│  ┌──────────────────┐    ┌──────────────────┐                    │
│  │  React SPA       │    │  Express API      │                    │
│  │  (Vite + Tailwind│    │  Server           │                    │
│  │   Redux + RQ)    │◄──►│  (Node.js)        │                    │
│  │                  │    │                   │                    │
│  │  Deployed:       │    │  Deployed:        │                    │
│  │  Vercel          │    │  Render / Railway │                    │
│  └──────────────────┘    └────────┬──────────┘                    │
│                                   │                               │
│                    ┌──────────────┼──────────────┐                │
│                    ↓              ↓               ↓                │
│           ┌───────────────┐ ┌──────────┐ ┌─────────────┐          │
│           │ MongoDB Atlas │ │  n8n     │ │ File Store  │          │
│           │ (Primary DB)  │ │ Automator│ │ (PDFs, temp)│          │
│           │               │ │          │ │             │          │
│           │ Free M0 now   │ │ Self-    │ │ Local/S3    │          │
│           │ M10 at scale  │ │ hosted   │ │ later       │          │
│           └───────────────┘ └──────────┘ └─────────────┘          │
└───────────────────────────────────────────────────────────────────┘
```

Each container can be scaled, replaced, or upgraded independently.

---

## 3. Component Architecture (C4 Level 3)

Inside the API Server:

```
Express API Server
│
├── app.js                    ← Middleware pipeline (order matters)
│   ├── helmet()              ← Security headers
│   ├── cors()                ← Origin whitelist
│   ├── rateLimit()           ← Global rate limiter
│   ├── express.json()        ← Body parser
│   └── morgan()              ← Request logging
│
├── routes/                   ← HTTP entry points only
│   ├── auth.routes.js
│   ├── portfolio.routes.js
│   ├── expenses.routes.js
│   ├── stocks.routes.js
│   ├── ai.routes.js
│   ├── signals.routes.js
│   ├── upload.routes.js
│   └── admin.routes.js
│
├── middleware/               ← Cross-cutting concerns
│   ├── auth.middleware.js    ← JWT verification
│   ├── admin.middleware.js   ← Role check
│   ├── validate.middleware.js← Input validation runner
│   ├── rateLimitPerUser.js   ← Per-user AI quota
│   └── errorHandler.js       ← Central error handler
│
├── controllers/              ← Request/response handling only
│   ├── auth.controller.js
│   ├── portfolio.controller.js
│   ├── expenses.controller.js
│   └── ...
│
├── services/                 ← ALL business logic lives here
│   ├── auth.service.js
│   ├── portfolio.service.js
│   ├── expense.service.js
│   ├── stock.service.js      ← Orchestrates data sources
│   ├── gemini.service.js
│   ├── gmail.service.js
│   ├── broker.service.js     ← Orchestrates Zerodha/Upstox/Angel
│   ├── signal.service.js
│   ├── agent.service.js      ← AI function-calling agent
│   └── pdf.service.js        ← Bank statement parsing
│
├── repositories/             ← ALL database access lives here
│   ├── user.repository.js
│   ├── holding.repository.js
│   ├── transaction.repository.js
│   ├── budget.repository.js
│   ├── signal.repository.js
│   └── watchlist.repository.js
│
├── adapters/                 ← External API wrappers (swap without touching services)
│   ├── zerodha.adapter.js
│   ├── upstox.adapter.js
│   ├── yahooFinance.adapter.js
│   ├── twelveData.adapter.js
│   └── amfi.adapter.js
│
├── models/                   ← Mongoose schemas only, no logic
│   ├── User.model.js
│   ├── Holding.model.js
│   ├── Transaction.model.js
│   ├── Budget.model.js
│   ├── Signal.model.js
│   ├── Watchlist.model.js
│   └── FeatureFlag.model.js
│
├── jobs/                     ← Scheduled background tasks
│   ├── scheduler.js          ← Registers all cron jobs
│   ├── portfolioRefresh.job.js
│   ├── mfNavUpdate.job.js
│   ├── signalGeneration.job.js
│   └── dailyInsights.job.js
│
├── events/                   ← Event bus (for decoupled communication)
│   ├── eventBus.js
│   ├── handlers/
│   │   ├── onTransactionCreated.js
│   │   ├── onPortfolioUpdated.js
│   │   └── onAlertTriggered.js
│
└── config/                   ← All config in one place
    ├── database.js
    ├── constants.js
    └── featureFlags.js
```

---

## 4. Data Flow Diagrams

### Flow 1: User Loads Dashboard

```
Browser                  API Server              MongoDB        External APIs
  │                          │                      │               │
  ├─GET /api/dashboard/─────►│                      │               │
  │  summary                 │                      │               │
  │                          ├─verify JWT           │               │
  │                          ├─check userId ────────►               │
  │                          │                      │               │
  │                          ├─getHoldings(userId)──►               │
  │                          ├─inject live prices ──────────────────►
  │                          │◄─────────────────────────────────────│
  │                          ├─getExpenses(userId)──►               │
  │                          ├─calculate summary    │               │
  │◄────────────────────────►│                      │               │
  │  { netWorth, pnl,        │                      │               │
  │    expenses, cashflow }  │                      │               │
```

### Flow 2: Gmail Auto-Import (n8n Triggered)

```
Gmail             n8n               API Server          MongoDB
  │                │                    │                  │
  ├─new email ────►│                    │                  │
  │  (bank alert)  │                    │                  │
  │                ├─parse email text   │                  │
  │                ├─extract: amount,   │                  │
  │                │  merchant, date    │                  │
  │                ├─POST /api/expenses/│                  │
  │                │  auto-import ─────►│                  │
  │                │                   ├─AI categorize     │
  │                │                   ├─dedup check ─────►│
  │                │                   ├─create if new ───►│
  │                │◄──────────────────│                  │
  │                ├─label email        │                  │
  │                │  "imported"        │                  │
```

### Flow 3: AI Agent Action

```
Browser           API Server          Gemini API          MongoDB
  │                  │                    │                  │
  ├─POST /api/ai/───►│                    │                  │
  │  agent           │                    │                  │
  │  {message,page}  │                    │                  │
  │                  ├─build safe ────────►                  │
  │                  │  context           │                  │
  │                  │◄─function_call─────│                  │
  │                  │  {tool, params}    │                  │
  │◄─────────────────│                    │                  │
  │  confirmation    │                    │                  │
  │  prompt          │                    │                  │
  ├─user confirms ──►│                    │                  │
  │                  ├─execute tool ─────────────────────────►
  │                  │◄───────────────────────────────────────
  │◄─────────────────│                    │                  │
  │  success message │                    │                  │
```

---

## 5. Multi-Tenancy Design (2-5 Users → 1M Users)

### Current (Phase 1): Shared Database, Isolated Data

All users share one MongoDB cluster. Data isolation is enforced at the application layer.

**The golden rule: every query filters by `userId` — always.**

```javascript
// WRONG — never do this
const holdings = await Holding.find({});

// RIGHT — always scope to userId
const holdings = await Holding.find({ userId: req.user._id });
```

This is enforced at the Repository layer (see LLD), so developers can't accidentally bypass it.

### Future (Phase 2, 100K+ users): Sharding

MongoDB Atlas supports horizontal sharding. Shard key: `userId`.
All user data for a given userId lands on the same shard = fast queries, no cross-shard joins.

Zero code changes required — just a MongoDB Atlas configuration change.

### Future (Phase 3, 1M+ users): Microservices

The component design already supports this:
- `auth.service.js` → Auth microservice
- `stock.service.js` → Stock data microservice
- `expense.service.js` → Expense microservice
- `ai.service.js` → AI microservice

Add an API Gateway in front, change the routes to point to service URLs instead of local function calls. No business logic changes. This is the "addition, not modification" principle in action.

---

## 6. Scalability Tiers

| Tier | Users | Infrastructure | Cost/month |
|---|---|---|---|
| Phase 1 (now) | 2–5 | Vercel Free + Render Free + MongoDB M0 | ₹0 |
| Phase 2 | 100–500 | Vercel Pro + Railway Starter + MongoDB M10 | ~₹3,000 |
| Phase 3 | 1K–10K | Vercel Pro + Railway Team + MongoDB M30 + Redis | ~₹15,000 |
| Phase 4 | 100K+ | AWS/GCP + MongoDB Atlas Dedicated + CDN + Kafka | ₹1L+ |

**The code does not change between Phase 1 and Phase 3.** Only infrastructure changes.

---

## 7. Security Architecture (High Level)

```
Internet
  │
  ├─[Vercel Edge] → HTTPS enforced, DDoS protection, CDN
  │
  ├─[Express Middleware Stack]
  │    ├─ helmet()          → Secure HTTP headers
  │    ├─ cors()            → Whitelist only frontend origin
  │    ├─ rateLimit()       → 200 req/15min global
  │    ├─ authMiddleware()  → JWT verify, attach req.user
  │    └─ validate()        → Input sanitization
  │
  ├─[Service Layer]
  │    └─ Business logic — userId scoping mandatory
  │
  ├─[Repository Layer]
  │    └─ All queries parameterized via Mongoose (no injection risk)
  │
  └─[MongoDB Atlas]
       ├─ IP whitelist (only backend server IP)
       ├─ TLS enforced
       └─ No public internet access
```

**Sensitive data handling:**
- JWT: httpOnly cookie, Secure, SameSite=Strict (XSS-proof)
- Passwords: bcrypt, salt=12, never returned in API response
- Broker tokens: AES-256 encrypted before storing in MongoDB
- Gmail tokens: AES-256 encrypted at rest
- Gemini: anonymized context only (no raw financial data ever)

---

## 8. Resilience Design

| Failure | Fallback Behavior |
|---|---|
| Yahoo Finance API down | Try Twelve Data → serve cached price (with stale warning) |
| Gemini API down | "AI suggestions temporarily unavailable" — rest of app works |
| Gmail import fails | User can manually add or upload PDF — no data loss |
| MongoDB slow query | React Query serves cached data — user sees stale indicator |
| n8n automation missed | Hourly cron job as backup catch-all |
| Broker API token expired | Alert user to reconnect — portfolio shows last known values |

**Design principle**: Any single external service can go down without taking the whole app down.

---

## 9. Deployment Architecture

```
                    GitHub (source of truth)
                         │
            ┌────────────┴────────────┐
            ↓                         ↓
       Vercel CI/CD              Render CI/CD
    (Frontend deploy)          (Backend deploy)
            │                         │
            ↓                         ↓
    Vercel Edge Network         Render Server
    (React SPA + CDN)          (Node + n8n)
            │                         │
            └────────────┬────────────┘
                         ↓
                  MongoDB Atlas
                  (shared cluster)
```

Zero-downtime deploys: Vercel and Render both support atomic deployments with instant rollback.
