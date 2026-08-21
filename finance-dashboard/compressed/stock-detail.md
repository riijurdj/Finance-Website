# compressed/stock-detail.md
Route: /portfolio/:stockId (client-only page, no new backend routes)
:stockId = Holding's Mongo _id, resolved client-side from cached useHoldings() — not the ticker, no new GET /portfolio/:id endpoint
Data sources (all pre-existing since Day 4): GET /stocks/history/:ticker, GET /stocks/fundamentals/:ticker; transaction history comes from the Holding doc's embedded `transactions` array (already in GET /portfolio response)
Components: client/src/components/charts/PriceChart.jsx (area chart, period toggle 1M/3M/1Y), HoldingsTable.jsx ticker/name cell now Links here
