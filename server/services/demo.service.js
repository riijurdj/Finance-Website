// Sprint 9 — Demo Mode (17_product_strategy.md §16). A fully static,
// hand-authored fictional dataset — NOT a seeded database user. This is a
// deliberate choice: a static object cannot read or write any real user's
// data because it never touches MongoDB at all, which is a stronger
// guarantee than "a real demo account with extra isolation checks." Every
// function here returns data shaped EXACTLY like its real authenticated
// counterpart's response, so the frontend can reuse the same display
// components in demo mode with zero special-casing.
//
// The two Health Scores, the portfolio P&L, and the signals track record are
// computed by calling the SAME pure scoring functions the real app uses
// (financialHealthScore.service.js / portfolioHealthScore.service.js /
// concentrationAnalyzer.js / portfolioAnalyzer.js / signal.service.js) —
// only the raw fictional inputs below are hand-authored, not the scores
// themselves, so these numbers are genuinely realistic, not just plausible-
// looking round numbers.

const { computeHealthScore, explainScoreChange } = require('./financialHealthScore.service');
const { computePortfolioHealthScore } = require('./portfolioHealthScore.service');
const { analyzeConcentration } = require('../analytics/concentrationAnalyzer');
const { analyzePortfolioReturns } = require('../analytics/portfolioAnalyzer');
const { computeTrackRecordStats } = require('./signal.service');
const {
  computeProgressPct, computeRemaining, computeRequiredMonthlyContribution,
  computeProjectedCompletionDate, computeStatus,
} = require('./goal.service');
const { SIGNAL_FORWARD_RETURN_HORIZONS } = require('../config/constants');

const RAW_HOLDINGS = [
  { ticker: 'RELIANCE.NS', name: 'Reliance Industries', exchange: 'NSE', sector: 'Energy', assetClass: 'equity', quantity: 120, avgBuyPrice: 2400, currentPrice: 2950 },
  { ticker: 'TCS.NS', name: 'Tata Consultancy Services', exchange: 'NSE', sector: 'IT', assetClass: 'equity', quantity: 70, avgBuyPrice: 3400, currentPrice: 3820 },
  { ticker: 'HDFCBANK.NS', name: 'HDFC Bank', exchange: 'NSE', sector: 'Financial Services', assetClass: 'equity', quantity: 180, avgBuyPrice: 1550, currentPrice: 1680 },
  { ticker: 'INFY.NS', name: 'Infosys', exchange: 'NSE', sector: 'IT', assetClass: 'equity', quantity: 140, avgBuyPrice: 1450, currentPrice: 1590 },
  { ticker: 'ITC.NS', name: 'ITC Ltd', exchange: 'NSE', sector: 'FMCG', assetClass: 'equity', quantity: 450, avgBuyPrice: 410, currentPrice: 465 },
  { ticker: '119551', name: 'Axis Bluechip Fund - Growth', exchange: 'NSE', sector: null, assetClass: 'mutual_fund', quantity: 3200, avgBuyPrice: 42.5, currentPrice: 48.2 },
];

const NIFTY50_BENCHMARK_RETURN_PCT = 9.5; // illustrative — not a live fetch, see module header

const RAW_GOALS = [
  { name: 'Emergency Fund', targetAmount: 600000, currentAmount: 380000, monthlyContribution: 15000, targetDate: null, category: 'Safety' },
  { name: 'New Car', targetAmount: 900000, currentAmount: 210000, monthlyContribution: 21000, targetDate: 33, category: 'Big Purchase' },
  { name: 'Europe Trip', targetAmount: 350000, currentAmount: 140000, monthlyContribution: 10500, targetDate: 21, category: 'Travel' },
];

