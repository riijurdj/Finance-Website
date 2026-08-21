# compressed/expense-backend.md
Routes: GET(paginated+filter) POST PUT DELETE /api/v1/expenses | GET /summary | GET/POST /budgets — all auth
Model: Transaction.model.js, Budget.model.js | Pattern: portfolio.service.js (DI)
Validate: type(expense|income) amount(+float) category(EXPENSE_CATEGORIES enum) date(ISO8601)
AI: keyword-only categorization (server/strategies/categorization/), swappable via CATEGORIZATION_STRATEGY env var — Gemini added Day 8
Events: emits transaction.created
Tests: 8 unit + integration (incl. IDOR) — all passing
