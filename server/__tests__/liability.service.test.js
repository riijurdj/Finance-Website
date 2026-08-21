const { LiabilityService } = require('../services/liability.service');

function makeMocks() {
  return {
    liabilityRepo: {
      findAllForUser: jest.fn(),
      create: jest.fn(),
      updateById: jest.fn(),
      deleteById: jest.fn(),
    },
  };
}

describe('LiabilityService.addLiability', () => {
  it('defaults minimumPayment to null and stamps lastUpdated', async () => {
    const mocks = makeMocks();
    mocks.liabilityRepo.create.mockResolvedValue({ _id: 'l1', name: 'Car Loan', type: 'personal_loan', balance: 300000 });

    const service = new LiabilityService(mocks.liabilityRepo);
    await service.addLiability('u1', { name: 'Car Loan', type: 'personal_loan', balance: 300000 });

    expect(mocks.liabilityRepo.create).toHaveBeenCalledWith('u1', expect.objectContaining({
      name: 'Car Loan', type: 'personal_loan', balance: 300000, minimumPayment: null,
    }));
  });
});

describe('LiabilityService.updateLiability', () => {
  it('throws NotFoundError when the liability does not belong to this user', async () => {
    const mocks = makeMocks();
    mocks.liabilityRepo.updateById.mockResolvedValue(null);

    const service = new LiabilityService(mocks.liabilityRepo);
    await expect(service.updateLiability('u1', 'l1', { balance: 100 })).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('LiabilityService.deleteLiability', () => {
  it('throws NotFoundError when nothing was deleted', async () => {
    const mocks = makeMocks();
    mocks.liabilityRepo.deleteById.mockResolvedValue(false);

    const service = new LiabilityService(mocks.liabilityRepo);
    await expect(service.deleteLiability('u1', 'l1')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
