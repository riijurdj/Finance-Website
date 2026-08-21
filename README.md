# FinanceAI

An AI-powered personal finance platform for Indian users — net worth, expenses,
budgets, investments, and savings goals in one place, with an AI advisor that
explains your numbers (and can act on them, with your confirmation) and a
financial health score that tells you what to fix.

Built as a MERN stack app with a custom-designed blue "3D-glass" UI (WebGL
background, glowing pointer-tilt cards) across every page.

> **Looking for how to use the app?** See [`USER_GUIDE.md`](./USER_GUIDE.md) for a
> full, plain-English walkthrough of every screen and feature.

---

## Features

- **Net worth tracking** — manual-entry bank accounts, cash, FDs, and liabilities
  (loans/credit cards), combined with live investment values
- **Expense tracking** — manual entry, keyword+AI auto-categorization, custom
  categorization Rules, Tags, and bulk import via Gmail, PDF bank statements, or CSV
- **Budgets** — per-category monthly limits with progress tracking and email alerts
  at 70%/90%
- **Portfolio** — stocks and mutual funds with live pricing, P&L, a Portfolio Health
  Score, benchmark comparison vs. NIFTY50, and broker CSV import (Zerodha)
- **Goals** — savings targets with on-track/at-risk/behind pacing and required
  monthly contribution
- **Recurring bills & subscriptions** — auto-detected from transaction history,
  confirm or ignore each suggestion
- **Financial Inbox** — the review queue that Gmail auto-import, PDF statement
  upload, and CSV import all feed into, with cross-source duplicate detection
- **AI Financial Brief & Advisor** — a daily plain-English summary plus a chat
  interface that answers questions using only numbers this app itself computed,
  and can propose actions (adjust a budget, create a goal, add a transaction) that
  you confirm before anything changes, with a 60-second undo window
- **Financial Health Score** — a deterministic 0–100 score (never AI-computed)
  across six sub-scores, with net worth history snapshots
- **Market Signals** — rule-based BUY/SELL/HOLD signals (RSI/MACD/MA/volume) with a
  historical track record and a backtest tool
- **IPO Tracker** — upcoming IPOs (Finnhub) with manual tracking and reminder emails
- **Admin panel** — user role management and dynamic feature flags, no redeploy
  needed
- **PWA** — installable, offline app shell (financial data is always fetched fresh,
  never served stale from cache)

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + Tailwind CSS + Redux Toolkit + React Query + Recharts + React Three Fiber (WebGL) |
| Backend | Node.js + Express + MongoDB (Mongoose), REST API versioned at `/api/v1/` |
| AI | Google Gemini 2.5 Flash (primary) + Groq (free-tier fallback), function calling |
| Auth | JWT (HS256, httpOnly cookies) + refresh tokens + Google OAuth 2.0 |
| Automation | node-cron (Gmail sync, stock alerts, IPO reminders, signal tracking) |
| Email | Resend |
| Deploy target | Vercel (frontend) + Render (backend) + MongoDB Atlas |

**Non-negotiables baked into the codebase:**
- Every database query is scoped to `userId` — no cross-user data access
- Gemini only ever receives anonymized summaries — never raw financial data or PII
- Broker/Gmail tokens are encrypted at rest with AES-256-GCM
- JWTs live in httpOnly + Secure + SameSite cookies, never localStorage
- Strict request → controller → service → repository → model layering (see
  [`CLAUDE.md`](./CLAUDE.md) for the full architecture rules)

---

## Project structure

```
financeai/
├── client/               React frontend (Vite)
│   └── src/
│       ├── pages/        Route-level pages, lazy-loaded
│       ├── components/   common/ charts/ ai/ [feature]/
│       ├── hooks/        React Query hooks
│       ├── store/        Redux slices (auth, ui)
│       ├── api/          Axios client + per-feature API modules
│       └── styles/       Design tokens, blue 3D-glass theme
├── server/                Express backend
│   ├── routes/            Route registration + middleware only
│   ├── controllers/       Parse req → call service → send res
│   ├── services/          All business logic
│   ├── repositories/      All DB queries (userId-scoped)
│   ├── adapters/          One file per external API (Gemini, Groq, Yahoo Finance,
│   │                      Finnhub, Gmail, Resend, ...)
│   ├── models/             Mongoose schemas + indexes
│   ├── middleware/         auth, admin, validate, rate limiting, error handling
│   ├── jobs/                Scheduled cron jobs
│   └── analytics/           Pure-function financial calculation engine
└── finance-dashboard/       Product spec, architecture, and design-system docs
```

---

## Getting started

### Prerequisites
- Node.js 20+
- A MongoDB connection string (Atlas free tier works)

### Setup

```bash
git clone https://github.com/riijurdj/Finance-Website.git
cd Finance-Website

# Install dependencies for each workspace
npm install --prefix server
npm install --prefix client

# Configure environment variables
cp .env.example .env
# then fill in .env — see the table below for what each key is for
```

### Environment variables

All variables live in a single `.env` at the repo root (read by the server; Vite
only exposes the `VITE_*` ones to the browser). See `.env.example` for the full,
annotated template. At minimum you'll need:

| Variable | Required for |
|---|---|
| `MONGODB_URI` | Database connection |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | Authentication |
| `ENCRYPTION_KEY` (32-byte hex) | Encrypting stored broker/Gmail tokens |
| `ADMIN_SETUP_TOKEN` | One-time first-admin bootstrap |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `VITE_GOOGLE_CLIENT_ID` | Google sign-in + Gmail import |
| `GEMINI_API_KEY` (and/or `GROQ_API_KEY`) | AI features |
| `ALPHA_VANTAGE_KEY` | Stock price fallback |
| `FINNHUB_API_KEY` | IPO Tracker |
| `RESEND_API_KEY` | Budget/stock/IPO alert emails |

### Run locally

```bash
npm run dev
```

This starts the backend (`http://localhost:5001`) and frontend
(`http://localhost:5173`) together via `concurrently`.

### Other scripts

```bash
npm run build          # production build of the client
npm start               # start the backend in production mode
npm run test:server     # backend Jest test suite
npm run test:client     # frontend Vitest test suite
```

---

## Documentation

- [`USER_GUIDE.md`](./USER_GUIDE.md) — how to actually use the app, screen by screen
- [`CLAUDE.md`](./CLAUDE.md) — architecture rules, security requirements, coding
  conventions, and a running log of every feature added
- [`finance-dashboard/`](./finance-dashboard/) — the original product strategy,
  requirements, design system, and sprint planning documents