// A representative sample of historical BUY/SELL calls with their actual
// forward returns already realized — 60-75% win rate across horizons, not a
// suspiciously perfect track record.
const RAW_SIGNAL_HISTORY = [
  { signal: 'BUY', forwardReturn1d: 0.8, forwardReturn5d: 2.1, forwardReturn20d: 5.4 },
  { signal: 'BUY', forwardReturn1d: -0.3, forwardReturn5d: 1.2, forwardReturn20d: 3.8 },
  { signal: 'SELL', forwardReturn1d: -0.5, forwardReturn5d: -1.8, forwardReturn20d: -3.2 },
  { signal: 'BUY', forwardReturn1d: 1.1, forwardReturn5d: 3.4, forwardReturn20d: -1.1 },
  { signal: 'SELL', forwardReturn1d: 0.2, forwardReturn5d: 0.9, forwardReturn20d: 2.6 },
  { signal: 'BUY', forwardReturn1d: -0.7, forwardReturn5d: -2.3, forwardReturn20d: 4.9 },
  { signal: 'BUY', forwardReturn1d: 0.4, forwardReturn5d: 1.6, forwardReturn20d: 6.2 },
  { signal: 'SELL', forwardReturn1d: -0.2, forwardReturn5d: -1.1, forwardReturn20d: -4.5 },
  { signal: 'BUY', forwardReturn1d: 0.9, forwardReturn5d: 2.8, forwardReturn20d: 7.1 },
  { signal: 'SELL', forwardReturn1d: 0.6, forwardReturn5d: 1.4, forwardReturn20d: 2.0 },
  { signal: 'BUY', forwardReturn1d: -0.4, forwardReturn5d: 0.5, forwardReturn20d: -2.4 },
  { signal: 'BUY', forwardReturn1d: 1.3, forwardReturn5d: 4.1, forwardReturn20d: 8.3 },
  { signal: 'SELL', forwardReturn1d: -0.1, forwardReturn5d: -0.6, forwardReturn20d: -1.9 },
  { signal: 'BUY', forwardReturn1d: 0.5, forwardReturn5d: -0.8, forwardReturn20d: 3.1 },
  { signal: 'BUY', forwardReturn1d: -0.6, forwardReturn5d: 1.9, forwardReturn20d: -0.7 },
];

function addMonths(date, months) {
  return new Date(date.getFullYear(), date.getMonth() + months, date.getDate());
}

function priceHoldings() {
  return RAW_HOLDINGS.map((h) => {
    const currentValue = h.quantity * h.currentPrice;
    const investedAmount = h.quantity * h.avgBuyPrice;
    const pnl = currentValue - investedAmount;
    const pnlPct = investedAmount > 0 ? (pnl / investedAmount) * 100 : 0;
    return { ...h, currentValue, pnl, pnlPct };
  });
}

function buildGoals(now = new Date()) {
  return RAW_GOALS.map((g) => {
    const targetDate = typeof g.targetDate === 'number' ? addMonths(now, g.targetDate) : null;
    const remaining = computeRemaining(g.currentAmount, g.targetAmount);
    const requiredMonthlyContribution = computeRequiredMonthlyContribution(remaining, targetDate, now);
    return {
      ...g,
      targetDate,
      remaining,
      progressPct: computeProgressPct(g.currentAmount, g.targetAmount),
      requiredMonthlyContribution,
      projectedCompletionDate: computeProjectedCompletionDate(remaining, g.monthlyContribution, now),
      status: computeStatus(g.monthlyContribution, requiredMonthlyContribution),
    };
  });
}

function buildPortfolioSummary(holdings) {
  const invested = holdings.reduce((sum, h) => sum + h.quantity * h.avgBuyPrice, 0);
  const currentValue = holdings.reduce((sum, h) => sum + h.currentValue, 0);
  const pnl = currentValue - invested;
  return { invested, currentValue, pnl, pnlPct: invested > 0 ? (pnl / invested) * 100 : 0, holdingsCount: holdings.length };
}

function buildBenchmarkComparison(portfolioReturnPct) {
  const alpha = portfolioReturnPct - NIFTY50_BENCHMARK_RETURN_PCT;
  return { portfolioReturnPct, benchmarkReturnPct: NIFTY50_BENCHMARK_RETURN_PCT, alpha, period: '1y' };
}

const EXPENSES_BY_CATEGORY = {
  'Food & Dining': 18000, Rent: 15000, Shopping: 12000, 'Bills & Utilities': 9000,
  Transport: 8000, Groceries: 6000, Entertainment: 6000, Health: 4000,
};

const CASH_FLOW_CHART = [
  { month: '2026-03', income: 115000, expense: 82000 },
  { month: '2026-04', income: 118000, expense: 75000 },
  { month: '2026-05', income: 120000, expense: 88000 },
  { month: '2026-06', income: 119000, expense: 71000 },
  { month: '2026-07', income: 121000, expense: 91000 },
  { month: '2026-08', income: 120000, expense: 78000 },
];

