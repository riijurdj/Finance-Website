const { RuleService } = require('../services/rule.service');

function makeMocks() {
  return {
    ruleRepo: {
      findAllForUser: jest.fn(),
      create: jest.fn(),
      updateById: jest.fn(),
      deleteById: jest.fn(),
    },
  };
}

describe('RuleService.addRule', () => {
  it('defaults enabled to true and thenTag to null when omitted', async () => {
    const mocks = makeMocks();
    mocks.ruleRepo.create.mockResolvedValue({ _id: 'r1' });

    const service = new RuleService(mocks.ruleRepo);
    await service.addRule('u1', { whenText: 'Swiggy', thenCategory: 'Food & Dining' });

    expect(mocks.ruleRepo.create).toHaveBeenCalledWith('u1', {
      whenText: 'Swiggy', thenCategory: 'Food & Dining', thenTag: null, enabled: true,
    });
  });

  it('respects an explicit enabled: false', async () => {
    const mocks = makeMocks();
    mocks.ruleRepo.create.mockResolvedValue({ _id: 'r1' });

    const service = new RuleService(mocks.ruleRepo);
    await service.addRule('u1', { whenText: 'Swiggy', thenCategory: 'Food & Dining', enabled: false });

    expect(mocks.ruleRepo.create).toHaveBeenCalledWith('u1', expect.objectContaining({ enabled: false }));
  });
});

describe('RuleService.updateRule', () => {
  it('only forwards fields present in the update', async () => {
    const mocks = makeMocks();
    mocks.ruleRepo.updateById.mockResolvedValue({ _id: 'r1', enabled: false });

    const service = new RuleService(mocks.ruleRepo);
    await service.updateRule('u1', 'r1', { enabled: false });

    expect(mocks.ruleRepo.updateById).toHaveBeenCalledWith('u1', 'r1', { enabled: false });
  });

  it('throws NotFoundError when the rule does not belong to this user', async () => {
    const mocks = makeMocks();
    mocks.ruleRepo.updateById.mockResolvedValue(null);

    const service = new RuleService(mocks.ruleRepo);
    await expect(service.updateRule('u1', 'r1', { enabled: false })).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('RuleService.deleteRule', () => {
  it('throws NotFoundError when nothing was deleted', async () => {
    const mocks = makeMocks();
    mocks.ruleRepo.deleteById.mockResolvedValue(false);

    const service = new RuleService(mocks.ruleRepo);
    await expect(service.deleteRule('u1', 'r1')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
