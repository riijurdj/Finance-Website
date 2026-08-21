const { IpoService } = require('../services/ipo.service');

function makeMocks() {
  return {
    ipoCalendarCacheRepo: { findLatest: jest.fn(), replace: jest.fn().mockResolvedValue(undefined) },
    ipoWatchRepo: { findExisting: jest.fn().mockResolvedValue(null), create: jest.fn(), findAllForUser: jest.fn(), deleteById: jest.fn() },
    finnhubAdapter: { getIpoCalendar: jest.fn() },
    featureFlagService: { isEnabled: jest.fn().mockResolvedValue(true) },
  };
}

function makeService(mocks) {
  return new IpoService(mocks.ipoCalendarCacheRepo, mocks.ipoWatchRepo, mocks.finnhubAdapter, mocks.featureFlagService);
}

const SAMPLE_IPOS = [
  { symbol: 'AAA', name: 'Alpha Corp', exchange: 'NSE', date: futureDate(10), priceRange: '100-110', numberOfShares: 1000, status: 'expected' },
  { symbol: 'BBB', name: 'Beta Industries', exchange: 'BSE', date: futureDate(60), priceRange: '200-220', numberOfShares: 2000, status: 'expected' },
  { symbol: null, name: 'Gamma Holdings', exchange: null, date: futureDate(300), priceRange: null, numberOfShares: null, status: null },
  { symbol: 'DDD', name: 'Already Listed', exchange: 'NSE', date: pastDate(10), priceRange: null, numberOfShares: null, status: 'priced' },
];

function futureDate(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
function pastDate(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

describe('IpoService — feature flag gate (fail-closed)', () => {
  it('every method rejects with ServiceUnavailableError when the flag is disabled', async () => {
    const mocks = makeMocks();
    mocks.featureFlagService.isEnabled.mockResolvedValue(false);
    const service = makeService(mocks);

    await expect(service.getUpcoming('1m')).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
    await expect(service.search('alpha')).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
    await expect(service.watch('u1', { name: 'Alpha Corp' })).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
    expect(mocks.featureFlagService.isEnabled).toHaveBeenCalledWith('ipo_tracker_enabled', false);
  });
});

describe('IpoService.getUpcoming', () => {
  it('rejects an invalid window', async () => {
    const mocks = makeMocks();
    const service = makeService(mocks);
    await expect(service.getUpcoming('2y')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('fetches and caches a fresh calendar pull when nothing is cached yet', async () => {
    const mocks = makeMocks();
    mocks.ipoCalendarCacheRepo.findLatest.mockResolvedValue(null);
    mocks.finnhubAdapter.getIpoCalendar.mockResolvedValue(SAMPLE_IPOS);
    const service = makeService(mocks);

    await service.getUpcoming('1m');

    expect(mocks.finnhubAdapter.getIpoCalendar).toHaveBeenCalledTimes(1);
    expect(mocks.ipoCalendarCacheRepo.replace).toHaveBeenCalledWith(SAMPLE_IPOS);
  });

  it('reuses the cached calendar without calling Finnhub again', async () => {
    const mocks = makeMocks();
    mocks.ipoCalendarCacheRepo.findLatest.mockResolvedValue(SAMPLE_IPOS);
    const service = makeService(mocks);

    await service.getUpcoming('1m');

    expect(mocks.finnhubAdapter.getIpoCalendar).not.toHaveBeenCalled();
  });

  it('filters to only future IPOs within the requested window, excluding past ones', async () => {
    const mocks = makeMocks();
    mocks.ipoCalendarCacheRepo.findLatest.mockResolvedValue(SAMPLE_IPOS);
    const service = makeService(mocks);

    const result = await service.getUpcoming('1m'); // 30 days
    expect(result.map((r) => r.name)).toEqual(['Alpha Corp']); // Beta is 60d out, Gamma 400d out, Already Listed is past
  });

  it('a wider window includes more results, sorted soonest first', async () => {
    const mocks = makeMocks();
    mocks.ipoCalendarCacheRepo.findLatest.mockResolvedValue(SAMPLE_IPOS);
    const service = makeService(mocks);

    const result = await service.getUpcoming('1y');
    expect(result.map((r) => r.name)).toEqual(['Alpha Corp', 'Beta Industries', 'Gamma Holdings']);
  });
});

describe('IpoService.search', () => {
  it('matches by name or symbol, case-insensitively', async () => {
    const mocks = makeMocks();
    mocks.ipoCalendarCacheRepo.findLatest.mockResolvedValue(SAMPLE_IPOS);
    const service = makeService(mocks);

    const byName = await service.search('alpha');
    expect(byName.map((r) => r.name)).toEqual(['Alpha Corp']);

    const bySymbol = await service.search('bbb');
    expect(bySymbol.map((r) => r.name)).toEqual(['Beta Industries']);
  });

  it('returns an empty array for no matches', async () => {
    const mocks = makeMocks();
    mocks.ipoCalendarCacheRepo.findLatest.mockResolvedValue(SAMPLE_IPOS);
    const service = makeService(mocks);

    const result = await service.search('zzz-nonexistent');
    expect(result).toEqual([]);
  });
});

describe('IpoService.watch', () => {
  it('rejects a missing name', async () => {
    const mocks = makeMocks();
    const service = makeService(mocks);
    await expect(service.watch('u1', {})).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('rejects watching an IPO the user already tracks', async () => {
    const mocks = makeMocks();
    mocks.ipoWatchRepo.findExisting.mockResolvedValue({ _id: 'existing1', name: 'Alpha Corp' });
    const service = makeService(mocks);

    await expect(service.watch('u1', { name: 'Alpha Corp' })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mocks.ipoWatchRepo.create).not.toHaveBeenCalled();
  });

  it('defaults source to "auto" when not given "manual"', async () => {
    const mocks = makeMocks();
    mocks.ipoWatchRepo.create.mockResolvedValue({ _id: 'w1', name: 'Alpha Corp', source: 'auto' });
    const service = makeService(mocks);

    await service.watch('u1', { name: 'Alpha Corp' });
    expect(mocks.ipoWatchRepo.create).toHaveBeenCalledWith('u1', expect.objectContaining({ source: 'auto' }));
  });

  it('records source: manual when explicitly given', async () => {
    const mocks = makeMocks();
    mocks.ipoWatchRepo.create.mockResolvedValue({ _id: 'w1' });
    const service = makeService(mocks);

    await service.watch('u1', { name: 'Alpha Corp', source: 'manual' });
    expect(mocks.ipoWatchRepo.create).toHaveBeenCalledWith('u1', expect.objectContaining({ source: 'manual' }));
  });
});

describe('IpoService.unwatch', () => {
  it('throws NotFoundError when the tracked IPO does not belong to this user', async () => {
    const mocks = makeMocks();
    mocks.ipoWatchRepo.deleteById.mockResolvedValue(false);
    const service = makeService(mocks);

    await expect(service.unwatch('u1', 'w1')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('deletes successfully when it does', async () => {
    const mocks = makeMocks();
    mocks.ipoWatchRepo.deleteById.mockResolvedValue(true);
    const service = makeService(mocks);

    await expect(service.unwatch('u1', 'w1')).resolves.toBeUndefined();
  });
});
