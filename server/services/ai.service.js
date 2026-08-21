const defaultGeminiAdapter = require('../adapters/gemini.adapter');
const defaultAiUsageService = require('../services/aiUsage.service');
const defaultAiInsightCacheRepo = require('../repositories/aiInsightCache.repository');
const defaultUserRepo = require('../repositories/user.repository');
const defaultPortfolioService = require('./portfolio.service');
const defaultExpenseService = require('./expense.service');
const defaultDashboardService = require('./dashboard.service');
const defaultAnalyticsService = require('./analytics.service');
const defaultGoalService = require('./goal.service');
const defaultActionService = require('./action.service');
const defaultCategoryService = require('./category.service');
const defaultAiProviderService = require('./aiProvider.service');
const defaultSignalService = require('./signal.service');
const defaultStockService = require('./stock.service');
const GeminiCategorizationStrategy = require('../strategies/categorization/gemini.strategy');
const { analyzeGoals } = require('../analytics/goalAnalyzer');
const logger = require('../utils/logger');
const { getISTDateKey } = require('../utils/dateKey');
const { ValidationError, ServiceUnavailableError } = require('../utils/errors');
const { FINANCIAL_BRIEF_HIGHLIGHTS_COUNT, ACTION_TYPES } = require('../config/constants');

// Sprint 7 (+ Sprint 6's add_transaction): of the full AI Actions allow-list,
// only the types below are safe to trigger straight from freeform chat —
// they need no pre-existing Mongo ID. update_goal/delete_duplicate_transaction
// both require an id Gemini has no way to know (goal/transaction ids are
// never in the anonymized chat context), so chat never attempts them — they
// stay reachable only via the direct POST /ai/actions/propose API for a
// future dedicated UI affordance.
const CHAT_ACTIONABLE_TYPES = new Set([
  ACTION_TYPES.ADJUST_BUDGET_LIMIT,
  ACTION_TYPES.CREATE_GOAL,
  ACTION_TYPES.ADD_TRANSACTION,
]);

const MS_PER_MONTH = 1000 * 60 * 60 * 24 * 30;

function savingsRatePct(income, expenses) {
  if (!income || income <= 0) return 0;
  return Math.round(((income - expenses) / income) * 100);
}

function anonymizePortfolio(holdings, summary, riskAppetite) {
  const sectorTotals = {};
  let totalValue = 0;
  for (const h of holdings) {
    const sector = h.sector || 'Other';
    sectorTotals[sector] = (sectorTotals[sector] || 0) + h.currentValue;
    totalValue += h.currentValue;
  }
  const sectors = {};
  for (const [sector, value] of Object.entries(sectorTotals)) {
    sectors[sector] = totalValue > 0 ? Math.round((value / totalValue) * 100) : 0;
  }

  const now = Date.now();
  const periodsInMonths = holdings.map((h) => {
    const firstBuyDate = h.transactions?.[0]?.date || h.createdAt;
    return (now - new Date(firstBuyDate).getTime()) / MS_PER_MONTH;
  });
  const avgMonths = periodsInMonths.length
    ? periodsInMonths.reduce((sum, m) => sum + m, 0) / periodsInMonths.length
    : 0;

  return {
    totalHoldings: holdings.length,
    sectors, // percentages only — never absolute holding values
    overallReturn: `${summary.pnlPct.toFixed(1)}%`,
    riskAppetite,
    holdingPeriodAvg: `${avgMonths.toFixed(0)} months`,
  };
}

function roundToThousand(n) {
  return Math.round(n / 1000) * 1000;
}

// Sprint 6: the Financial Brief's context, built entirely from Sprint 5's
// already-deterministic analytics — category NAMES + aggregate amounts/
// percentages are safe (same "amounts OK, no merchant/description names"
// boundary getExpenseSuggestions already uses); no merchant text, no PII,
// no userId ever included.
function buildBriefContext(healthScore, netWorthChange, spendingBreakdown, goalStats) {
  return {
    healthScore: healthScore.overall,
    healthScoreExplanation: healthScore.explanation,
    netWorthChangePct: netWorthChange.changePct !== null ? Number(netWorthChange.changePct.toFixed(1)) : null,
    savingsRatePct: Math.round(spendingBreakdown.savings.currentRate),
    savingsRateDelta: Math.round(spendingBreakdown.savings.delta),
    topSpendingChanges: spendingBreakdown.categories.slice(0, 3).map((c) => ({
      category: c.category,
      delta: Math.round(c.delta),
      deltaPct: c.deltaPct !== null ? Math.round(c.deltaPct) : null,
    })),
    goalsOnTrack: goalStats.onTrack,
    goalsTotal: goalStats.total,
    recurringExpenseCount: spendingBreakdown.recurringExpenses.length,
  };
}

