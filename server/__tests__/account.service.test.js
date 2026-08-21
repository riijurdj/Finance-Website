const { AccountService } = require('../services/account.service');

function makeMocks() {
  return {
    accountRepo: {
      findAllForUser: jest.fn(),
      create: jest.fn(),
      updateById: jest.fn(),
      deleteById: jest.fn(),
    },
  };
}

describe('AccountService.addAccount', () => {
  it('defaults institution to null and stamps lastUpdated', async () => {
    const mocks = makeMocks();
    mocks.accountRepo.create.mockResolvedValue({ _id: 'a1', name: 'Cash Wallet', type: 'cash', balance: 5000 });

    const service = new AccountService(mocks.accountRepo);
    await service.addAccount('u1', { name: 'Cash Wallet', type: 'cash', balance: 5000 });

    expect(mocks.accountRepo.create).toHaveBeenCalledWith('u1', expect.objectContaining({
      name: 'Cash Wallet', type: 'cash', balance: 5000, institution: null,
    }));
    expect(mocks.accountRepo.create.mock.calls[0][1].lastUpdated).toBeInstanceOf(Date);
  });
});

describe('AccountService.updateAccount', () => {
  it('refreshes lastUpdated only when balance actually changes', async () => {
    const mocks = makeMocks();
    mocks.accountRepo.updateById.mockResolvedValue({ _id: 'a1', name: 'New Name' });

    const service = new AccountService(mocks.accountRepo);
    await service.updateAccount('u1', 'a1', { name: 'New Name' });

    expect(mocks.accountRepo.updateById).toHaveBeenCalledWith('u1', 'a1', { name: 'New Name' });
  });

  it('throws NotFoundError when the account does not belong to this user', async () => {
    const mocks = makeMocks();
    mocks.accountRepo.updateById.mockResolvedValue(null);

    const service = new AccountService(mocks.accountRepo);
    await expect(service.updateAccount('u1', 'a1', { balance: 100 })).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('AccountService.deleteAccount', () => {
  it('throws NotFoundError when nothing was deleted', async () => {
    const mocks = makeMocks();
    mocks.accountRepo.deleteById.mockResolvedValue(false);

    const service = new AccountService(mocks.accountRepo);
    await expect(service.deleteAccount('u1', 'a1')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
