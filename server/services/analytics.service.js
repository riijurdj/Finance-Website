const defaultDashboardService = require('./dashboard.service');
const defaultTransactionRepo = require('../repositories/transaction.repository');
const defaultAccountRepo = require('../repositories/account.repository');
const defaultLiabilityRepo = require('../repositories/liability.repository');
const defaultPortfolioService = require('./portfolio.service');
const defaultSnapshotRepo = require('../repositories/netWorthSnapshot.repository');
const { getISTDateKey } = require('../utils/dateKey');

const { computeSavingsRate, analyzeSavingsTrend } = require('../analytics/savingsAnalyzer');
const { analyzeCategorySpending } = require('../analytics/spendingAnalyzer');
const { analyzeConcentration } = require('../analytics/concentrationAnalyzer');
const { detectAnomalies } = require('../analytics/anomalyDetector');
const { detectRecurringExpenses } = require('../analytics/recurringExpenseDetector');
const { computeHealthScore, explainScoreChange } = require('./financialHealthScore.service');

const CASH_ACCOUNT_TYPES = ['bank', 'cash']; // mirrors dashboard.service.js
const CATEGORY_HISTORY_MONTHS = 4; // 3 prior months + current, for anomaly/emergency-fund/income baselines
const RECURRING_LOOKBACK_MONTHS = 6;

function monthKey(year, month) {
  return `${year}-${month}`;
}

function splitMonthlyRows(rows) {
  let income = 0;
  let expenses = 0;
  const byCategory = {};
  for (const row of rows) {
    if (row._id.type === 'income') income += row.total;
    if (row._id.type === 'expense') {
      expenses += row.total;
      const category = row._id.category || 'Other';
      byCategory[category] = (byCategory[category] || 0) + row.total;
    }
  }
  return { income, expenses, byCategory };
}

// { [monthKey]: totalExpense } and { [category]: [totals...] }, both
// excluding the current (partial, still-accumulating) month.
function splitCategoryHistory(categoryMonthlyRows, currentMonthKey) {
  const expenseTotalsByMonth = {};
  const historyByCategory = {};
  for (const row of categoryMonthlyRows) {
    const key = monthKey(row._id.year, row._id.month);
    if (key === currentMonthKey) continue;
    expenseTotalsByMonth[key] = (expenseTotalsByMonth[key] || 0) + row.total;
    const category = row._id.category || 'Other';
    (historyByCategory[category] ||= []).push(row.total);
  }
  return { expenseTotalsByMonth, historyByCategory };
}

// Average of a list of monthly totals; falls back to `fallback` (typically
// the current month's own total) when there's no prior history yet.
function average(values, fallback) {
  return values.length > 0 ? values.reduce((sum, v) => sum + v, 0) / values.length : fallback;
}

class AnalyticsService {
  constructor(
    dashboardService = defaultDashboardService,
    transactionRepo = defaultTransactionRepo,
    accountRepo = defaultAccountRepo,
    liabilityRepo = defaultLiabilityRepo,
    portfolioService = defaultPortfolioService,
    snapshotRepo = defaultSnapshotRepo
  ) {
    this.dashboardService = dashboardService;
    this.transactionRepo = transactionRepo;
    this.accountRepo = accountRepo;
    this.liabilityRepo = liabilityRepo;
    this.portfolioService = portfolioService;
    this.snapshotRepo = snapshotRepo;
  }

