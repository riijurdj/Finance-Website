# compressed/transaction-foundations.md
Routes: GET/POST/DELETE /api/v1/tags, GET/POST/PUT/DELETE /api/v1/rules — auth-scoped, userId-scoped repos
Models: Tag (name, case-insensitive unique via collation), Rule (whenText substring match → thenCategory/thenTag, enabled toggle)
Transaction additions: tags:[String], fingerprint:String (sparse unique index on userId+fingerprint) — dedup guard on addTransaction, 11000 → ValidationError
Pattern reference: tag/rule.service.js mirror account.service.js's layered CRUD; expense.service.js exports buildFingerprint/findMatchingRule as pure functions
Rule application: findMatchingRule checks enabled rules before falling back to the keyword/hybrid categorizer
Global period: User.selectedPeriod (enum PERIODS in constants.js), drives dashboard.service.js's cash-flow lookback window only (not net worth/portfolio/health score) — client/src/components/common/PeriodSelector.jsx writes via updateProfile
Pages: client/src/pages/Rules.jsx (/rules), client/src/pages/SettingsTags.jsx (/settings/tags), tag pills on TransactionList.jsx via TagPickerModal
Cascade: settings.service.js's deleteAccount/exportData extended for Tag/Rule
