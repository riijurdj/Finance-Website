// finnhub.adapter.js talks to the network via global `fetch` — substituting
// it here (direct dependency substitution, not `jest.mock()`) matches this
// codebase's testing rule and groq.adapter.test.js's precedent for a
// fetch-based adapter.
describe('finnhub.adapter', () => {
  let originalFetch;
  let finnhub;

  beforeEach(() => {
    originalFetch = global.fetch;
    jest.resetModules();
    process.env.FINNHUB_API_KEY = 'test-finnhub-key';
    // eslint-disable-next-line global-require -- fresh module per test
    finnhub = require('../adapters/finnhub.adapter');
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  function mockFetchOnce(responseBody, { ok = true, status = 200 } = {}) {
    global.fetch = jest.fn().mockResolvedValue({
      ok,
      status,
      json: async () => responseBody,
    });
  }

  describe('getIpoCalendar', () => {
    it('calls Finnhub with from/to/token query params and normalizes each row', async () => {
      mockFetchOnce({
        ipoCalendar: [
          { date: '2026-09-01', exchange: 'NSE', name: 'Example Corp', numberOfShares: 1000000, price: '100-110', status: 'expected', symbol: 'EXCO' },
        ],
      });

      const result = await finnhub.getIpoCalendar('2026-08-01', '2026-10-01');

      const [url] = global.fetch.mock.calls[0];
      expect(url).toContain('finnhub.io');
      expect(url).toContain('from=2026-08-01');
      expect(url).toContain('to=2026-10-01');
      expect(url).toContain('token=test-finnhub-key');
      expect(result).toEqual([
        { symbol: 'EXCO', name: 'Example Corp', exchange: 'NSE', date: '2026-09-01', priceRange: '100-110', numberOfShares: 1000000, status: 'expected' },
      ]);
    });

    it('returns an empty array when Finnhub returns no ipoCalendar field', async () => {
      mockFetchOnce({});
      const result = await finnhub.getIpoCalendar('2026-08-01', '2026-10-01');
      expect(result).toEqual([]);
    });

    it('throws with the HTTP status when Finnhub returns a non-OK response', async () => {
      mockFetchOnce({ error: 'rate limited' }, { ok: false, status: 429 });
      await expect(finnhub.getIpoCalendar('2026-08-01', '2026-10-01')).rejects.toThrow(/429/);
    });
  });
});
