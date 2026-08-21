// Finnhub free-tier IPO calendar — no scraping, per the user's explicit
// decision this sprint (see finance-dashboard/19_sprint6_actions_reports_ipo_plan.md).
// FINNHUB_API_KEY verified live during Sprint 5 setup with a real quote fetch.
const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';

/** Pure — no I/O. @returns {object} normalized IPO record */
function normalizeIpoRow(row) {
  return {
    symbol: row.symbol || null,
    name: row.name,
    exchange: row.exchange || null,
    date: row.date,
    priceRange: row.price || null,
    numberOfShares: row.numberOfShares || null,
    status: row.status || null,
  };
}

/** @param {string} from ISO date (YYYY-MM-DD), @param {string} to ISO date (YYYY-MM-DD) */
async function getIpoCalendar(from, to) {
  const token = process.env.FINNHUB_API_KEY;
  const url = `${FINNHUB_BASE_URL}/calendar/ipo?from=${from}&to=${to}&token=${token}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Finnhub IPO calendar fetch failed: ${res.status}`);
  const data = await res.json();
  return (data.ipoCalendar || []).map(normalizeIpoRow);
}

module.exports = { getIpoCalendar, normalizeIpoRow };
