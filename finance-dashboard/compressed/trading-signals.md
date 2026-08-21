# compressed/trading-signals.md
Routes: GET /api/v1/signals, GET /api/v1/signals/:ticker, GET/POST /api/v1/watchlist, DELETE /api/v1/watchlist/:ticker, PUT /api/v1/watchlist/:ticker/alert — all auth-scoped
Models: Signal{ticker(unique),signal,indicators{rsi,macd,macdSignal,ma20,ma50,volumeSpike},aiCommentary,generatedAt} — shared cache, 15min TTL, NOT user-scoped; Watchlist{userId,stocks:[{ticker,name,exchange,alertAbove,alertBelow}]}
Pattern reference: signal.service.js DI (auth.service.js); pure calc fns (calculateRSI/MACD/MA/detectVolumeSpike/applySignalRules) exported for direct unit testing
Rule engine: BUY = RSI<35 & price>50MA & MACD bullish; SELL = RSI>70 & price<20MA & MACD bearish (both need MACD confirmation — page-spec version, sprint-plan text was incomplete)
AI usage: signal.service.js calls gemini.adapter.js DIRECTLY (bypasses ai.service.js/aiUsageService — shared cache, not one user's quota), only for BUY/SELL, degrades to null on failure
Frontend: hooks/useSignals.js, useWatchlist.js (+useTriggeredAlertsCount for nav badge dot); components/trading/*; StockAutocomplete now shared (common/) — reused by AddHoldingModal + AddToWatchlistModal
Gotcha: MACD is a current-state read (histogram sign), not true crossover-event detection — documented in signal.service.js
