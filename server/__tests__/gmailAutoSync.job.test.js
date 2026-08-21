const { runGmailAutoSyncJob } = require('../jobs/gmailAutoSync.job');

function makeMocks() {
  return {
    gmailConnectionRepo: { findAllConnected: jest.fn() },
    inboxService: { syncGmail: jest.fn() },
  };
}

describe('runGmailAutoSyncJob', () => {
  it('does nothing when no users have Gmail connected', async () => {
    const mocks = makeMocks();
    mocks.gmailConnectionRepo.findAllConnected.mockResolvedValue([]);

    await runGmailAutoSyncJob(mocks.gmailConnectionRepo, mocks.inboxService);

    expect(mocks.inboxService.syncGmail).not.toHaveBeenCalled();
  });

  it('calls syncGmail for every connected user', async () => {
    const mocks = makeMocks();
    mocks.gmailConnectionRepo.findAllConnected.mockResolvedValue([
      { userId: 'u1' }, { userId: 'u2' }, { userId: 'u3' },
    ]);
    mocks.inboxService.syncGmail.mockResolvedValue({ scanned: 5, created: 1, duplicate: 0, alreadySeen: 3, unparseable: 1 });

    await runGmailAutoSyncJob(mocks.gmailConnectionRepo, mocks.inboxService);

    expect(mocks.inboxService.syncGmail).toHaveBeenCalledTimes(3);
    expect(mocks.inboxService.syncGmail).toHaveBeenCalledWith('u1');
    expect(mocks.inboxService.syncGmail).toHaveBeenCalledWith('u2');
    expect(mocks.inboxService.syncGmail).toHaveBeenCalledWith('u3');
  });

  it('is best-effort — one user\'s sync failure does not block the rest', async () => {
    const mocks = makeMocks();
    mocks.gmailConnectionRepo.findAllConnected.mockResolvedValue([
      { userId: 'u1' }, { userId: 'u2' }, { userId: 'u3' },
    ]);
    mocks.inboxService.syncGmail
      .mockResolvedValueOnce({ scanned: 1, created: 1, duplicate: 0, alreadySeen: 0, unparseable: 0 })
      .mockRejectedValueOnce(new Error('token expired'))
      .mockResolvedValueOnce({ scanned: 2, created: 0, duplicate: 1, alreadySeen: 1, unparseable: 0 });

    await expect(runGmailAutoSyncJob(mocks.gmailConnectionRepo, mocks.inboxService)).resolves.toBeUndefined();
    expect(mocks.inboxService.syncGmail).toHaveBeenCalledTimes(3);
  });
});
