const API_PREFIX = '/api/v1';

const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  AUTH_ERROR: 'AUTH_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  FORBIDDEN: 'FORBIDDEN',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  TOO_MANY_REQUESTS: 'TOO_MANY_REQUESTS',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
};

const RATE_LIMITS = {
  AUTH_WINDOW_MS: 15 * 60 * 1000,
  AUTH_MAX_REQUESTS: 5,
};

const ROLES = {
  USER: 'user',
  ADMIN: 'admin',
};

const RISK_APPETITES = ['conservative', 'moderate', 'aggressive'];

// Sprint 1 (Transaction Foundations) — global period selector shared between
// Dashboard and Expenses, persisted on the User document (see
// settings.service.js's updateProfile). PERIOD_TO_MONTHS maps each value to
// a cash-flow-chart lookback window; 'all-time' uses a deliberately large
// number rather than a special-cased "no limit" branch — JS Date math
// handles an offset that large without issue, and it keeps
// dashboard.service.js's getCashFlowByMonth signature unchanged.
const PERIODS = ['all-time', 'this-month', 'last-month', 'last-3-months', 'last-6-months', 'this-year'];

const PERIOD_TO_MONTHS = {
  'all-time': 1200,
  'this-month': 1,
  'last-month': 2,
  'last-3-months': 3,
  'last-6-months': 6,
  'this-year': 12,
};

const ACCOUNT_LOCKOUT = {
  MAX_FAILED_ATTEMPTS: 10,
  LOCK_DURATION_MS: 24 * 60 * 60 * 1000, // 24 hours
};

const BCRYPT_SALT_ROUNDS = 12;

// MongoDB's driver-level code for a unique-index violation — shared by every
// service that catches its own duplicate-key collision (expense.service.js's
// fingerprint guard, tag.service.js's case-insensitive name collision).
const MONGO_DUPLICATE_KEY_ERROR_CODE = 11000;

const TICKER_REGEX = /^[A-Z0-9.-]{1,20}$/;

const MARKET_INDICES = {
  NIFTY50: '^NSEI',
  SENSEX: '^BSESN',
};

// Used to compute "top movers" for the Market Pulse widget — Yahoo's public API has
// no reliable NSE-specific top-gainers/losers screener, so we sample real live quotes
// across a fixed set of major NSE blue-chips and rank them instead of faking the data.
const MARKET_MOVER_SAMPLE_TICKERS = [
  'RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', 'INFY.NS', 'ICICIBANK.NS',
  'HINDUNILVR.NS', 'ITC.NS', 'SBIN.NS', 'BHARTIARTL.NS', 'KOTAKBANK.NS',
];

const STOCK_CACHE_TTL_SECONDS = 5 * 60; // 5 minutes

// AMFI publishes NAVs once daily (~6pm IST) — a 12-hour cache refreshes
// roughly twice a day, well within the safety margin of ever being more than
// one publish cycle stale. Its own model/collection since it's a single
// whole-file blob, not a per-ticker entry like StockCache.
const AMFI_NAV_CACHE_TTL_SECONDS = 12 * 60 * 60;

// Mirrors client/src/constants/categories.js — keep both lists in sync.
const EXPENSE_CATEGORIES = [
  'Food & Dining', 'Transport', 'Shopping', 'Bills & Utilities', 'Entertainment',
  'Health', 'Rent', 'Groceries', 'Investments', 'Other',
];

const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
};

// gemini-flash-latest, not gemini-2.5-flash — confirmed Day 1: the latter 404s
// as "no longer available to new users" for this API key.
const GEMINI_MODEL = 'gemini-flash-latest';

const AI_DAILY_LIMIT = 30;

