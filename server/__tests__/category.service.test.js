const { CategoryService } = require('../services/category.service');
const { EXPENSE_CATEGORIES } = require('../config/constants');

function makeMocks() {
  return {
    categoryRepo: {
      findAllForUser: jest.fn(),
      create: jest.fn(),
      findByName: jest.fn(),
      deleteById: jest.fn(),
    },
  };
}

describe('CategoryService.getCategories', () => {
  it('returns built-in categories alongside the user\'s custom ones', async () => {
    const mocks = makeMocks();
    mocks.categoryRepo.findAllForUser.mockResolvedValue([{ _id: 'c1', name: 'Pet Care' }]);

    const service = new CategoryService(mocks.categoryRepo);
    const result = await service.getCategories('u1');

    expect(result.builtIn).toEqual(EXPENSE_CATEGORIES);
    expect(result.custom).toEqual([{ _id: 'c1', name: 'Pet Care' }]);
  });
});

describe('CategoryService.getAllCategoryNames', () => {
  it('flattens built-in + custom into one array', async () => {
    const mocks = makeMocks();
    mocks.categoryRepo.findAllForUser.mockResolvedValue([{ name: 'Pet Care' }]);

    const service = new CategoryService(mocks.categoryRepo);
    const names = await service.getAllCategoryNames('u1');

    expect(names).toEqual([...EXPENSE_CATEGORIES, 'Pet Care']);
  });

  it('returns just the built-in list without hitting the repo when userId is falsy', async () => {
    const mocks = makeMocks();
    const service = new CategoryService(mocks.categoryRepo);

    const names = await service.getAllCategoryNames(undefined);

    expect(names).toEqual(EXPENSE_CATEGORIES);
    expect(mocks.categoryRepo.findAllForUser).not.toHaveBeenCalled();
  });
});

describe('CategoryService.isValidCategory', () => {
  it('accepts a built-in category', async () => {
    const mocks = makeMocks();
    mocks.categoryRepo.findAllForUser.mockResolvedValue([]);
    const service = new CategoryService(mocks.categoryRepo);

    expect(await service.isValidCategory('u1', 'Groceries')).toBe(true);
  });

  it('accepts a custom category case-insensitively', async () => {
    const mocks = makeMocks();
    mocks.categoryRepo.findAllForUser.mockResolvedValue([{ name: 'Pet Care' }]);
    const service = new CategoryService(mocks.categoryRepo);

    expect(await service.isValidCategory('u1', 'pet care')).toBe(true);
  });

  it('rejects a name that matches neither built-in nor custom categories', async () => {
    const mocks = makeMocks();
    mocks.categoryRepo.findAllForUser.mockResolvedValue([]);
    const service = new CategoryService(mocks.categoryRepo);

    expect(await service.isValidCategory('u1', 'Not A Category')).toBe(false);
  });

  it('rejects an empty/undefined name without hitting the repo', async () => {
    const mocks = makeMocks();
    const service = new CategoryService(mocks.categoryRepo);

    expect(await service.isValidCategory('u1', '')).toBe(false);
    expect(await service.isValidCategory('u1', undefined)).toBe(false);
  });
});

describe('CategoryService.createCategory', () => {
  it('trims the name before creating', async () => {
    const mocks = makeMocks();
    mocks.categoryRepo.create.mockResolvedValue({ _id: 'c1', name: 'Pet Care' });

    const service = new CategoryService(mocks.categoryRepo);
    await service.createCategory('u1', '  Pet Care  ');

    expect(mocks.categoryRepo.create).toHaveBeenCalledWith('u1', { name: 'Pet Care' });
  });

  it('rejects a name that duplicates a built-in category, case-insensitively', async () => {
    const mocks = makeMocks();
    const service = new CategoryService(mocks.categoryRepo);

    await expect(service.createCategory('u1', 'groceries')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mocks.categoryRepo.create).not.toHaveBeenCalled();
  });

  it('returns the existing custom category on a case-insensitive duplicate instead of throwing', async () => {
    const mocks = makeMocks();
    const dupError = new Error('E11000 duplicate key');
    dupError.code = 11000;
    mocks.categoryRepo.create.mockRejectedValue(dupError);
    mocks.categoryRepo.findByName.mockResolvedValue({ _id: 'c1', name: 'Pet Care' });

    const service = new CategoryService(mocks.categoryRepo);
    const result = await service.createCategory('u1', 'pet care');

    expect(result).toEqual({ _id: 'c1', name: 'Pet Care' });
  });

  it('re-throws a non-duplicate-key error', async () => {
    const mocks = makeMocks();
    mocks.categoryRepo.create.mockRejectedValue(new Error('connection reset'));

    const service = new CategoryService(mocks.categoryRepo);
    await expect(service.createCategory('u1', 'Pet Care')).rejects.toThrow('connection reset');
  });
});

describe('CategoryService.deleteCategory', () => {
  it('throws NotFoundError when the category does not belong to this user', async () => {
    const mocks = makeMocks();
    mocks.categoryRepo.deleteById.mockResolvedValue(false);

    const service = new CategoryService(mocks.categoryRepo);
    await expect(service.deleteCategory('u1', 'c1')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
