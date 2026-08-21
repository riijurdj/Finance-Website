// AMFI's official daily NAV file — free, no auth, no rate limit documented.
// Format is `;`-delimited: Scheme Code;ISIN Div Payout/Growth;ISIN Div
// Reinvestment;Scheme Name;Net Asset Value;Date — interspersed with blank
// lines and category section headers (e.g. "Open Ended Schemes(...)"),
// neither of which have 6 semicolon-separated fields, so they're skipped
// naturally by the same structural check that validates real data rows.
const AMFI_NAV_URL = 'https://www.amfiindia.com/spages/NAVAll.txt';

/** Pure — no I/O. @returns {{[schemeCode: string]: {schemeName: string, nav: number, date: string}}} */
function parseNAVText(text) {
  const navByScheme = {};
  for (const rawLine of text.split('\n')) {
    const parts = rawLine.split(';');
    if (parts.length < 6) continue; // header/blank/category-section line

    const [schemeCodeRaw, , , schemeNameRaw, navRaw, dateRaw] = parts;
    const schemeCode = (schemeCodeRaw || '').trim();
    if (!/^\d+$/.test(schemeCode)) continue; // not a real scheme-code data row

    const nav = parseFloat(navRaw);
    if (!Number.isFinite(nav)) continue;

    navByScheme[schemeCode] = { schemeName: (schemeNameRaw || '').trim(), nav, date: (dateRaw || '').trim() };
  }
  return navByScheme;
}

async function fetchAllNAVs() {
  const res = await fetch(AMFI_NAV_URL);
  if (!res.ok) throw new Error(`AMFI NAV fetch failed: ${res.status}`);
  const text = await res.text();
  return parseNAVText(text);
}

module.exports = { AMFI_NAV_URL, fetchAllNAVs, parseNAVText };
