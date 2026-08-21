# compressed/dashboard-api.md
Route: GET /api/v1/dashboard/summary — auth required
Service: dashboard.service.js — combines portfolio.service.js + transaction.repository.js
Returns: netWorth, portfolioValue, thisMonthExpenses/Income, cashFlowChart (6mo), portfolioPnL
Note: netWorth = portfolio currentValue only (no cash/bank tracking in this app — see checkpoint.md decisions)