// Sprint 5 (multi-provider AI) — Gemini stays the default; Groq is the free
// second provider (verified 2026-08-17: OpenAI-compatible chat completions
// API, no billing required). openai/gpt-oss-20b confirmed live: fast, 131K
// context, clean JSON-mode output. It's a REASONING model though — it spends
// tokens on an internal `reasoning` field before the visible `content`, so
// GROQ_MAX_TOKENS must stay generous (confirmed live: 20 truncates before
// any content, 300 succeeds) or responses come back empty.
const AI_PROVIDERS = { GEMINI: 'gemini', GROQ: 'groq' };
const GROQ_MODEL = 'openai/gpt-oss-20b';
const GROQ_MAX_TOKENS = 1024;

// Sprint 6 — count of narrative highlights the Financial Brief asks Gemini
// for (replaces the old daily-insights count; same "2-3 things worth
// knowing" shape from 17_product_strategy.md §10).
const FINANCIAL_BRIEF_HIGHLIGHTS_COUNT = 3;

// Day 9 — Algo Trading Signals rule engine, per 02_pages_and_features.md Page 8.
// BUY needs RSI oversold + price above the long MA + a bullish MACD state; SELL is
// the symmetric opposite. History period must cover MA_LONG_PERIOD with margin for
// MACD's EMA warm-up (slow period + signal period = 35).
const SIGNAL_THRESHOLDS = {
  RSI_PERIOD: 14,
  RSI_OVERSOLD: 35,
  RSI_OVERBOUGHT: 70,
  MA_SHORT_PERIOD: 20,
  MA_LONG_PERIOD: 50,
  MACD_FAST_PERIOD: 12,
  MACD_SLOW_PERIOD: 26,
  MACD_SIGNAL_PERIOD: 9,
  VOLUME_SPIKE_LOOKBACK: 20,
  VOLUME_SPIKE_MULTIPLIER: 2,
};

const SIGNAL_HISTORY_PERIOD = '3m';
const SIGNAL_MIN_DATA_POINTS = 50; // matches MA_LONG_PERIOD, the largest requirement

// Sprint 9 — the 3 forward-return horizons SignalHistory tracks per §12's
// "earn its AI framing with an actual track record" goal. jobs/
// signalForwardReturn.job.js checks each daily; signal.service.js's
// getTrackRecord() aggregates win rate/avg return/profit factor per horizon.
const SIGNAL_FORWARD_RETURN_HORIZONS = [
  { days: 1, field: 'forwardReturn1d' },
  { days: 5, field: 'forwardReturn5d' },
  { days: 20, field: 'forwardReturn20d' },
];

// Cap on POST /signals/backtest's date range — bounds how much historical
// data a single request can pull from Yahoo Finance.
const BACKTEST_MAX_RANGE_DAYS = 3 * 365;

// Budget alert email thresholds — same 70%/90% breakpoints as BudgetCard.jsx's
// green/amber/red progress bar (05_10day_sprint_plan.md Day 7), so an email
// fires exactly when a budget's color would flip. Each fires once per
// category per month — see Budget.model.js's alertsSent field.
const BUDGET_ALERT_THRESHOLDS = [70, 90];

// Sprint 7 — AI Actions. Deliberately small, explicit allow-list per
// 17_product_strategy.md §10 — never generalize this beyond what's listed
// here without also updating action.service.js's validation for each type.
// Admin panel + dynamic feature flags. Keys are deliberately few — a flag is
// only added here when it has a real consumer, never speculatively.
const FEATURE_FLAG_KEYS = {
  AI_ACTIONS_ENABLED: 'ai_actions_enabled',
  // Sprint 2 (CSV Import + Document Persistence) — new, unproven parsing
  // path, so this one defaults CLOSED (fail closed / gradual rollout),
  // unlike AI_ACTIONS_ENABLED's fail-open kill-switch posture.
  CSV_TRANSACTION_IMPORT_ENABLED: 'csv_transaction_import_enabled',
  // Sprint 6 — new, unverified against real Finnhub IPO-calendar data live
  // (only the quote endpoint was verified when the key was added), same
  // fail-closed posture as CSV import.
  IPO_TRACKER_ENABLED: 'ipo_tracker_enabled',
};