class AIService {
  constructor(
    geminiAdapter = defaultGeminiAdapter,
    aiUsageService = defaultAiUsageService,
    aiInsightCacheRepo = defaultAiInsightCacheRepo,
    userRepo = defaultUserRepo,
    portfolioService = defaultPortfolioService,
    expenseService = defaultExpenseService,
    dashboardService = defaultDashboardService,
    geminiCategorizer = new GeminiCategorizationStrategy(geminiAdapter, aiUsageService),
    analyticsService = defaultAnalyticsService,
    goalService = defaultGoalService,
    actionService = defaultActionService,
    categoryService = defaultCategoryService,
    aiProviderService = defaultAiProviderService,
    signalService = defaultSignalService,
    stockService = defaultStockService
  ) {
    this.geminiAdapter = geminiAdapter;
    this.aiUsageService = aiUsageService;
    this.aiInsightCacheRepo = aiInsightCacheRepo;
    this.userRepo = userRepo;
    this.portfolioService = portfolioService;
    this.expenseService = expenseService;
    this.dashboardService = dashboardService;
    this.geminiCategorizer = geminiCategorizer;
    this.analyticsService = analyticsService;
    this.goalService = goalService;
    this.actionService = actionService;
    this.categoryService = categoryService;
    this.aiProviderService = aiProviderService;
    this.signalService = signalService;
    this.stockService = stockService;
  }

