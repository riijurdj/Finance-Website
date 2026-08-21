# Phase 2 — 3D Glass Theme on Dashboard/Portfolio/Expenses/Settings

Scope: `client/src/pages/{Dashboard,Portfolio,Expenses,Settings,
SettingsSecurity,SettingsAI,SettingsData,SettingsTags,SettingsCategories}.jsx`
wrapped in new `.theme-blue-glass` class (`tokens.css`) + `<LandingScene
mode="fixed" density="reduced" />`. `AppLayout.jsx` shell untouched.

Files: `tokens.css` (+`.theme-blue-glass` light/dark scope, `.glass-hero`
utility), `Card.jsx` (+`hero` tier), `LandingScene.jsx` (+`mode`/`density`
props), `useChartColors.js` (+optional `scopeRef`, `useLayoutEffect` not
`useMemo`), `CashFlowChart.jsx`/`AllocationPieChart.jsx`/
`CategoryBreakdownChart.jsx` (+`colorScopeRef` prop threaded from each page's
`themeRef`).

Pattern: reuse existing CSS var names inside scoped class — zero
per-component edits beyond opting summary/chart cards into `tier="hero"`.
Dense surfaces (tables, forms, Import CSV, AI panels) stay default tier.

Not in scope: Accounts, Goals, Financial Inbox, Trading/Watchlist, AI
Advisor, Admin, Rules, Recurring, Subscriptions, IPO Tracker, Demo,
StockDetail, Budgets — original Apple-glass palette, confirmed unaffected.
