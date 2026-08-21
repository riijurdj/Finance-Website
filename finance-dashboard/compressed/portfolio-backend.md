# compressed/portfolio-backend.md
Routes: GET/POST /api/v1/portfolio | PUT/DELETE /:id | GET /summary — all auth-protected
Model: Holding.model.js | Repo: holding.repository.js (+findAllForUser) | Pattern: auth.service.js (DI)
Validate: ticker([A-Z0-9.-]{1,20}) exchange(NSE|BSE) quantity(+float) avgBuyPrice(+float)
Summary: invested/currentValue/pnl/pnlPct/holdingsCount — currentValue=avgBuyPrice placeholder until Day 4
Events: emits holding.created
Tests: 6 unit + 7 integration (incl. IDOR check) — 31/31 passing