  // NFR-REL-02, extended for Sprint 5 (multi-provider AI): a provider
  // outage/overload must surface as a clean, friendly error, never a raw
  // upstream error message reaching the client. `fn` receives the adapter
  // to call so this can retry on the user's OTHER provider automatically —
  // e.g. if Gemini is down, it silently falls back to Groq (or vice versa)
  // before giving up. Only fails the caller if BOTH providers fail.
  async #callAI(preferredProvider, fn, friendlyMessage) {
    const providers = this.aiProviderService.getOrderedProviders(preferredProvider);
    for (const { name, adapter } of providers) {
      try {
        // eslint-disable-next-line no-await-in-loop -- sequential fallback across exactly 2 providers
        return await fn(adapter);
      } catch (err) {
        logger.warn(`${name} call failed`, { error: err.message });
      }
    }
    throw new ServiceUnavailableError(friendlyMessage);
  }

  async analyzePortfolio(userId) {
    const [user, holdings, summary] = await Promise.all([
      this.userRepo.findByPk(userId),
      this.portfolioService.getHoldings(userId),
      this.portfolioService.getSummary(userId),
    ]);
    if (holdings.length === 0) {
      throw new ValidationError('Add at least one holding before requesting an analysis.');
    }

    await this.aiUsageService.checkAndIncrement(userId);
    const context = anonymizePortfolio(holdings, summary, user.riskAppetite);

    const prompt =
      `You are a financial advisor reviewing an Indian investor's portfolio. You only see this ` +
      `anonymized summary (percentages and ratios, no raw values, no identifying info):\n` +
      `${JSON.stringify(context)}\n\n` +
      `Give a short analysis (2-3 sentences) covering diversification and whether the portfolio ` +
      `matches the stated risk appetite, plus one specific actionable suggestion. ` +
      `Respond as JSON: {"analysis": "...", "suggestion": "..."}`;

    return this.#callAI(
      user.aiProvider,
      (adapter) => adapter.generateJSON(prompt),
      'Portfolio analysis is temporarily unavailable. Please try again shortly.'
    );
  }

  // Sprint 6 — narrates REAL technical (signal.service.js's RSI/MACD/MA,
  // already deterministically computed) and fundamental (stock.service.js's
  // getFundamentals) data for a ticker. Same non-negotiable rule as every
  // other AI surface in this codebase: the AI provider never computes a
  // number, it only explains numbers this codebase already computed. Public
  // market data, not the user's personal financial data — no anonymization
  // concern the way portfolio/expense analysis has — but still costs 1 of
  // the user's 30/day AI quota, same as analyzePortfolio.
  async analyzeStock(userId, ticker) {
    const [user, signal, fundamentals, priceInfo] = await Promise.all([
      this.userRepo.findByPk(userId),
      this.signalService.getSignal(ticker),
      this.stockService.getFundamentals(ticker),
      this.stockService.getCurrentPrice(ticker),
    ]);

    await this.aiUsageService.checkAndIncrement(userId);

    const technical = {
      signal: signal.signal,
      rsi: signal.indicators.rsi !== null ? Math.round(signal.indicators.rsi) : null,
      macdHistogramPositive:
        signal.indicators.macd !== null && signal.indicators.macdSignal !== null
          ? signal.indicators.macd - signal.indicators.macdSignal > 0
          : null,
      ma20: signal.indicators.ma20,
      ma50: signal.indicators.ma50,
      volumeSpike: signal.indicators.volumeSpike,
    };
    const fundamentalsSummary = {
      peRatio: fundamentals.pe,
      eps: fundamentals.eps,
      marketCapCr: fundamentals.marketCap ? Math.round(fundamentals.marketCap / 1e7) : null,
      high52w: fundamentals.high52w,
      low52w: fundamentals.low52w,
      dividendYieldPct: fundamentals.dividendYield ? Number((fundamentals.dividendYield * 100).toFixed(2)) : null,
    };

    const prompt =
      `You are a financial analyst narrating REAL, already-computed technical and fundamental data for an ` +
      `Indian stock (${ticker}, currently ₹${priceInfo.price}) — you do not calculate anything yourself, only ` +
      `explain what these numbers mean in plain English:\nTechnical: ${JSON.stringify(technical)}\n` +
      `Fundamentals: ${JSON.stringify(fundamentalsSummary)}\n\n` +
      `Give a short fundamental summary (1-2 sentences), a short technical summary (1-2 sentences), and one ` +
      `overall takeaway sentence. Never give specific buy/sell trade instructions a licensed advisor would ` +
      `give — speak in general educational terms only and note this isn't investment advice. Respond as ` +
      `JSON: {"fundamentalSummary": "...", "technicalSummary": "...", "overallTake": "..."}`;

    const narrative = await this.#callAI(
      user.aiProvider,
      (adapter) => adapter.generateJSON(prompt),
      'Stock analysis is temporarily unavailable. Please try again shortly.'
    );

    return { ticker, currentPrice: priceInfo.price, technical, fundamentals: fundamentalsSummary, ...narrative };
  }

  async getExpenseSuggestions(userId) {
    const [user, expenseSummary, dashboardSummary] = await Promise.all([
      this.userRepo.findByPk(userId),
      this.expenseService.getSummary(userId),
      this.dashboardService.getSummary(userId),
    ]);

    await this.aiUsageService.checkAndIncrement(userId);
    const context = {
      monthlyAvgByCategory: expenseSummary.byCategory, // amounts OK — no merchant/description names
      totalMonthlyIncome: roundToThousand(dashboardSummary.thisMonthIncome), // ballpark only
      savingsRate: `${savingsRatePct(dashboardSummary.thisMonthIncome, expenseSummary.thisMonth)}%`,
    };

    const prompt =
      `You are a personal finance coach for an Indian user. You only see this anonymized monthly ` +
      `summary (category totals and ratios, no transaction details, no identifying info):\n` +
      `${JSON.stringify(context)}\n\n` +
      `Give exactly 3 short, specific, actionable suggestions to reduce spending or improve savings. ` +
      `Respond as JSON: {"suggestions": ["...", "...", "..."]}`;

    const result = await this.#callAI(
      user.aiProvider,
      (adapter) => adapter.generateJSON(prompt),
      'AI suggestions are temporarily unavailable. Please try again shortly.'
    );
    return result.suggestions || [];
  }

  // Sprint 6: pulls from the deterministic analytics engine (health score +
  // its diversification/spending-control sub-scores, savings rate, top
  // spending mover) instead of the old raw ad-hoc dashboard/portfolio
  // aggregation — same anonymization discipline as every other method here.
  // Sprint 7: also asks Gemini for a structured {reply, action} envelope
  // (never freeform-parsed) so the chat can propose an AI Action instead of
  // just replying — proposal creation itself is always delegated to
  // actionService.propose(), which re-validates everything server-side, so
  // Gemini's output can never reach a mutation directly.
  async chatWithAdvisor(userId, message, history = []) {
    const [user, healthScore, spendingBreakdown, categoryNames] = await Promise.all([
      this.userRepo.findByPk(userId),
      this.analyticsService.getHealthScore(userId),
      this.analyticsService.getSpendingBreakdown(userId),
      this.categoryService.getAllCategoryNames(userId),
    ]);

    await this.aiUsageService.checkAndIncrement(userId);

    const topChange = spendingBreakdown.categories[0];
    const diversification = healthScore.subScores.diversification;

    const systemInstruction =
      `You are a friendly, concise financial advisor for an Indian user. You only know these ` +
      `anonymized facts about them — never ask for or reference exact account numbers or balances: ` +
      `risk appetite is ${user.riskAppetite}; Financial Health Score is ${healthScore.overall}/100 ` +
      `(${healthScore.explanation}); diversification sub-score is ` +
      `${diversification === null ? 'not applicable yet (no investments)' : `${Math.round(diversification)}/100`}; ` +
      `spending control sub-score is ${Math.round(healthScore.subScores.spendingControl)}/100; savings rate is ` +
      `${Math.round(spendingBreakdown.savings.currentRate)}%, ${spendingBreakdown.savings.trend} from ` +
      `${Math.round(spendingBreakdown.savings.previousRate)}% last month` +
      (topChange ? `; biggest spending change this month is in ${topChange.category} (${topChange.delta >= 0 ? '+' : ''}₹${Math.round(topChange.delta)})` : '') +
      `. Keep replies under 100 words unless the user asks for more detail. Reply in plain text only — ` +
      `no markdown formatting (no asterisks, bullets, or headers), since the UI displays the "reply" text ` +
      `as-is with no markdown rendering. ` +
      `Never provide the kind of specific buy/sell trade instructions a licensed advisor would give — ` +
      `speak in general terms and suggest they consult a professional for specific trade decisions. ` +
      `Respond ONLY as JSON: {"reply": "<your natural-language reply>", "action": null}. If — and only if — ` +
      `the user clearly asks you to change a budget limit or create a new savings/investment goal, set "action" ` +
      `to describe exactly one proposal instead (you are NEVER executing it, only proposing it — the app shows ` +
      `its own confirm/cancel UI, so don't ask the user to confirm in words): ` +
      `{"type": "adjust_budget_limit", "params": {"category": "<one of ${categoryNames.join(', ')}>", "newLimit": <number>}} ` +
      `or {"type": "create_goal", "params": {"name": "<string>", "targetAmount": <number>, "targetDate": ` +
      `"<ISO date, omit if not mentioned>", "monthlyContribution": <number, omit if not mentioned>}} ` +
      `or {"type": "add_transaction", "params": {"type": "expense"|"income", "amount": <number>, "category": ` +
      `"<one of ${categoryNames.join(', ')}, omit if not mentioned>", "description": "<string, omit if not ` +
      `mentioned>", "date": "<ISO date, omit to mean today>"}} when the user clearly asks you to log/add/record ` +
      `an expense or income. Never propose any other action type, and never propose an action the user didn't ` +
      `clearly ask for.`;

    const narrative = await this.#callAI(
      user.aiProvider,
      (adapter) => adapter.sendChatMessageJSON(history, message, systemInstruction),
      'The AI advisor is temporarily unavailable. Please try again shortly.'
    );

    let action = null;
    if (narrative.action && CHAT_ACTIONABLE_TYPES.has(narrative.action.type)) {
      try {
        action = await this.actionService.propose(userId, narrative.action.type, narrative.action.params || {});
      } catch (err) {
        // Gemini proposed something that doesn't validate (e.g. an unknown category) —
        // degrade to a plain reply rather than surfacing an internal error from chat.
        logger.warn('Chat-proposed action rejected', { error: err.message, actionType: narrative.action.type });
      }
    }

    return { reply: narrative.reply || '', action };
  }

  // Sprint 5 — sends the same message to every AI provider and returns each
  // reply side by side, so a user who isn't sure Gemini is answering
  // correctly (or wants a second opinion) can compare. Deliberately simpler
  // than chatWithAdvisor: plain-text replies only, no action-proposing —
  // there's no sensible "confirm" UI for two different models each
  // potentially proposing a different mutation from the same message.
  // Promise.allSettled means one provider being down still returns the
  // other's reply instead of failing the whole request.
  async chatCompare(userId, message, history = []) {
    const [user, healthScore, spendingBreakdown] = await Promise.all([
      this.userRepo.findByPk(userId),
      this.analyticsService.getHealthScore(userId),
      this.analyticsService.getSpendingBreakdown(userId),
    ]);

    await this.aiUsageService.checkAndIncrement(userId);

    const topChange = spendingBreakdown.categories[0];
    const diversification = healthScore.subScores.diversification;
    const systemInstruction =
      `You are a friendly, concise financial advisor for an Indian user. You only know these ` +
      `anonymized facts about them — never ask for or reference exact account numbers or balances: ` +
      `risk appetite is ${user.riskAppetite}; Financial Health Score is ${healthScore.overall}/100 ` +
      `(${healthScore.explanation}); diversification sub-score is ` +
      `${diversification === null ? 'not applicable yet (no investments)' : `${Math.round(diversification)}/100`}; ` +
      `spending control sub-score is ${Math.round(healthScore.subScores.spendingControl)}/100; savings rate is ` +
      `${Math.round(spendingBreakdown.savings.currentRate)}%, ${spendingBreakdown.savings.trend} from ` +
      `${Math.round(spendingBreakdown.savings.previousRate)}% last month` +
      (topChange ? `; biggest spending change this month is in ${topChange.category} (${topChange.delta >= 0 ? '+' : ''}₹${Math.round(topChange.delta)})` : '') +
      `. Keep replies under 100 words unless the user asks for more detail. Reply in plain text only — ` +
      `no markdown formatting. Never provide specific buy/sell trade instructions — speak in general ` +
      `terms and suggest consulting a professional for specific trade decisions.`;

    const providers = this.aiProviderService.getAllProviders();
    const results = await Promise.allSettled(
      providers.map(({ adapter }) => adapter.sendChatMessage(history, message, systemInstruction))
    );

    return providers.map(({ name }, i) => {
      const result = results[i];
      if (result.status === 'fulfilled') return { provider: name, reply: result.value, error: null };
      logger.warn(`${name} compare-mode call failed`, { error: result.reason?.message });
      return { provider: name, reply: null, error: 'This provider is temporarily unavailable.' };
    });
  }

  async categorizeExpense(description, userId) {
    return this.geminiCategorizer.categorize(description, userId);
  }

  // Sprint 6: replaces getDailyInsights — the same cached-once-per-IST-day
  // AI panel, upgraded to narrate Sprint 5's real analytics (health score,
  // net worth change, spending deltas, goal progress) instead of a smaller
  // ad-hoc aggregate. Deterministic facts (score, deltas) are computed
  // entirely by analyticsService and returned as-is; Gemini only supplies
  // the greeting + highlight prose around them.
  async getFinancialBrief(userId) {
    const dateKey = getISTDateKey();
    const cached = await this.aiInsightCacheRepo.findByUserDate(userId, dateKey);
    if (cached) return cached.insights;

    const [user, healthScore, netWorthChange, spendingBreakdown, goals] = await Promise.all([
      this.userRepo.findByPk(userId),
      this.analyticsService.getHealthScore(userId),
      this.analyticsService.getNetWorthChange(userId),
      this.analyticsService.getSpendingBreakdown(userId),
      this.goalService.getGoals(userId),
    ]);
    const goalStats = analyzeGoals(goals);

    await this.aiUsageService.checkAndIncrement(userId);
    const context = buildBriefContext(healthScore, netWorthChange, spendingBreakdown, goalStats);

    const prompt =
      `You are a personal finance assistant for an Indian user opening their app. You only see ` +
      `this anonymized daily summary (scores, percentages, category-level totals — no merchant ` +
      `names, no exact account numbers, no identifying info). A null value means that fact isn't ` +
      `available yet — never invent a number for it or claim a trend that isn't in the data:\n` +
      `${JSON.stringify(context)}\n\n` +
      `Write a short, warm one-sentence greeting referencing the net worth and/or savings rate ` +
      `direction if available, then exactly ${FINANCIAL_BRIEF_HIGHLIGHTS_COUNT} short highlights ` +
      `(mix of praise, warnings, and tips — grounded ONLY in the numbers given). ` +
      `Respond as JSON: {"greeting": "...", "highlights": [{"tone": "praise"|"warning"|"tip"|"info", "title": "...", "body": "..."}]}`;

    const narrative = await this.#callAI(
      user.aiProvider,
      (adapter) => adapter.generateJSON(prompt),
      'Your Financial Brief is temporarily unavailable. Please try again shortly.'
    );

    const brief = {
      netWorth: { current: netWorthChange.netWorth, changePct: netWorthChange.changePct },
      healthScore: { current: healthScore.overall, explanation: healthScore.explanation },
      savingsRate: { current: spendingBreakdown.savings.currentRate, delta: spendingBreakdown.savings.delta },
      greeting: narrative.greeting,
      highlights: (narrative.highlights || []).slice(0, FINANCIAL_BRIEF_HIGHLIGHTS_COUNT),
    };

    await this.aiInsightCacheRepo.upsert(userId, dateKey, brief);
    return brief;
  }
}

const aiService = new AIService();
module.exports = aiService;
module.exports.AIService = AIService;
