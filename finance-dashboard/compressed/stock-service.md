# compressed/stock-service.md
Routes: GET /api/v1/stocks/{price,history,fundamentals}/:ticker, /search?q=, /market — no auth (public data)
Adapters: yahooFinance.adapter.js (primary) → alphaVantage.adapter.js (price fallback only)
Cache: StockCache.model.js, 5-min TTL, key=`${ticker}:price`
Pattern: stock.service.js DI'd like auth.service.js; portfolio.service.js now injects live prices via stockService
Note: yahoo-finance2 v4 needs `new YahooFinance()`; MARKET_MOVER_SAMPLE_TICKERS in constants.js drives topGainers/Losers (no NSE screener API exists)
