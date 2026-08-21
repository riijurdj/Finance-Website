const defaultIpoCalendarCacheRepo = require('../repositories/ipoCalendarCache.repository');
const defaultIpoWatchRepo = require('../repositories/ipoWatch.repository');
const defaultFinnhubAdapter = require('../adapters/finnhub.adapter');
const defaultFeatureFlagService = require('./featureFlag.service');
const { ValidationError, NotFoundError, ServiceUnavailableError } = require('../utils/errors');
const {
  FEATURE_FLAG_KEYS, IPO_CALENDAR_LOOKBACK_DAYS, IPO_CALENDAR_LOOKAHEAD_DAYS, IPO_WINDOW_TO_DAYS,
} = require('../config/constants');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

// Sprint 6 — IPO Tracker. Both auto-detect browse (getUpcoming) and manual-
// add search (search) read from the SAME shared, cached Finnhub calendar
// pull (#getCachedCalendar) — no separate Finnhub call per window, no
// scraping, per the user's explicit decision (see
// finance-dashboard/19_sprint6_actions_reports_ipo_plan.md).
class IpoService {
  constructor(
    ipoCalendarCacheRepo = defaultIpoCalendarCacheRepo,
    ipoWatchRepo = defaultIpoWatchRepo,
    finnhubAdapter = defaultFinnhubAdapter,
    featureFlagService = defaultFeatureFlagService
  ) {
    this.ipoCalendarCacheRepo = ipoCalendarCacheRepo;
    this.ipoWatchRepo = ipoWatchRepo;
    this.finnhubAdapter = finnhubAdapter;
    this.featureFlagService = featureFlagService;
  }

  // Fail-closed (default false) — new, unverified against real Finnhub IPO
  // data live, unlike AI Actions' fail-open kill-switch on an already-
  // shipped feature.
  async #requireEnabled() {
    const enabled = await this.featureFlagService.isEnabled(FEATURE_FLAG_KEYS.IPO_TRACKER_ENABLED, false);
    if (!enabled) throw new ServiceUnavailableError('IPO Tracker is not enabled yet.');
  }

  async #getCachedCalendar() {
    const cached = await this.ipoCalendarCacheRepo.findLatest();
    if (cached) return cached;

    const now = new Date();
    const from = isoDate(new Date(now.getTime() - IPO_CALENDAR_LOOKBACK_DAYS * MS_PER_DAY));
    const to = isoDate(new Date(now.getTime() + IPO_CALENDAR_LOOKAHEAD_DAYS * MS_PER_DAY));
    const ipos = await this.finnhubAdapter.getIpoCalendar(from, to);
    await this.ipoCalendarCacheRepo.replace(ipos);
    return ipos;
  }

  async getUpcoming(window) {
    await this.#requireEnabled();
    const days = IPO_WINDOW_TO_DAYS[window];
    if (!days) throw new ValidationError('Invalid window', 'window');

    const ipos = await this.#getCachedCalendar();
    const now = new Date();
    const cutoff = new Date(now.getTime() + days * MS_PER_DAY);
    return ipos
      .filter((ipo) => ipo.date && new Date(ipo.date) >= now && new Date(ipo.date) <= cutoff)
      .sort((a, b) => new Date(a.date) - new Date(b.date));
  }

  async search(query) {
    await this.#requireEnabled();
    const ipos = await this.#getCachedCalendar();
    const q = query.toLowerCase();
    return ipos
      .filter((ipo) => (ipo.name || '').toLowerCase().includes(q) || (ipo.symbol || '').toLowerCase().includes(q))
      .slice(0, 20);
  }

  async watch(userId, { symbol, name, expectedDate, priceRange, status, source }) {
    await this.#requireEnabled();
    if (!name) throw new ValidationError('name is required', 'name');

    const existing = await this.ipoWatchRepo.findExisting(userId, name);
    if (existing) throw new ValidationError(`${name} is already in your tracked IPOs`, 'name');

    return this.ipoWatchRepo.create(userId, {
      symbol: symbol || null,
      name,
      expectedDate: expectedDate || null,
      priceRange: priceRange || null,
      status: status || null,
      source: source === 'manual' ? 'manual' : 'auto',
    });
  }

  async getTracked(userId) {
    return this.ipoWatchRepo.findAllForUser(userId);
  }

  async unwatch(userId, id) {
    const deleted = await this.ipoWatchRepo.deleteById(userId, id);
    if (!deleted) throw new NotFoundError('Tracked IPO');
  }
}

const ipoService = new IpoService();
module.exports = ipoService;
module.exports.IpoService = IpoService;
