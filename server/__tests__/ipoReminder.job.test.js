const { runIpoReminderJob } = require('../jobs/ipoReminder.job');

function makeMocks() {
  return {
    ipoWatchRepo: { findAllWithPendingReminders: jest.fn(), markReminderSent: jest.fn().mockResolvedValue(undefined) },
    userRepo: { findByPk: jest.fn() },
    emailService: { sendIpoReminderEmail: jest.fn().mockResolvedValue(true) },
  };
}

const USER = { _id: 'u1', name: 'Riiju', email: 'riiju@example.com' };

describe('runIpoReminderJob', () => {
  it('does nothing when no IPOs have a pending reminder', async () => {
    const mocks = makeMocks();
    mocks.ipoWatchRepo.findAllWithPendingReminders.mockResolvedValue([]);

    await runIpoReminderJob(mocks.ipoWatchRepo, mocks.userRepo, mocks.emailService);

    expect(mocks.emailService.sendIpoReminderEmail).not.toHaveBeenCalled();
  });

  it('sends a reminder and marks it sent for each pending IPO', async () => {
    const mocks = makeMocks();
    mocks.ipoWatchRepo.findAllWithPendingReminders.mockResolvedValue([
      { _id: 'ipo1', userId: 'u1', name: 'Alpha Corp', symbol: 'AAA', expectedDate: '2026-09-01', priceRange: '100-110' },
    ]);
    mocks.userRepo.findByPk.mockResolvedValue(USER);

    await runIpoReminderJob(mocks.ipoWatchRepo, mocks.userRepo, mocks.emailService);

    expect(mocks.emailService.sendIpoReminderEmail).toHaveBeenCalledWith(USER, {
      name: 'Alpha Corp', symbol: 'AAA', expectedDate: '2026-09-01', priceRange: '100-110',
    });
    expect(mocks.ipoWatchRepo.markReminderSent).toHaveBeenCalledWith('ipo1');
  });

  it('does NOT mark the reminder sent when the email fails to actually send — must retry next run', async () => {
    const mocks = makeMocks();
    mocks.emailService.sendIpoReminderEmail.mockResolvedValue(false);
    mocks.ipoWatchRepo.findAllWithPendingReminders.mockResolvedValue([
      { _id: 'ipo1', userId: 'u1', name: 'Alpha Corp', symbol: 'AAA', expectedDate: '2026-09-01', priceRange: '100-110' },
    ]);
    mocks.userRepo.findByPk.mockResolvedValue(USER);

    await runIpoReminderJob(mocks.ipoWatchRepo, mocks.userRepo, mocks.emailService);

    expect(mocks.emailService.sendIpoReminderEmail).toHaveBeenCalled();
    expect(mocks.ipoWatchRepo.markReminderSent).not.toHaveBeenCalled();
  });

  it('skips silently when the tracking user no longer exists', async () => {
    const mocks = makeMocks();
    mocks.ipoWatchRepo.findAllWithPendingReminders.mockResolvedValue([
      { _id: 'ipo1', userId: 'gone', name: 'Alpha Corp' },
    ]);
    mocks.userRepo.findByPk.mockResolvedValue(null);

    await runIpoReminderJob(mocks.ipoWatchRepo, mocks.userRepo, mocks.emailService);

    expect(mocks.emailService.sendIpoReminderEmail).not.toHaveBeenCalled();
    expect(mocks.ipoWatchRepo.markReminderSent).not.toHaveBeenCalled();
  });

  it('is best-effort — one item\'s failure does not block the rest', async () => {
    const mocks = makeMocks();
    mocks.ipoWatchRepo.findAllWithPendingReminders.mockResolvedValue([
      { _id: 'ipo1', userId: 'bad', name: 'Broken' },
      { _id: 'ipo2', userId: 'u1', name: 'Alpha Corp' },
    ]);
    mocks.userRepo.findByPk
      .mockRejectedValueOnce(new Error('db error'))
      .mockResolvedValueOnce(USER);

    await expect(runIpoReminderJob(mocks.ipoWatchRepo, mocks.userRepo, mocks.emailService)).resolves.toBeUndefined();
    expect(mocks.emailService.sendIpoReminderEmail).toHaveBeenCalledTimes(1);
    expect(mocks.ipoWatchRepo.markReminderSent).toHaveBeenCalledWith('ipo2');
  });
});
