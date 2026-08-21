const checkBudgetAlerts = require('../events/handlers/onTransactionCreated');

function makeMocks() {
  return {
    transactionRepo: { findById: jest.fn(), getMonthlySummary: jest.fn() },
    budgetRepo: { findByMonthYear: jest.fn(), markAlertSent: jest.fn().mockResolvedValue(true) },
    userRepo: { findByPk: jest.fn() },
    emailService: { sendBudgetAlertEmail: jest.fn().mockResolvedValue(true) },
  };
}

const EXPENSE_TXN = { _id: 't1', type: 'expense', category: 'Food & Dining', date: new Date(2026, 7, 12).toISOString() };
const USER = { _id: 'u1', name: 'Riiju', email: 'riiju@example.com' };

describe('checkBudgetAlerts', () => {
  it('does nothing for an income transaction', async () => {
    const mocks = makeMocks();
    mocks.transactionRepo.findById.mockResolvedValue({ ...EXPENSE_TXN, type: 'income' });

    await checkBudgetAlerts({ userId: 'u1', transactionId: 't1' }, mocks);

    expect(mocks.budgetRepo.findByMonthYear).not.toHaveBeenCalled();
  });

  it('does nothing when the user has no budget doc for that month', async () => {
    const mocks = makeMocks();
    mocks.transactionRepo.findById.mockResolvedValue(EXPENSE_TXN);
    mocks.budgetRepo.findByMonthYear.mockResolvedValue(null);

    await checkBudgetAlerts({ userId: 'u1', transactionId: 't1' }, mocks);

    expect(mocks.emailService.sendBudgetAlertEmail).not.toHaveBeenCalled();
  });

  it('does nothing when this category has no budget line set', async () => {
    const mocks = makeMocks();
    mocks.transactionRepo.findById.mockResolvedValue(EXPENSE_TXN);
    mocks.budgetRepo.findByMonthYear.mockResolvedValue({ budgets: [{ category: 'Transport', limit: 1000, alertsSent: [] }] });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([]);

    await checkBudgetAlerts({ userId: 'u1', transactionId: 't1' }, mocks);

    expect(mocks.emailService.sendBudgetAlertEmail).not.toHaveBeenCalled();
  });

  it('does nothing when spend is under the lowest threshold (70%)', async () => {
    const mocks = makeMocks();
    mocks.transactionRepo.findById.mockResolvedValue(EXPENSE_TXN);
    mocks.budgetRepo.findByMonthYear.mockResolvedValue({ budgets: [{ category: 'Food & Dining', limit: 5000, alertsSent: [] }] });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([
      { _id: { type: 'expense', category: 'Food & Dining' }, total: 3000 }, // 60%
    ]);

    await checkBudgetAlerts({ userId: 'u1', transactionId: 't1' }, mocks);

    expect(mocks.emailService.sendBudgetAlertEmail).not.toHaveBeenCalled();
  });

  it('sends the 70% alert and marks it sent when spend crosses 70% for the first time', async () => {
    const mocks = makeMocks();
    mocks.transactionRepo.findById.mockResolvedValue(EXPENSE_TXN);
    mocks.budgetRepo.findByMonthYear.mockResolvedValue({ budgets: [{ category: 'Food & Dining', limit: 5000, alertsSent: [] }] });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([
      { _id: { type: 'expense', category: 'Food & Dining' }, total: 3600 }, // 72%
    ]);
    mocks.userRepo.findByPk.mockResolvedValue(USER);

    await checkBudgetAlerts({ userId: 'u1', transactionId: 't1' }, mocks);

    expect(mocks.emailService.sendBudgetAlertEmail).toHaveBeenCalledWith(
      USER, expect.objectContaining({ threshold: 70, category: 'Food & Dining' })
    );
    expect(mocks.budgetRepo.markAlertSent).toHaveBeenCalledWith('u1', expect.any(Number), expect.any(Number), 'Food & Dining', 70);
  });

  it('does not re-send the 70% alert once already sent this month', async () => {
    const mocks = makeMocks();
    mocks.transactionRepo.findById.mockResolvedValue(EXPENSE_TXN);
    mocks.budgetRepo.findByMonthYear.mockResolvedValue({ budgets: [{ category: 'Food & Dining', limit: 5000, alertsSent: [70] }] });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([
      { _id: { type: 'expense', category: 'Food & Dining' }, total: 3800 }, // 76%, still under 90
    ]);

    await checkBudgetAlerts({ userId: 'u1', transactionId: 't1' }, mocks);

    expect(mocks.emailService.sendBudgetAlertEmail).not.toHaveBeenCalled();
  });

  it('sends only the 90% alert (not 70 too) when a transaction jumps straight past both', async () => {
    const mocks = makeMocks();
    mocks.transactionRepo.findById.mockResolvedValue(EXPENSE_TXN);
    mocks.budgetRepo.findByMonthYear.mockResolvedValue({ budgets: [{ category: 'Food & Dining', limit: 5000, alertsSent: [] }] });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([
      { _id: { type: 'expense', category: 'Food & Dining' }, total: 4750 }, // 95%
    ]);
    mocks.userRepo.findByPk.mockResolvedValue(USER);

    await checkBudgetAlerts({ userId: 'u1', transactionId: 't1' }, mocks);

    expect(mocks.emailService.sendBudgetAlertEmail).toHaveBeenCalledTimes(1);
    expect(mocks.emailService.sendBudgetAlertEmail).toHaveBeenCalledWith(USER, expect.objectContaining({ threshold: 90 }));
  });

  it('sends the 90% alert even when 70% already fired earlier', async () => {
    const mocks = makeMocks();
    mocks.transactionRepo.findById.mockResolvedValue(EXPENSE_TXN);
    mocks.budgetRepo.findByMonthYear.mockResolvedValue({ budgets: [{ category: 'Food & Dining', limit: 5000, alertsSent: [70] }] });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([
      { _id: { type: 'expense', category: 'Food & Dining' }, total: 4600 }, // 92%
    ]);
    mocks.userRepo.findByPk.mockResolvedValue(USER);

    await checkBudgetAlerts({ userId: 'u1', transactionId: 't1' }, mocks);

    expect(mocks.emailService.sendBudgetAlertEmail).toHaveBeenCalledWith(USER, expect.objectContaining({ threshold: 90 }));
  });

  it('never throws — swallows errors so a broken email path cannot break transaction creation', async () => {
    const mocks = makeMocks();
    mocks.transactionRepo.findById.mockRejectedValue(new Error('DB down'));

    await expect(checkBudgetAlerts({ userId: 'u1', transactionId: 't1' }, mocks)).resolves.toBeUndefined();
  });
});
