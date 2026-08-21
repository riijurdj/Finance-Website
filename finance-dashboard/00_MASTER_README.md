# FinanceAI — Master README
> AI-Powered Personal Finance Platform | MERN Stack | Gemini API

---

> **2026-08-13 — Product Reset.** The original 10-day plan (`05_10day_sprint_plan.md`)
> built a real, tested engineering foundation — auth, portfolio, expenses, AI chat,
> trading signals, settings, PWA — and it's staying. But a product/UX review of the
> *working app* concluded the feature set didn't yet solve a weekly-return-worthy
> problem, and that net worth was quietly wrong (portfolio value only, no cash/
> liability tracking, despite `01_requirements_analysis.md` FR-DASH-01 defining it
> correctly). **`17_product_strategy.md` is now the product's north star, and
> `18_9sprint_product_plan.md` is the active execution plan** — read both before
> starting new work. `05_10day_sprint_plan.md` is kept for history/architecture
> reference, not as the thing to execute next.

## Vision

FinanceAI tells you where your money is, what changed, and what you should do
next — automatically, with as little manual data entry as possible. See
`17_product_strategy.md` §1 for the full north-star statement and the reasoning
behind it.

**Not a demo. Not a tutorial clone. A real tool you'll use daily.**

---

## Tech Stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | React 18 + Vite + TailwindCSS | Speed, DX, modern |
| Backend | Node.js + Express | MERN, familiar |
| Database | MongoDB Atlas (free tier) | Flexible schema for financial data |
| AI Engine | Google Gemini 1.5 Flash | 1500 free requests/day — generous |
| Auth | JWT + bcrypt + Google OAuth 2.0 | Dual login, secure |
| Stock Data | Yahoo Finance API (yfinance via Python microservice) OR Alpha Vantage free | NSE/BSE support |
| Hosting | Vercel (frontend) + Render/Railway (backend) | Free tier, no cold start issues |
| State | Redux Toolkit + React Query | Server state + UI state separated |

---

## Project Structure (planned)

```
financeai/
├── client/                  # React frontend
│   ├── src/
│   │   ├── pages/           # Dashboard, Portfolio, Expenses, Trading, Auth
│   │   ├── components/      # Charts, Cards, Modals, AI Chat
│   │   ├── store/           # Redux slices
│   │   └── hooks/           # Custom hooks
├── server/                  # Node/Express backend
│   ├── routes/              # auth, stocks, portfolio, expenses, ai
│   ├── controllers/         # Business logic
│   ├── models/              # MongoDB schemas
│   ├── middleware/          # Auth guard, rate limiter, sanitizer
│   └── services/            # Gemini service, stock service
├── CLAUDE.md                # Claude Code instruction file (critical)
└── finance-dashboard/       # This folder — project blueprint
```

---

## File Index (this folder)

| File | Contents |
|---|---|
| `17_product_strategy.md` | **Start here.** Product north star, target user, data/state models, feature priorities, what's designed-vs-actually-built, cost model |
| `18_9sprint_product_plan.md` | **Active execution plan.** 9 sprints building the strategy doc's roadmap on top of the existing codebase |
| `01_requirements_analysis.md` | Original functional + non-functional requirements (net worth's correct definition, FR-DASH-01, lives here) |
| `02_pages_and_features.md` | Every page, every feature, user flows (original 10-day scope) |
| `03_tech_architecture.md` | System design, data models, API contracts, security |
| `04_claude_build_strategy.md` | How to use Claude Code, Skills, Agents to build this fast |
| `05_10day_sprint_plan.md` | The original day-by-day plan — historical/architecture reference, superseded by `18_9sprint_product_plan.md` for what to build next |
| `06_claude_mastery_levels.md` | Mastering Levels 3-5 through this project |
| `07_token_optimization_strategy.md` | Compressed-spec strategy for keeping future sessions cheap |
| `08_dynamic_features_and_admin.md` | Feature flags, admin panel design (admin panel is explicitly deferred — see `17_product_strategy.md` §14) |
| `09_compensation_strategies_and_ai_agent.md` | Original Gmail/PDF/n8n/AI-agent design — largely never built; `17_product_strategy.md`'s Reality Check documents the gap, `18_9sprint_product_plan.md` Sprints 3-4-7 actually build the real versions |
| `10_high_level_design.md` | HLD — architecture layers, still accurate |
| `11_low_level_design.md` | LLD — repository/service/controller patterns, still accurate |
| `12_coding_rules.md` | Coding conventions |
| `13_best_practices.md` | Best-practice patterns (DI, strategy pattern, etc.) |
| `14_security_practices.md` | VAPT checklist, security rules |
| `15_architect_decisions.md` | Architecture decision log |
| `16_ui_ux_design_system.md` | Design system — tokens, glass tiers, page-by-page UX specs |
| `checkpoint.md` | Current session state — always read this first for "what's actually done as of now" |
| `compressed/` | Per-module compressed specs (~80 tokens each) for cheap cross-session reference |

---

## Core Principles

1. **AI sees only what it needs** — PII and raw financial data are never sent to Gemini. We send anonymized summaries.
2. **Security first** — JWT httpOnly cookies, input sanitization, rate limiting, no secrets in frontend.
3. **Performance by design** — React Query for caching, lazy loading, indexed MongoDB queries.
4. **Resume-worthy** — Live URL, proper README, clean code, real AI features — not just a "ChatGPT wrapper."
