# compressed/goals.md
Routes: GET/POST/PUT/DELETE /api/v1/goals — auth-scoped, userId-scoped repo
Model: Goal — name, targetAmount, currentAmount, targetDate (optional), monthlyContribution (manual), category (optional freeform)
Pattern reference: account.* (repo extends BaseRepository, service/controller/validator/routes); signal.service.js (exported pure calc functions)
Math (goal.service.js): computeRequiredMonthlyContribution (backward from targetDate, null if unset), computeProjectedCompletionDate (forward from monthlyContribution), computeStatus (on_track ≥100% of required pace, at_risk 80-99%, behind <80%, null if no targetDate). DAYS_PER_MONTH=30 flat constant — verified exactly against 17_product_strategy.md §11's Emergency Fund worked example.
Pages: client/src/pages/Goals.jsx at /goals; GoalCard has inline pencil-edit for currentAmount; GoalStatusBadge reuses SignalBadge's color pattern
Gotcha: no DASHBOARD_SUMMARY invalidation on goal mutations — goals don't feed net worth
Cascade: settings.service.js's deleteAccount/exportData both extended for Goal
