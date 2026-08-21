const { FeatureFlagService } = require('../services/featureFlag.service');

function makeMocks() {
  return { featureFlagRepo: { findByKey: jest.fn(), findAll: jest.fn(), upsert: jest.fn() } };
}

describe('FeatureFlagService.isEnabled', () => {
  it('returns the flag\'s actual enabled value when a row exists', async () => {
    const mocks = makeMocks();
    mocks.featureFlagRepo.findByKey.mockResolvedValue({ key: 'x', enabled: false });
    const service = new FeatureFlagService(mocks.featureFlagRepo);

    expect(await service.isEnabled('x', true)).toBe(false); // real value wins over the default
  });

  it('falls back to the caller-supplied default when no row exists — fail-closed example', async () => {
    const mocks = makeMocks();
    mocks.featureFlagRepo.findByKey.mockResolvedValue(null);
    const service = new FeatureFlagService(mocks.featureFlagRepo);

    expect(await service.isEnabled('brand_new_flag')).toBe(false); // default param is false
  });

  it('falls back to the caller-supplied default when no row exists — fail-open example (kill switch)', async () => {
    const mocks = makeMocks();
    mocks.featureFlagRepo.findByKey.mockResolvedValue(null);
    const service = new FeatureFlagService(mocks.featureFlagRepo);

    expect(await service.isEnabled('ai_actions_enabled', true)).toBe(true);
  });
});

describe('FeatureFlagService.setFlag', () => {
  it('delegates to the repository\'s upsert', async () => {
    const mocks = makeMocks();
    mocks.featureFlagRepo.upsert.mockResolvedValue({ key: 'x', enabled: true, description: 'desc' });
    const service = new FeatureFlagService(mocks.featureFlagRepo);

    await service.setFlag('x', true, 'desc');
    expect(mocks.featureFlagRepo.upsert).toHaveBeenCalledWith('x', { enabled: true, description: 'desc' });
  });
});
