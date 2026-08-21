const { AIUsageService } = require('../services/aiUsage.service');

describe('AIUsageService.checkAndIncrement', () => {
  it('returns the incremented count when under the daily limit', async () => {
    const aiUsageRepo = { incrementAndGet: jest.fn().mockResolvedValue(5) };
    const service = new AIUsageService(aiUsageRepo);

    const count = await service.checkAndIncrement('user1');

    expect(count).toBe(5);
    expect(aiUsageRepo.incrementAndGet).toHaveBeenCalledWith('user1', expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/));
  });

  it('throws RateLimitError once the count exceeds 30/day', async () => {
    const aiUsageRepo = { incrementAndGet: jest.fn().mockResolvedValue(31) };
    const service = new AIUsageService(aiUsageRepo);

    await expect(service.checkAndIncrement('user1')).rejects.toMatchObject({
      code: 'TOO_MANY_REQUESTS',
      statusCode: 429,
    });
  });

  it('allows exactly the 30th call through', async () => {
    const aiUsageRepo = { incrementAndGet: jest.fn().mockResolvedValue(30) };
    const service = new AIUsageService(aiUsageRepo);

    await expect(service.checkAndIncrement('user1')).resolves.toBe(30);
  });
});
