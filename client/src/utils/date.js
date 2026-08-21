const IST_TIME_ZONE = 'Asia/Kolkata';

/**
 * Converts a Date/ISO string to an IST-anchored Date object.
 */
export function toIST(date) {
  const d = new Date(date);
  return new Date(d.toLocaleString('en-US', { timeZone: IST_TIME_ZONE }));
}

/**
 * Formats a Date/ISO string for display in IST.
 */
export function formatIST(date, options = {}) {
  const d = new Date(date);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...options,
  }).format(d);
}

/**
 * Translates a selected period into { dateFrom, dateTo } ISO date strings
 * for the Expenses page's existing date-range filter — 'all-time' returns
 * nulls (no cutoff), matching how ExpenseFilterBar already treats an absent
 * date filter as "don't filter."
 */
export function getPeriodRange(period, now = new Date()) {
  if (period === 'all-time' || !period) return { dateFrom: null, dateTo: null };

  const toISODate = (d) => d.toISOString().slice(0, 10);
  const dateTo = toISODate(now);

  if (period === 'this-month') {
    return { dateFrom: toISODate(new Date(now.getFullYear(), now.getMonth(), 1)), dateTo };
  }
  if (period === 'last-month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0); // last day of previous month
    return { dateFrom: toISODate(start), dateTo: toISODate(end) };
  }
  if (period === 'last-3-months') {
    return { dateFrom: toISODate(new Date(now.getFullYear(), now.getMonth() - 3, now.getDate())), dateTo };
  }
  if (period === 'last-6-months') {
    return { dateFrom: toISODate(new Date(now.getFullYear(), now.getMonth() - 6, now.getDate())), dateTo };
  }
  if (period === 'this-year') {
    return { dateFrom: toISODate(new Date(now.getFullYear(), 0, 1)), dateTo };
  }
  return { dateFrom: null, dateTo: null };
}

/**
 * NSE/BSE market hours: 09:15-15:30 IST, Monday-Friday.
 */
export function isMarketOpen(now = new Date()) {
  const istString = now.toLocaleString('en-US', { timeZone: IST_TIME_ZONE });
  const ist = new Date(istString);
  const day = ist.getDay();
  if (day === 0 || day === 6) return false;

  const minutes = ist.getHours() * 60 + ist.getMinutes();
  return minutes >= 9 * 60 + 15 && minutes <= 15 * 60 + 30;
}
