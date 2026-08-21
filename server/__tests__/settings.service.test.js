const bcrypt = require('bcryptjs');
const { SettingsService } = require('../services/settings.service');

function makeMocks() {
  return {
    userRepo: {
      findByPk: jest.fn(),
      updateProfile: jest.fn(),
      updatePasswordHash: jest.fn().mockResolvedValue(true),
      invalidateRefreshToken: jest.fn().mockResolvedValue(true),
      deleteAccount: jest.fn().mockResolvedValue(true),
    },
    holdingRepo: { findAllForUser: jest.fn(), deleteAllForUser: jest.fn().mockResolvedValue(true) },
    transactionRepo: { findAllForUser: jest.fn(), deleteAllForUser: jest.fn().mockResolvedValue(true) },
    budgetRepo: { findAllForUser: jest.fn(), deleteAllForUser: jest.fn().mockResolvedValue(true) },
    watchlistRepo: { findByUser: jest.fn(), deleteForUser: jest.fn().mockResolvedValue(true) },
    eventBus: { emit: jest.fn() },
    accountRepo: { findAllForUser: jest.fn().mockResolvedValue([]), deleteAllForUser: jest.fn().mockResolvedValue(true) },
    liabilityRepo: { findAllForUser: jest.fn().mockResolvedValue([]), deleteAllForUser: jest.fn().mockResolvedValue(true) },
    goalRepo: { findAllForUser: jest.fn().mockResolvedValue([]), deleteAllForUser: jest.fn().mockResolvedValue(true) },
    gmailConnectionRepo: { deleteForUser: jest.fn().mockResolvedValue(true) },
    candidateRepo: { deleteAllForUser: jest.fn().mockResolvedValue(true) },
    snapshotRepo: { deleteAllForUser: jest.fn().mockResolvedValue(true) },
    auditLogRepo: { deleteAllForUser: jest.fn().mockResolvedValue(true) },
    tagRepo: { findAllForUser: jest.fn().mockResolvedValue([]), deleteAllForUser: jest.fn().mockResolvedValue(true) },
    ruleRepo: { findAllForUser: jest.fn().mockResolvedValue([]), deleteAllForUser: jest.fn().mockResolvedValue(true) },
    documentRepo: { findAllForUser: jest.fn().mockResolvedValue([]) },
    documentService: { deleteAllForUser: jest.fn().mockResolvedValue(true) },
    recurringItemRepo: { findAllForUserUnfiltered: jest.fn().mockResolvedValue([]), deleteAllForUser: jest.fn().mockResolvedValue(true) },
    dismissedRepo: { deleteAllForUser: jest.fn().mockResolvedValue(true) },
    categoryRepo: { findAllForUser: jest.fn().mockResolvedValue([]), deleteAllForUser: jest.fn().mockResolvedValue(true) },
    ipoWatchRepo: { findAllForUser: jest.fn().mockResolvedValue([]), deleteAllForUser: jest.fn().mockResolvedValue(true) },
  };
}

function makeService(mocks) {
  return new SettingsService(
    mocks.userRepo, mocks.holdingRepo, mocks.transactionRepo, mocks.budgetRepo, mocks.watchlistRepo,
    mocks.eventBus, mocks.accountRepo, mocks.liabilityRepo, mocks.goalRepo,
    mocks.gmailConnectionRepo, mocks.candidateRepo, mocks.snapshotRepo, mocks.auditLogRepo,
    mocks.tagRepo, mocks.ruleRepo, mocks.documentRepo, mocks.documentService,
    mocks.recurringItemRepo, mocks.dismissedRepo, mocks.categoryRepo, mocks.ipoWatchRepo
  );
}

describe('SettingsService.updateProfile', () => {
  it('only forwards the fields actually present in the update', async () => {
    const mocks = makeMocks();
    mocks.userRepo.updateProfile.mockResolvedValue({ _id: 'u1', name: 'New Name', riskAppetite: 'aggressive', passwordHash: 'x' });

    const service = makeService(mocks);
    const result = await service.updateProfile('u1', { name: 'New Name' });

    expect(mocks.userRepo.updateProfile).toHaveBeenCalledWith('u1', { name: 'New Name' });
    expect(result.passwordHash).toBeUndefined(); // toSafeUser strips it
  });

  it('forwards selectedPeriod alongside name/riskAppetite without resetting the others', async () => {
    const mocks = makeMocks();
    mocks.userRepo.updateProfile.mockResolvedValue({ _id: 'u1', selectedPeriod: 'this-month' });

    const service = makeService(mocks);
    await service.updateProfile('u1', { selectedPeriod: 'this-month' });

    expect(mocks.userRepo.updateProfile).toHaveBeenCalledWith('u1', { selectedPeriod: 'this-month' });
  });

  it('forwards aiAutoConfirm, including an explicit false (not just truthy values)', async () => {
    const mocks = makeMocks();
    mocks.userRepo.updateProfile.mockResolvedValue({ _id: 'u1', aiAutoConfirm: false });

    const service = makeService(mocks);
    await service.updateProfile('u1', { aiAutoConfirm: false });

    expect(mocks.userRepo.updateProfile).toHaveBeenCalledWith('u1', { aiAutoConfirm: false });
  });
});

