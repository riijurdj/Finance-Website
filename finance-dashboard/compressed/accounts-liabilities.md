# compressed/accounts-liabilities.md
Routes: GET/POST/PUT/DELETE /api/v1/accounts, /api/v1/liabilities — all auth-scoped, userId-scoped repos
Models: Account (type: bank/cash/fd/other_asset), Liability (type: credit_card/personal_loan/emi/other, +minimumPayment) — manual-entry only, no bank sync
Pattern reference: holding.*/portfolio.* (repo extends BaseRepository, service/controller/validator/routes)
Dashboard: dashboard.service.js's netWorth = Σaccounts + portfolio.currentValue − Σliabilities; assetsBreakdown{cash,investments,other} and liabilitiesTotal now in GET /dashboard/summary
Pages: client/src/pages/Accounts.jsx (Assets + Liabilities sections) at /accounts; Dashboard's NetWorthCard.jsx is click-to-expand
Hooks: useAccounts.js/useLiabilities.js invalidate DASHBOARD_SUMMARY on mutation (net worth depends on both)
Gotcha: useSettings.js's account-deletion hook is useDeleteUserAccount (renamed from useDeleteAccount to avoid colliding with useAccounts.js's entity-CRUD useDeleteAccount)
Cascade: settings.service.js's deleteAccount/exportData both extended for Account/Liability
