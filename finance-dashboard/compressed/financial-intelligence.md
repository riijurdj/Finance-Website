# compressed/financial-intelligence.md
Routes: GET /api/v1/analytics/{health-score,spending-breakdown,net-worth-change} — auth-scoped, userId-scoped, read-only
Modules: server/analytics/{savingsAnalyzer,spendingAnalyzer,portfolioAnalyzer,concentrationAnalyzer,goalAnalyzer,anomalyDetector,recurringExpenseDetector,mathUtils}.js — all pure functions, no DB, no Gemini (hard rule, verified via grep in security-check)
Hard rule: every number computed by our own code — Gemini never called anywhere in this pipeline. financialHealthScore.service.js is pure (6 named-weight sub-scores summing to 100, diversification excluded+renormalized when no holdings)
Snapshot: NetWorthSnapshot model (userId+IST-date unique, carries both net worth AND health score fields together) — captured lazily on read (no cron) whenever health-score/net-worth-change endpoints run, via analytics.service.js's #captureNetWorthSnapshot
Pattern reference: signal.service.js (exported pure calc functions); AIInsightCache repo (upsert-by-userId+date pattern, mirrored for NetWorthSnapshot)
Frontend: HealthScoreWidget.jsx (Dashboard, always loaded); NetWorthCard.jsx + MonthExpensesCard.jsx both lazy-fetch their "why did this change?" breakdown only on expand
Gotcha: goalAnalyzer.js built+tested but not wired into any Sprint 5 endpoint (Health Score sub-score table has no Goals component) — first real consumer will be Sprint 6's AI Financial Brief
Cascade: settings.service.js deleteAccount wipes NetWorthSnapshot
