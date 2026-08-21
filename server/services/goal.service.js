const defaultGoalRepo = require('../repositories/goal.repository');
const { NotFoundError } = require('../utils/errors');

const MS_PER_DAY = 24 * 60 * 60 * 1000;
// Deliberate simplification for Sprint 2 (17_product_strategy.md §11): a
// calendar-accurate month-diff is fiddlier than this is worth right now, and a
// flat 30-day month reproduces the strategy doc's own worked example exactly
// (see goal.service.test.js).
const DAYS_PER_MONTH = 30;

function computeProgressPct(currentAmount, targetAmount) {
  if (!targetAmount || targetAmount <= 0) return 0;
  return Math.min(100, (currentAmount / targetAmount) * 100);
}

function computeRemaining(currentAmount, targetAmount) {
  return Math.max(0, targetAmount - currentAmount);
}

function monthsBetween(from, to) {
  return (new Date(to).getTime() - new Date(from).getTime()) / MS_PER_DAY / DAYS_PER_MONTH;
}

// Backward from a deadline: how much per month is required to close the gap.
function computeRequiredMonthlyContribution(remaining, targetDate, now) {
  if (!targetDate) return null;
  if (remaining <= 0) return 0;
  const monthsLeft = monthsBetween(now, targetDate);
  return monthsLeft <= 0 ? remaining : remaining / monthsLeft;
}

// Forward from the current contribution rate: when will this be done.
function computeProjectedCompletionDate(remaining, monthlyContribution, now) {
  if (remaining <= 0) return now;
  if (!monthlyContribution || monthlyContribution <= 0) return null;
  const monthsNeeded = remaining / monthlyContribution;
  return new Date(now.getTime() + monthsNeeded * DAYS_PER_MONTH * MS_PER_DAY);
}

// Only meaningful when there's a deadline to compare against — no targetDate
// means no "required" pace to be on/behind/at-risk of.
function computeStatus(monthlyContribution, requiredMonthlyContribution) {
  if (requiredMonthlyContribution === null) return null;
  if (requiredMonthlyContribution <= 0) return 'on_track';
  const ratio = monthlyContribution / requiredMonthlyContribution;
  if (ratio >= 1) return 'on_track';
  if (ratio >= 0.8) return 'at_risk';
  return 'behind';
}

class GoalService {
  constructor(goalRepo = defaultGoalRepo) {
    this.goalRepo = goalRepo;
  }

  #withMetrics(goal, now = new Date()) {
    const remaining = computeRemaining(goal.currentAmount, goal.targetAmount);
    const requiredMonthlyContribution = computeRequiredMonthlyContribution(remaining, goal.targetDate, now);
    return {
      ...goal,
      remaining,
      progressPct: computeProgressPct(goal.currentAmount, goal.targetAmount),
      requiredMonthlyContribution,
      projectedCompletionDate: computeProjectedCompletionDate(remaining, goal.monthlyContribution, now),
      status: computeStatus(goal.monthlyContribution, requiredMonthlyContribution),
    };
  }

  async getGoals(userId) {
    const goals = await this.goalRepo.findAllForUser(userId);
    return goals.map((g) => this.#withMetrics(g));
  }

  async addGoal(userId, { name, targetAmount, currentAmount, targetDate, monthlyContribution, category }) {
    const goal = await this.goalRepo.create(userId, {
      name,
      targetAmount,
      currentAmount: currentAmount || 0,
      targetDate: targetDate || null,
      monthlyContribution: monthlyContribution || 0,
      category: category || null,
    });
    return this.#withMetrics(goal);
  }

  async updateGoal(userId, id, data) {
    const updates = {};
    for (const field of ['name', 'targetAmount', 'currentAmount', 'targetDate', 'monthlyContribution', 'category']) {
      if (data[field] !== undefined) updates[field] = data[field];
    }
    const goal = await this.goalRepo.updateById(userId, id, updates);
    if (!goal) throw new NotFoundError('Goal');
    return this.#withMetrics(goal);
  }

  async deleteGoal(userId, id) {
    const deleted = await this.goalRepo.deleteById(userId, id);
    if (!deleted) throw new NotFoundError('Goal');
  }
}

const goalService = new GoalService();
module.exports = goalService;
module.exports.GoalService = GoalService;
module.exports.computeProgressPct = computeProgressPct;
module.exports.computeRemaining = computeRemaining;
module.exports.computeRequiredMonthlyContribution = computeRequiredMonthlyContribution;
module.exports.computeProjectedCompletionDate = computeProjectedCompletionDate;
module.exports.computeStatus = computeStatus;
