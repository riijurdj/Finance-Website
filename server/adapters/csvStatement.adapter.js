// Sprint 2 (CSV Import + Document Persistence) — generic bank/card statement
// CSV importer. Unlike brokerCsv.adapter.js (one fixed, name-matched Zerodha
// export format), a bank statement CSV's headers vary wildly by bank/card
// issuer, so this adapter works by fuzzy header-name matching against a
// small hint list per field, producing a *suggested* column mapping the
// user confirms/corrects client-side before any import actually runs — the
// Ledgerly-inspired spec's own "if mapping is ambiguous, show a mapping
// step; do not guess silently" requirement.

const FIELD_HINTS = {
  date: ['date', 'transaction date', 'txn date', 'value date', 'posting date'],
  description: ['description', 'narration', 'particulars', 'details', 'merchant', 'remarks', 'transaction details'],
  amount: ['amount', 'transaction amount'],
  debit: ['debit', 'withdrawal', 'dr', 'debit amount', 'withdrawal amt'],
  credit: ['credit', 'deposit', 'cr', 'credit amount', 'deposit amt'],
  category: ['category'],
  account: ['account', 'account name', 'account number'],
};

// Minimal quote-aware split — same limited scope as brokerCsv.adapter.js's
// own splitCsvLine (handles a quoted comma-thousands number, not escaped
// quotes within a field). Kept as a private per-adapter copy rather than a
// shared util, matching this codebase's existing precedent of one small
// parser per CSV format rather than a shared dependency.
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

/**
 * Pure — no I/O. Splits raw CSV text into a header row and an array of
 * row objects keyed by the raw header string.
 */
function parseCsvText(text) {
  const lines = text.split('\n').map((l) => l.replace(/\r$/, '')).filter((l) => l.trim());
  if (lines.length === 0) return { headers: [], rows: [] };

  const headers = splitCsvLine(lines[0]);
  const rows = lines.slice(1).map((line) => {
    const cells = splitCsvLine(line);
    const row = {};
    headers.forEach((h, i) => { row[h] = cells[i] !== undefined ? cells[i] : ''; });
    return row;
  });
  return { headers, rows };
}

/**
 * Pure. Suggests a { field: header } mapping by matching each header
 * against FIELD_HINTS case-insensitively. A field with no confident match
 * is left unmapped (null) — the caller must not guess further than this.
 */
function detectColumns(headers) {
  const mapping = {};
  for (const field of Object.keys(FIELD_HINTS)) {
    const hints = FIELD_HINTS[field];
    const match = headers.find((h) => hints.includes(h.trim().toLowerCase()));
    mapping[field] = match || null;
  }
  return mapping;
}

function parseAmount(raw) {
  if (raw === undefined || raw === null || raw === '') return null;
  const cleaned = String(raw).replace(/,/g, '').replace(/^\((.*)\)$/, '-$1'); // "(500)" accounting-negative → "-500"
  const value = parseFloat(cleaned);
  return Number.isFinite(value) ? value : null;
}

function parseDate(raw) {
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Pure. Converts one raw CSV row into a transaction-shaped object using the
 * confirmed mapping, or null if the row is missing a required field
 * (skipped rather than failing the whole import — same posture as
 * brokerCsv.adapter.js's malformed-row handling).
 *
 * Honors the statement's actual sign convention: either separate
 * debit/credit columns (whichever cell is non-empty determines type), or a
 * single signed amount column (negative → expense, positive → income).
 */
function parseRow(row, mapping) {
  const date = mapping.date ? parseDate(row[mapping.date]) : null;
  const description = mapping.description ? row[mapping.description]?.trim() || null : null;
  if (!date) return null;

  let amount = null;
  let type = null;

  if (mapping.debit || mapping.credit) {
    const debit = mapping.debit ? parseAmount(row[mapping.debit]) : null;
    const credit = mapping.credit ? parseAmount(row[mapping.credit]) : null;
    if (debit) {
      amount = Math.abs(debit);
      type = 'expense';
    } else if (credit) {
      amount = Math.abs(credit);
      type = 'income';
    }
  } else if (mapping.amount) {
    const signed = parseAmount(row[mapping.amount]);
    if (signed !== null && signed !== 0) {
      amount = Math.abs(signed);
      type = signed < 0 ? 'expense' : 'income';
    }
  }

  if (!amount || !type) return null;

  return {
    date,
    description,
    amount,
    type,
    category: mapping.category ? row[mapping.category]?.trim() || null : null,
    account: mapping.account ? row[mapping.account]?.trim() || null : null,
  };
}

module.exports = { parseCsvText, detectColumns, parseRow, FIELD_HINTS };