const THIS_MONTH_INCOME = 120000;
const THIS_MONTH_EXPENSES = 78000;
const CASH = 320000;
const OTHER_ASSETS = 50000;
const LIABILITIES_TOTAL = 100000;

class DemoService {
  getDashboard() {
    const holdings = priceHoldings();
    const summary = buildPortfolioSummary(holdings);
    const netWorth = CASH + OTHER_ASSETS + summary.currentValue - LIABILITIES_TOTAL;

    return {
      netWorth,
      portfolioValue: summary.currentValue,
      assetsBreakdown: { cash: CASH, investments: summary.currentValue, other: OTHER_ASSETS },
      liabilitiesTotal: LIABILITIES_TOTAL,
      thisMonthExpenses: THIS_MONTH_EXPENSES,
      thisMonthIncome: THIS_MONTH_INCOME,
      cashFlowChart: CASH_FLOW_CHART,
      portfolioPnL: { invested: summary.invested, current: summary.currentValue, pnl: summary.pnl, pnlPct: summary.pnlPct },
    };
  }

  getHoldings() {
    return priceHoldings();
  }

  getPortfolioSummary() {
    return buildPortfolioSummary(priceHoldings());
  }

  getPortfolioHealth() {
    const holdings = priceHoldings();
    const concentration = analyzeConcentration(holdings);
    const returns = analyzePortfolioReturns(holdings);
    const benchmark = buildBenchmarkComparison(returns.totalReturnPct);
    return computePortfolioHealthScore({
      topSectorConcentrationPct: concentration.topSector.pct,
      alpha: benchmark.alpha,
      dispersion: returns.dispersion,
    });
  }

  getBenchmarkComparison() {
    const returns = analyzePortfolioReturns(priceHoldings());
    return buildBenchmarkComparison(returns.totalReturnPct);
  }

  getExpensesSummary() {
    const topCategories = Object.entries(EXPENSES_BY_CATEGORY)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([category, total]) => ({ category, total }));
    return { thisMonth: THIS_MONTH_EXPENSES, lastMonth: 91000, byCategory: EXPENSES_BY_CATEGORY, topCategories };
  }

  getGoals() {
    return buildGoals();
  }

  getHealthScore() {
    const holdings = priceHoldings();
    const concentration = analyzeConcentration(holdings);
    const current = computeHealthScore({
      savingsRatePct: 35,
      emergencyFundMonths: CASH / (THIS_MONTH_EXPENSES + 2000),
      liabilitiesTotal: LIABILITIES_TOTAL,
      annualIncome: THIS_MONTH_INCOME * 12,
      investingRatePct: 12.5,
      topSectorConcentrationPct: concentration.topSector.pct,
      anomalyCount: 0,
    });
    return { ...current, explanation: explainScoreChange(current, null), asOf: new Date().toISOString().slice(0, 10) };
  }

  getFinancialBrief() {
    const healthScore = this.getHealthScore();
    const dashboard = this.getDashboard();
    return {
      netWorth: { current: dashboard.netWorth, changePct: 3.2 },
      healthScore: { current: healthScore.overall, explanation: healthScore.explanation },
      savingsRate: { current: 35, delta: 4 },
      greeting: "Good morning — net worth is up 3.2% this month and your savings rate is trending the right way.",
      highlights: [
        { tone: 'praise', title: 'Savings rate improved', body: 'Up 4 points from last month — Food & Dining spending eased off.' },
        { tone: 'tip', title: 'Diversification worth a look', body: 'IT makes up about a third of your portfolio — spreading into another sector could reduce concentration risk.' },
        { tone: 'info', title: 'Two goals on track', body: 'New Car and Europe Trip are both pacing ahead of their required monthly contribution.' },
      ],
    };
  }

  getSignalsTrackRecord() {
    const trackRecord = {};
    for (const { days, field } of SIGNAL_FORWARD_RETURN_HORIZONS) {
      trackRecord[`${days}d`] = computeTrackRecordStats(RAW_SIGNAL_HISTORY, field);
    }
    return trackRecord;
  }
}

const demoService = new DemoService();
module.exports = demoService;
module.exports.DemoService = DemoService;