  async #getMonthRows(userId, offsetMonths = 0) {
    const d = new Date();
    d.setMonth(d.getMonth() + offsetMonths);
    return this.transactionRepo.getMonthlySummary(userId, d.getFullYear(), d.getMonth() + 1);
  }

  async getSpendingBreakdown(userId) {
    const [thisRows, lastRows, recentTransactions] = await Promise.all([
      this.#getMonthRows(userId, 0),
      this.#getMonthRows(userId, -1),
      this.transactionRepo.findRecentForUser(userId, RECURRING_LOOKBACK_MONTHS),
    ]);

    const thisMonth = splitMonthlyRows(thisRows);
    const lastMonth = splitMonthlyRows(lastRows);
    const toRows = (byCategory) => Object.entries(byCategory).map(([category, total]) => ({ category, total }));

    return {
      ...analyzeCategorySpending(toRows(thisMonth.byCategory), toRows(lastMonth.byCategory)),
      savings: analyzeSavingsTrend(thisMonth, lastMonth),
      recurringExpenses: detectRecurringExpenses(recentTransactions),
    };
  }

  #computeCashAndLiabilities(accounts, liabilities) {
    const cash = accounts.filter((a) => CASH_ACCOUNT_TYPES.includes(a.type)).reduce((sum, a) => sum + a.balance, 0);
    const liabilitiesTotal = liabilities.reduce((sum, l) => sum + l.balance, 0);
    return { cash, liabilitiesTotal };
  }

  // Trailing averages (excluding the current, still-accumulating month) used
  // as steadier baselines than a single month for the emergency-fund and
  // debt-ratio sub-scores.
  #computeMonthlyAverages(cashFlowRows, expenseTotalsByMonth, currentKey, thisMonth) {
    const priorMonthlyIncomeTotals = cashFlowRows
      .filter((r) => r._id.type === 'income' && monthKey(r._id.year, r._id.month) !== currentKey)
      .map((r) => r.total);
    return {
      avgMonthlyIncome: average(priorMonthlyIncomeTotals, thisMonth.income),
      avgMonthlyExpense: average(Object.values(expenseTotalsByMonth), thisMonth.expenses),
    };
  }

  async #gatherHealthScoreInputs(userId) {
    const now = new Date();
    const currentKey = monthKey(now.getFullYear(), now.getMonth() + 1);

    const [accounts, liabilities, holdings, categoryMonthlyRows, cashFlowRows, thisMonthRows] = await Promise.all([
      this.accountRepo.findAllForUser(userId),
      this.liabilityRepo.findAllForUser(userId),
      this.portfolioService.getHoldings(userId),
      this.transactionRepo.getCategoryMonthlyTotals(userId, CATEGORY_HISTORY_MONTHS),
      this.transactionRepo.getCashFlowByMonth(userId, CATEGORY_HISTORY_MONTHS),
      this.#getMonthRows(userId, 0),
    ]);

    const thisMonth = splitMonthlyRows(thisMonthRows);
    const { expenseTotalsByMonth, historyByCategory } = splitCategoryHistory(categoryMonthlyRows, currentKey);
    const { avgMonthlyIncome, avgMonthlyExpense } = this.#computeMonthlyAverages(cashFlowRows, expenseTotalsByMonth, currentKey, thisMonth);
    const { cash, liabilitiesTotal } = this.#computeCashAndLiabilities(accounts, liabilities);

    const concentration = analyzeConcentration(holdings);
    const anomalies = detectAnomalies(thisMonth.byCategory, historyByCategory);

    // Savings/Investing can't be judged without any income recorded this
    // month, and Emergency Fund can't be judged without either cash or an
    // expense baseline — excluding these (null) rather than defaulting to 0
    // mirrors Diversification's existing "not applicable yet" treatment
    // below, instead of scoring a brand-new, zero-activity user as if they
    // had a bad savings/investing/emergency-fund habit.
    return {
      savingsRatePct: thisMonth.income > 0 ? computeSavingsRate(thisMonth.income, thisMonth.expenses) : null,
      emergencyFundMonths: avgMonthlyExpense > 0 ? cash / avgMonthlyExpense : (cash > 0 ? Infinity : null),
      liabilitiesTotal,
      annualIncome: avgMonthlyIncome * 12,
      investingRatePct: thisMonth.income > 0 ? ((thisMonth.byCategory.Investments || 0) / thisMonth.income) * 100 : null,
      topSectorConcentrationPct: holdings.length > 0 ? concentration.topSector.pct : null,
      anomalyCount: anomalies.length,
    };
  }

  async #captureNetWorthSnapshot(userId, date, dashboardSummary) {
    await this.snapshotRepo.upsert(userId, date, {
      netWorth: dashboardSummary.netWorth,
      cash: dashboardSummary.assetsBreakdown.cash,
      investments: dashboardSummary.assetsBreakdown.investments,
      other: dashboardSummary.assetsBreakdown.other,
      liabilitiesTotal: dashboardSummary.liabilitiesTotal,
    });
  }

  async getHealthScore(userId) {
    const inputs = await this.#gatherHealthScoreInputs(userId);
    const current = computeHealthScore(inputs);

    const today = getISTDateKey();
    const dashboardSummary = await this.dashboardService.getSummary(userId);
    await this.#captureNetWorthSnapshot(userId, today, dashboardSummary);
    await this.snapshotRepo.upsert(userId, today, { healthScore: current.overall, subScores: current.subScores });

    const previousSnapshot = await this.snapshotRepo.findMostRecentBefore(userId, today);
    return { ...current, explanation: explainScoreChange(current, previousSnapshot), asOf: today };
  }

  async getNetWorthChange(userId) {
    const today = getISTDateKey();
    const dashboardSummary = await this.dashboardService.getSummary(userId);
    await this.#captureNetWorthSnapshot(userId, today, dashboardSummary);

    const previous = await this.snapshotRepo.findMostRecentBefore(userId, today);
    if (!previous) {
      return {
        netWorth: dashboardSummary.netWorth, previousNetWorth: null, change: null, changePct: null,
        asOf: today, message: 'Not enough history yet — check back after a few days of using the app.',
      };
    }

    const change = dashboardSummary.netWorth - previous.netWorth;
    return {
      netWorth: dashboardSummary.netWorth,
      previousNetWorth: previous.netWorth,
      previousDate: previous.date,
      change,
      changePct: previous.netWorth !== 0 ? (change / Math.abs(previous.netWorth)) * 100 : null,
      breakdown: {
        cash: dashboardSummary.assetsBreakdown.cash - previous.cash,
        investments: dashboardSummary.assetsBreakdown.investments - previous.investments,
        other: dashboardSummary.assetsBreakdown.other - previous.other,
        liabilities: dashboardSummary.liabilitiesTotal - previous.liabilitiesTotal,
      },
      asOf: today,
    };
  }
}

const analyticsService = new AnalyticsService();
module.exports = analyticsService;
module.exports.AnalyticsService = AnalyticsService;
