const {
  GoalService,
  computeProgressPct,
  computeRemaining,
  computeRequiredMonthlyContribution,
  computeProjectedCompletionDate,
  computeStatus,
} = require('../services/goal.service');

const DAY_MS = 24 * 60 * 60 * 1000;

describe('goal pace math (17_product_strategy.md §11 Emergency Fund worked example)', () => {
  // Target 3,00,000 · Current 1,84,000 · Remaining 1,16,000 · Monthly 12,000 ·
  // Required pace 10,545/month · ON TRACK by 1,455/month ahead.
  const now = new Date('2026-01-01T00:00:00.000Z');
  const targetDate = new Date(now.getTime() + 11 * 30 * DAY_MS); // 11 months out

  it('computes remaining and progress percentage', () => {
    expect(computeRemaining(184000, 300000)).toBe(116000);
    expect(computeProgressPct(184000, 300000)).toBeCloseTo(61.333, 2);
  });

  it('computes the required monthly contribution backward from the target date', () => {
    const required = computeRequiredMonthlyContribution(116000, targetDate, now);
    expect(Math.round(required)).toBe(10545);
  });

  it('flags on_track when actual contribution beats required pace, with the exact ahead-by delta', () => {
    const required = computeRequiredMonthlyContribution(116000, targetDate, now);
    const status = computeStatus(12000, required);
    expect(status).toBe('on_track');
    expect(Math.round(12000 - required)).toBe(1455);
  });

  it('flags at_risk when actual contribution is 80-99% of required pace', () => {
    const required = 10000;
    expect(computeStatus(8500, required)).toBe('at_risk'); // 85%
  });

  it('flags behind when actual contribution is under 80% of required pace', () => {
    const required = 10000;
    expect(computeStatus(7000, required)).toBe('behind'); // 70%
  });

  it('returns null status when there is no target date to be on/behind pace against', () => {
    expect(computeRequiredMonthlyContribution(116000, null, now)).toBeNull();
    expect(computeStatus(12000, null)).toBeNull();
  });

  it('treats an already-overdue target date as the full remaining amount due now', () => {
    const overdue = new Date(now.getTime() - DAY_MS);
    expect(computeRequiredMonthlyContribution(116000, overdue, now)).toBe(116000);
  });

  it('projects a completion date forward from the current contribution rate', () => {
    const projected = computeProjectedCompletionDate(116000, 12000, now);
    const expectedMonths = 116000 / 12000;
    const expected = new Date(now.getTime() + expectedMonths * 30 * DAY_MS);
    expect(projected.getTime()).toBe(expected.getTime());
  });

  it('returns null projected completion when there is no contribution rate to project from', () => {
    expect(computeProjectedCompletionDate(116000, 0, now)).toBeNull();
  });

  it('caps progress at 100% and treats an already-met goal as due now with zero required pace', () => {
    expect(computeProgressPct(400000, 300000)).toBe(100);
    expect(computeRemaining(400000, 300000)).toBe(0);
    expect(computeRequiredMonthlyContribution(0, targetDate, now)).toBe(0);
    expect(computeStatus(0, 0)).toBe('on_track');
  });
});

describe('GoalService', () => {
  function makeMocks() {
    return {
      goalRepo: {
        findAllForUser: jest.fn(),
        create: jest.fn(),
        updateById: jest.fn(),
        deleteById: jest.fn(),
      },
    };
  }

  it('addGoal defaults optional fields and attaches computed metrics', async () => {
    const mocks = makeMocks();
    mocks.goalRepo.create.mockResolvedValue({
      _id: 'g1', name: 'Emergency Fund', targetAmount: 300000, currentAmount: 0,
      targetDate: null, monthlyContribution: 0, category: null,
    });

    const service = new GoalService(mocks.goalRepo);
    const goal = await service.addGoal('u1', { name: 'Emergency Fund', targetAmount: 300000 });

    expect(mocks.goalRepo.create).toHaveBeenCalledWith('u1', expect.objectContaining({
      name: 'Emergency Fund', targetAmount: 300000, currentAmount: 0,
      targetDate: null, monthlyContribution: 0, category: null,
    }));
    expect(goal.progressPct).toBe(0);
    expect(goal.status).toBeNull(); // no targetDate yet
  });

  it('updateGoal throws NotFoundError when the goal does not belong to this user', async () => {
    const mocks = makeMocks();
    mocks.goalRepo.updateById.mockResolvedValue(null);

    const service = new GoalService(mocks.goalRepo);
    await expect(service.updateGoal('u1', 'g1', { currentAmount: 1000 })).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('deleteGoal throws NotFoundError when nothing was deleted', async () => {
    const mocks = makeMocks();
    mocks.goalRepo.deleteById.mockResolvedValue(false);

    const service = new GoalService(mocks.goalRepo);
    await expect(service.deleteGoal('u1', 'g1')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('getGoals attaches metrics to every goal in the list', async () => {
    const mocks = makeMocks();
    mocks.goalRepo.findAllForUser.mockResolvedValue([
      { _id: 'g1', name: 'Emergency Fund', targetAmount: 300000, currentAmount: 184000, targetDate: null, monthlyContribution: 12000 },
    ]);

    const service = new GoalService(mocks.goalRepo);
    const goals = await service.getGoals('u1');

    expect(goals).toHaveLength(1);
    expect(goals[0].remaining).toBe(116000);
    expect(goals[0].progressPct).toBeCloseTo(61.333, 2);
  });
});
