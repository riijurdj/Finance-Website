// Broker holdings CSV import — Sprint 8, per 18_9sprint_product_plan.md's own
// scope note ("pick based on whichever's easiest to get a real sample of").
// Zerodha Console's "Holdings" export is the one documented format supported
// here: header row `Instrument,Qty.,Avg. cost,LTP,Invested,Cur. val,P&L,Net
// chg.,Day chg.` — matched by column NAME (not position), so a harmless
// column-order change in a future Zerodha export version doesn't break this.
// Every other broker's export (Groww, Upstox, etc.) is a known, undocumented
// gap — same "one real format now, extend detectBrokerFormat/parseHoldingsCsv
// later" precedent as pdfStatement.adapter.js's HDFC-only PDF support.

const { TICKER_REGEX } = require('../config/constants');

const SUPPORTED_FORMATS = { ZERODHA_HOLDINGS: 'zerodha_holdings' };
const REQUIRED_COLUMNS = ['Instrument', 'Qty.', 'Avg. cost'];

// Minimal quote-aware split — handles the one real case this format needs
// (a comma-thousands number wrapped in quotes, e.g. "1,000") without pulling
// in a CSV parsing dependency for one flat, well-understood format. Doesn't
// handle escaped ("") quotes inside a field — never occurs in Zerodha's
// numeric/symbol-only columns.
function splitCsvLine(line) {
  const cells = [];
  let current = '';
  let inQuotes = false;
  for (const char of line) {
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseNumber(raw) {
  if (raw === undefined || raw === null || raw === '') return null;
  const value = parseFloat(String(raw).replace(/,/g, ''));
  return Number.isFinite(value) ? value : null;
}

function detectBrokerFormat(text) {
  const firstLine = (text.split('\n')[0] || '');
  const header = splitCsvLine(firstLine);
  const hasAllRequired = REQUIRED_COLUMNS.every((col) => header.includes(col));
  return hasAllRequired ? SUPPORTED_FORMATS.ZERODHA_HOLDINGS : null;
}

/**
 * Pure — no I/O. Parses already-read CSV text into holding rows.
 * @returns {Array<{ticker: string, name: string, quantity: number, avgBuyPrice: number}>}
 */
function parseHoldingsCsv(text, format) {
  if (format !== SUPPORTED_FORMATS.ZERODHA_HOLDINGS) return [];

  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];

  const header = splitCsvLine(lines[0]);
  const instrumentIdx = header.indexOf('Instrument');
  const qtyIdx = header.indexOf('Qty.');
  const avgCostIdx = header.indexOf('Avg. cost');

  const rows = [];
  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line);
    const instrument = cells[instrumentIdx];
    const quantity = parseNumber(cells[qtyIdx]);
    const avgBuyPrice = parseNumber(cells[avgCostIdx]);

    if (!instrument || quantity === null || quantity <= 0 || avgBuyPrice === null || avgBuyPrice <= 0) {
      continue; // malformed/blank row — skip rather than fail the whole import
    }

    const ticker = `${instrument.toUpperCase()}.NS`;
    // Same format Holding.model.js's own schema validator enforces — checked
    // here too so a row that would fail at the DB layer is skipped cleanly
    // (like any other malformed row) instead of throwing a raw Mongoose
    // ValidationError out of addHolding() partway through the import.
    if (!TICKER_REGEX.test(ticker)) continue;

    rows.push({
      ticker,
      // Zerodha's CSV has no full company name column — the trading symbol
      // is the most honest name available from this data source alone.
      name: instrument.toUpperCase(),
      quantity,
      avgBuyPrice,
    });
  }
  return rows;
}

module.exports = { SUPPORTED_FORMATS, detectBrokerFormat, parseHoldingsCsv };