describe('SettingsService.changePassword', () => {
  it('rejects with the correct error for a Google-only account (no password)', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue({ _id: 'u1', passwordHash: null });

    const service = makeService(mocks);
    await expect(service.changePassword('u1', 'anything', 'NewPass1!')).rejects.toMatchObject({ code: 'AUTH_ERROR' });
    expect(mocks.userRepo.updatePasswordHash).not.toHaveBeenCalled();
  });

  it('rejects an incorrect current password', async () => {
    const mocks = makeMocks();
    const realHash = await bcrypt.hash('CorrectPass1!', 4);
    mocks.userRepo.findByPk.mockResolvedValue({ _id: 'u1', passwordHash: realHash });

    const service = makeService(mocks);
    await expect(service.changePassword('u1', 'WrongPass1!', 'NewPass1!')).rejects.toMatchObject({ code: 'AUTH_ERROR' });
    expect(mocks.userRepo.updatePasswordHash).not.toHaveBeenCalled();
  });

  it('updates the hash and invalidates the session on success', async () => {
    const mocks = makeMocks();
    const realHash = await bcrypt.hash('CorrectPass1!', 4);
    mocks.userRepo.findByPk.mockResolvedValue({ _id: 'u1', passwordHash: realHash });

    const service = makeService(mocks);
    await service.changePassword('u1', 'CorrectPass1!', 'NewPass1!');

    expect(mocks.userRepo.updatePasswordHash).toHaveBeenCalledWith('u1', expect.any(String));
    expect(mocks.userRepo.invalidateRefreshToken).toHaveBeenCalledWith('u1');
  });
});

describe('SettingsService.exportData', () => {
  it('aggregates profile, holdings, transactions, budgets, and watchlist stocks', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue({ _id: 'u1', name: 'Riiju', passwordHash: 'x', refreshTokenHash: 'y' });
    mocks.holdingRepo.findAllForUser.mockResolvedValue([{ ticker: 'A.NS' }]);
    mocks.transactionRepo.findAllForUser.mockResolvedValue([{ description: 'x' }]);
    mocks.budgetRepo.findAllForUser.mockResolvedValue([{ year: 2026, month: 8 }]);
    mocks.watchlistRepo.findByUser.mockResolvedValue({ stocks: [{ ticker: 'B.NS' }] });
    mocks.accountRepo.findAllForUser.mockResolvedValue([{ name: 'HDFC Savings' }]);
    mocks.liabilityRepo.findAllForUser.mockResolvedValue([{ name: 'Credit Card' }]);
    mocks.goalRepo.findAllForUser.mockResolvedValue([{ name: 'Emergency Fund' }]);
    mocks.tagRepo.findAllForUser.mockResolvedValue([{ name: 'takeout' }]);
    mocks.ruleRepo.findAllForUser.mockResolvedValue([{ whenText: 'Swiggy', thenCategory: 'Food & Dining' }]);
    mocks.documentRepo.findAllForUser.mockResolvedValue([
      { filename: 'statement.pdf', mimeType: 'application/pdf', size: 1024, gridFsFileId: 'g1', status: 'stored' },
    ]);
    mocks.recurringItemRepo.findAllForUserUnfiltered.mockResolvedValue([
      { name: 'Rent', isSubscription: false },
      { name: 'Netflix', isSubscription: true },
    ]);
    mocks.categoryRepo.findAllForUser.mockResolvedValue([{ name: 'Pet Care' }]);

    const service = makeService(mocks);
    const result = await service.exportData('u1');

    expect(result.holdings).toEqual([{ ticker: 'A.NS' }]);
    expect(result.watchlist).toEqual([{ ticker: 'B.NS' }]);
    expect(result.accounts).toEqual([{ name: 'HDFC Savings' }]);
    expect(result.liabilities).toEqual([{ name: 'Credit Card' }]);
    expect(result.goals).toEqual([{ name: 'Emergency Fund' }]);
    expect(result.tags).toEqual([{ name: 'takeout' }]);
    expect(result.rules).toEqual([{ whenText: 'Swiggy', thenCategory: 'Food & Dining' }]);
    expect(result.documents).toEqual([{ filename: 'statement.pdf', mimeType: 'application/pdf', size: 1024, status: 'stored' }]);
    expect(result.documents[0].gridFsFileId).toBeUndefined(); // internal storage ref, never exported
    expect(result.recurring).toEqual([{ name: 'Rent', isSubscription: false }]);
    expect(result.subscriptions).toEqual([{ name: 'Netflix', isSubscription: true }]);
    expect(result.categories).toEqual([{ name: 'Pet Care' }]);
    expect(result.profile.passwordHash).toBeUndefined(); // never exported
    expect(result.profile.refreshTokenHash).toBeUndefined();
  });

  it('returns an empty watchlist array when the user has none', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue({ _id: 'u1', name: 'Riiju' });
    mocks.holdingRepo.findAllForUser.mockResolvedValue([]);
    mocks.transactionRepo.findAllForUser.mockResolvedValue([]);
    mocks.budgetRepo.findAllForUser.mockResolvedValue([]);
    mocks.watchlistRepo.findByUser.mockResolvedValue(null);

    const service = makeService(mocks);
    const result = await service.exportData('u1');

    expect(result.watchlist).toEqual([]);
  });
});