// Sprint 6 — IPO Tracker. One shared Finnhub calendar pull covers every
// window the UI offers (1m/3m/6m/1y) plus the manual-add search — from 30
// days back (recently-listed, still relevant) to 1 year forward, refetched
// at most every 12h (IPO status/date data doesn't change more often than
// AMFI's own once-daily NAV file, same TTL choice as AmfiNavCache).
const IPO_CALENDAR_CACHE_TTL_SECONDS = 12 * 60 * 60;
const IPO_CALENDAR_LOOKBACK_DAYS = 30;
const IPO_CALENDAR_LOOKAHEAD_DAYS = 365;
const IPO_WINDOW_TO_DAYS = { '1m': 30, '3m': 90, '6m': 180, '1y': 365 };

// One reminder per tracked IPO, sent once its expectedDate is within this
// many days — not yet validated against real usage (flagged as an open
// decision in 19_sprint6_actions_reports_ipo_plan.md), chosen as a
// reasonable single-notice default rather than a multi-stage reminder
// schedule.
const IPO_REMINDER_LEAD_DAYS = 3;

// Sprint 2 — max original file size persisted to GridFS, matches the
// Ledgerly-inspired spec's own 20MB cap.
const MAX_DOCUMENT_SIZE_BYTES = 20 * 1024 * 1024;

const ACTION_TYPES = {
  ADJUST_BUDGET_LIMIT: 'adjust_budget_limit',
  CREATE_GOAL: 'create_goal',
  UPDATE_GOAL: 'update_goal',
  DELETE_DUPLICATE_TRANSACTION: 'delete_duplicate_transaction',
  ADD_TRANSACTION: 'add_transaction',
};

// How long a user has to click Undo after an action executes.
const AI_ACTION_UNDO_WINDOW_MS = 60 * 1000;

// How long a proposed-but-unconfirmed action stays confirmable — a stale
// proposal shouldn't be silently executable long after the context (e.g.
// account balances) that justified it may have changed.
const AI_ACTION_PROPOSAL_TTL_MS = 5 * 60 * 1000;

module.exports = {
  API_PREFIX,
  ERROR_CODES,
  RATE_LIMITS,
  ROLES,
  RISK_APPETITES,
  PERIODS,
  PERIOD_TO_MONTHS,
  ACCOUNT_LOCKOUT,
  BCRYPT_SALT_ROUNDS,
  MONGO_DUPLICATE_KEY_ERROR_CODE,
  MAX_DOCUMENT_SIZE_BYTES,
  TICKER_REGEX,
  MARKET_INDICES,
  MARKET_MOVER_SAMPLE_TICKERS,
  STOCK_CACHE_TTL_SECONDS,
  AMFI_NAV_CACHE_TTL_SECONDS,
  EXPENSE_CATEGORIES,
  PAGINATION,
  GEMINI_MODEL,
  AI_DAILY_LIMIT,
  AI_PROVIDERS,
  GROQ_MODEL,
  GROQ_MAX_TOKENS,
  FINANCIAL_BRIEF_HIGHLIGHTS_COUNT,
  SIGNAL_THRESHOLDS,
  SIGNAL_HISTORY_PERIOD,
  SIGNAL_MIN_DATA_POINTS,
  SIGNAL_FORWARD_RETURN_HORIZONS,
  BACKTEST_MAX_RANGE_DAYS,
  BUDGET_ALERT_THRESHOLDS,
  FEATURE_FLAG_KEYS,
  ACTION_TYPES,
  AI_ACTION_UNDO_WINDOW_MS,
  AI_ACTION_PROPOSAL_TTL_MS,
  IPO_CALENDAR_CACHE_TTL_SECONDS,
  IPO_CALENDAR_LOOKBACK_DAYS,
  IPO_CALENDAR_LOOKAHEAD_DAYS,
  IPO_WINDOW_TO_DAYS,
  IPO_REMINDER_LEAD_DAYS,
};
