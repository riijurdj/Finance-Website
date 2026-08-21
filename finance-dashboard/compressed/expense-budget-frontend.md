# compressed/expense-budget-frontend.md
Pages: client/src/pages/{Expenses,Budgets}.jsx — both live-verified, light+dark
Backend additions this session: GET /expenses?search= (regex-escaped), POST /expenses/budgets/copy-previous
Expenses: tabs(expense/income), ExpenseFilterBar, TransactionList (quick delete), CategoryBreakdownChart (budget vs actual), reuses Day6 AddTransactionModal/FAB
Budgets: BudgetCard (inline-edit, green<70/yellow70-90/red>90 thresholds), "Add a budget" form, copy-from-last-month
Fixed: useChartColors bug — borderSubtle now uses readWithAlpha(); added `neutral` token for chart reference bars (don't use borderSubtle as a Bar fill, it's hairline-only opacity)
