const { TagService } = require('../services/tag.service');

function makeMocks() {
  return {
    tagRepo: {
      findAllForUser: jest.fn(),
      create: jest.fn(),
      findByName: jest.fn(),
      deleteById: jest.fn(),
    },
  };
}

describe('TagService.createTag', () => {
  it('trims the name before creating', async () => {
    const mocks = makeMocks();
    mocks.tagRepo.create.mockResolvedValue({ _id: 't1', name: 'takeout' });

    const service = new TagService(mocks.tagRepo);
    await service.createTag('u1', '  takeout  ');

    expect(mocks.tagRepo.create).toHaveBeenCalledWith('u1', { name: 'takeout' });
  });

  it('returns the existing tag on a case-insensitive duplicate instead of throwing', async () => {
    const mocks = makeMocks();
    const dupError = new Error('E11000 duplicate key');
    dupError.code = 11000;
    mocks.tagRepo.create.mockRejectedValue(dupError);
    mocks.tagRepo.findByName.mockResolvedValue({ _id: 't1', name: 'Takeout' });

    const service = new TagService(mocks.tagRepo);
    const result = await service.createTag('u1', 'takeout');

    expect(result).toEqual({ _id: 't1', name: 'Takeout' });
  });

  it('re-throws a non-duplicate-key error', async () => {
    const mocks = makeMocks();
    mocks.tagRepo.create.mockRejectedValue(new Error('connection reset'));

    const service = new TagService(mocks.tagRepo);
    await expect(service.createTag('u1', 'takeout')).rejects.toThrow('connection reset');
  });
});

describe('TagService.deleteTag', () => {
  it('throws NotFoundError when the tag does not belong to this user', async () => {
    const mocks = makeMocks();
    mocks.tagRepo.deleteById.mockResolvedValue(false);

    const service = new TagService(mocks.tagRepo);
    await expect(service.deleteTag('u1', 't1')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
