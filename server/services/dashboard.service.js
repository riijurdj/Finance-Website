const defaultPortfolioService = require('./portfolio.service');
const defaultTransactionRepo = require('../repositories/transaction.repository');
const defaultAccountRepo = require('../repositories/account.repository');
const defaultLiabilityRepo = require('../repositories/liability.repository');
const defaultRecurringItemRepo = require('../repositories/recurringItem.repository');
const { PERIOD_TO_MONTHS } = require('../config/constants');

const CASH_FLOW_MONTHS = 6;
const CASH_ACCOUNT_TYPES = ['bank', 'cash'];
const COMING_UP_LIMIT = 5;
const RECENT_ACTIVITY_LIMIT = 5;

function buildCashFlowChart(rows) {
  const byMonth = {};
  for (const row of rows) {
    const key = `${row._id.year}-${String(row._id.month).padStart(2, '0')}`;
    if (!byMonth[key]) byMonth[key] = { month: key, income: 0, expense: 0 };
    if (row._id.type === 'income' || row._id.type === 'expense') {
      byMonth[key][row._id.type] = row.total;
    }
  }
  return Object.values(byMonth).sort((a, b) => a.month.localeCompare(b.month));
}

// Real net worth per 17_product_strategy.md §5-6: cash/bank + other assets +
// portfolio value − liabilities, not portfolio value alone.
function buildAssetsBreakdown(accounts, investments) {
  let cash = 0;
  let other = 0;
  for (const account of accounts) {
    if (CASH_ACCOUNT_TYPES.includes(account.type)) cash += account.balance;
    else other += account.balance;
  }
  return { cash, investments, other };
}

function sumBalances(docs) {
  return docs.reduce((sum, doc) => sum + doc.balance, 0);
}

// Only ever "due soon" if there's an actual date to be due on — a confirmed
// item with no nextDate (the user never set one) has nothing to surface
// here, same reasoning as goal.service.js's null-targetDate handling.
function buildComingUp(activeItems) {
  const now = new Date();
  return activeItems
    .filter((item) => item.nextDate && new Date(item.nextDate) >= now)
    .sort((a, b) => new Date(a.nextDate) - new Date(b.nextDate))
    .slice(0, COMING_UP_LIMIT)
    .map(({ _id, name, amount, cadence, nextDate, isSubscription }) => ({ _id, name, amount, cadence, nextDate, isSubscription }));
}

class DashboardService {
  constructor(
    portfolioService = defaultPortfolioService,
    transactionRepo = defaultTransactionRepo,
    accountRepo = defaultAccountRepo,
    liabilityRepo = defaultLiabilityRepo,
    recurringItemRepo = defaultRecurringItemRepo
  ) {
    this.portfolioService = portfolioService;
    this.transactionRepo = transactionRepo;
    this.accountRepo = accountRepo;
    this.liabilityRepo = liabilityRepo;
    this.recurringItemRepo = recurringItemRepo;
  }

  // `period` drives only the cash-flow chart's lookback window — Net Worth,
  // Portfolio Value, Month Expenses, and Health Score stay "this month" by
  // design (see checkpoint.md's Sprint 1 notes for why those weren't also
  // made period-aware). Falls back to the original fixed 6-month window for
  // an omitted or unrecognized period, so this stays backward-compatible.
  async getSummary(userId, period) {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const cashFlowMonths = PERIOD_TO_MONTHS[period] || CASH_FLOW_MONTHS;

    const [portfolioSummary, thisMonthRows, cashFlowRows, accounts, liabilities, activeRecurringItems, recentActivity] =
      await Promise.all([
        this.portfolioService.getSummary(userId),
        this.transactionRepo.getMonthlySummary(userId, year, month),
        this.transactionRepo.getCashFlowByMonth(userId, cashFlowMonths),
        this.accountRepo.findAllForUser(userId),
        this.liabilityRepo.findAllForUser(userId),
        this.recurringItemRepo.findActiveForUser(userId),
        this.transactionRepo.findRecentTransactions(userId, RECENT_ACTIVITY_LIMIT),
      ]);

    let thisMonthExpenses = 0;
    let thisMonthIncome = 0;
    for (const row of thisMonthRows) {
      if (row._id.type === 'expense') thisMonthExpenses += row.total;
      if (row._id.type === 'income') thisMonthIncome += row.total;
    }

    const assetsBreakdown = buildAssetsBreakdown(accounts, portfolioSummary.currentValue);
    const liabilitiesTotal = sumBalances(liabilities);
    const netWorth = assetsBreakdown.cash + assetsBreakdown.other + assetsBreakdown.investments - liabilitiesTotal;
    // False only when the user has never added anything net-worth-relevant —
    // distinguishes "genuinely ₹0" from "nothing set up yet" (Sprint 4
    // improvement plan: NetWorthCard shows "Not set" instead of ₹0 for the
    // latter).
    const netWorthIsSet = accounts.length > 0 || liabilities.length > 0 || portfolioSummary.holdingsCount > 0;

    return {
      netWorth,
      netWorthIsSet,
      portfolioValue: portfolioSummary.currentValue,
      assetsBreakdown,
      liabilitiesTotal,
      thisMonthExpenses,
      thisMonthIncome,
      cashFlowChart: buildCashFlowChart(cashFlowRows),
      comingUp: buildComingUp(activeRecurringItems),
      recentActivity,
      portfolioPnL: {
        invested: portfolioSummary.invested,
        current: portfolioSummary.currentValue,
        pnl: portfolioSummary.pnl,
        pnlPct: portfolioSummary.pnlPct,
      },
    };
  }
}

const dashboardService = new DashboardService();
module.exports = dashboardService;
module.exports.DashboardService = DashboardService;