describe('SettingsService.deleteAccount', () => {
  it('requires a password for an account that has one', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue({ _id: 'u1', passwordHash: 'x' });

    const service = makeService(mocks);
    await expect(service.deleteAccount('u1', undefined)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mocks.userRepo.deleteAccount).not.toHaveBeenCalled();
  });

  it('rejects an incorrect password', async () => {
    const mocks = makeMocks();
    const realHash = await bcrypt.hash('CorrectPass1!', 4);
    mocks.userRepo.findByPk.mockResolvedValue({ _id: 'u1', passwordHash: realHash });

    const service = makeService(mocks);
    await expect(service.deleteAccount('u1', 'WrongPass1!')).rejects.toMatchObject({ code: 'AUTH_ERROR' });
  });

  it('deletes the account and cascades to all related data on success', async () => {
    const mocks = makeMocks();
    const realHash = await bcrypt.hash('CorrectPass1!', 4);
    mocks.userRepo.findByPk.mockResolvedValue({ _id: 'u1', passwordHash: realHash });

    const service = makeService(mocks);
    await service.deleteAccount('u1', 'CorrectPass1!');

    expect(mocks.holdingRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.transactionRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.budgetRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.watchlistRepo.deleteForUser).toHaveBeenCalledWith('u1');
    expect(mocks.accountRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.liabilityRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.goalRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.gmailConnectionRepo.deleteForUser).toHaveBeenCalledWith('u1');
    expect(mocks.candidateRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.snapshotRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.auditLogRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.tagRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.ruleRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.documentService.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.recurringItemRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.dismissedRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.categoryRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.userRepo.deleteAccount).toHaveBeenCalledWith('u1');
    expect(mocks.eventBus.emit).toHaveBeenCalledWith('user.deleted', { userId: 'u1' });
  });

  it('skips the password check for a Google-only account', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue({ _id: 'u1', passwordHash: null });

    const service = makeService(mocks);
    await service.deleteAccount('u1', undefined);

    expect(mocks.userRepo.deleteAccount).toHaveBeenCalledWith('u1');
  });
});

describe('SettingsService.wipeData', () => {
  it('requires a password for an account that has one', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue({ _id: 'u1', passwordHash: 'x' });

    const service = makeService(mocks);
    await expect(service.wipeData('u1', undefined)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mocks.holdingRepo.deleteAllForUser).not.toHaveBeenCalled();
  });

  it('rejects an incorrect password', async () => {
    const mocks = makeMocks();
    const realHash = await bcrypt.hash('CorrectPass1!', 4);
    mocks.userRepo.findByPk.mockResolvedValue({ _id: 'u1', passwordHash: realHash });

    const service = makeService(mocks);
    await expect(service.wipeData('u1', 'WrongPass1!')).rejects.toMatchObject({ code: 'AUTH_ERROR' });
  });

  it('cascades to all related data but leaves the User document alone', async () => {
    const mocks = makeMocks();
    const realHash = await bcrypt.hash('CorrectPass1!', 4);
    mocks.userRepo.findByPk.mockResolvedValue({ _id: 'u1', passwordHash: realHash });

    const service = makeService(mocks);
    await service.wipeData('u1', 'CorrectPass1!');

    expect(mocks.holdingRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.transactionRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.budgetRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.watchlistRepo.deleteForUser).toHaveBeenCalledWith('u1');
    expect(mocks.accountRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.liabilityRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.goalRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.gmailConnectionRepo.deleteForUser).toHaveBeenCalledWith('u1');
    expect(mocks.candidateRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.snapshotRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.auditLogRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.tagRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.ruleRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.documentService.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.recurringItemRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.dismissedRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    expect(mocks.categoryRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
    // The account itself is never touched — that's the whole point of "wipe
    // data, keep account" vs. deleteAccount.
    expect(mocks.userRepo.deleteAccount).not.toHaveBeenCalled();
    expect(mocks.eventBus.emit).toHaveBeenCalledWith('user.dataWiped', { userId: 'u1' });
  });

  it('skips the password check for a Google-only account', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue({ _id: 'u1', passwordHash: null });

    const service = makeService(mocks);
    await service.wipeData('u1', undefined);

    expect(mocks.holdingRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
  });
});
