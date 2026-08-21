# compressed/dashboard-portfolio-frontend.md
Pages: client/src/pages/{Dashboard,Portfolio}.jsx — both live-verified with real data, light+dark, mobile+desktop
API/hooks: api/{portfolio,stocks,dashboard,expenses}.api.js + hooks/use{Portfolio,Stocks,Dashboard,Expenses}.js
Dashboard: KPI row (savingsRate computed client-side via utils/finance.js), CashFlowChart, MarketPulseWidget, AIInsightsPanel (honest placeholder, no fake loading), AddTransactionModal
Portfolio: summary bar (no XIRR — not in backend), HoldingsTable (sortable), AddHoldingModal (live stock search autocomplete), AllocationPieChart x2 (sector/assetClass, computed client-side)
Pattern: components/common/ primitives from design-system-foundation.md — reuse for Day 7 Expenses/Budgets pages
