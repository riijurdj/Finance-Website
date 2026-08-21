const crypto = require('crypto');
const pdfParse = require('pdf-parse');

const SUPPORTED_FORMATS = { HDFC_SAVINGS: 'hdfc_savings' };

// One documented format for this sprint (per 18_9sprint_product_plan.md
// Sprint 4's own scope note: "scope to 1-2 real formats... note explicitly
// which banks are supported and which are a known gap" — see CLAUDE.md/
// checkpoint.md). Matches HDFC Bank's tabular savings-account statement
// layout: Date | Narration | Chq/Ref No | Withdrawal Amt. | Deposit Amt. |
// Closing Balance, one transaction per line once extracted to text. Other
// banks' statement formats are NOT supported yet — a known gap, not an
// oversight.
const TRANSACTION_LINE_RE = /^(\d{2}\/\d{2}\/\d{2,4})\s+(.+?)\s+(\S+)\s+([\d,]+\.\d{2}|-)\s+([\d,]+\.\d{2}|-)\s+([\d,]+\.\d{2})\s*$/;
const NARRATION_PREFIX_RE = /^(UPI|NEFT CR|NEFT DR|IMPS|ATM WDL|POS|NACH|ECS)[\s-]*/i;

function normalizeYear(year) {
  return year < 100 ? 2000 + year : year;
}

function parseSlashDate(raw) {
  const [day, month, yearRaw] = raw.split('/').map(Number);
  return new Date(normalizeYear(yearRaw), month - 1, day);
}

// Bank narrations are already a clean, dedicated field (unlike Gmail's
// free-text subject/snippet) — just strip the common transaction-type prefix
// and take the first dash-delimited segment as a readable merchant name.
function cleanMerchant(narration) {
  const withoutPrefix = narration.replace(NARRATION_PREFIX_RE, '').trim();
  const firstSegment = withoutPrefix.split('-')[0].trim();
  return firstSegment || narration.trim();
}

function amountOrNull(raw) {
  if (raw === '-') return null;
  const value = parseFloat(raw.replace(/,/g, ''));
  return Number.isFinite(value) ? value : null;
}

// Stable per-row identity so re-uploading the same statement before its
// candidates are reviewed doesn't create duplicate pending candidates —
// reuses TransactionCandidate.sourceMessageId, the same field Sprint 3's
// Gmail message-id idempotency check uses.
function rowKey(date, amount, type, merchant) {
  return crypto.createHash('sha256').update(`${date.toISOString()}|${amount}|${type}|${merchant}`).digest('hex').slice(0, 24);
}

/** Extracts plain text from a PDF buffer. Never writes anything to disk. */
async function extractText(buffer) {
  const result = await pdfParse(buffer);
  return result.text;
}

function detectBankFormat(text) {
  const signals = [/withdrawal amt/i, /deposit amt/i, /closing balance/i];
  const matchCount = signals.filter((re) => re.test(text)).length;
  return matchCount >= 2 ? SUPPORTED_FORMATS.HDFC_SAVINGS : null;
}

/** Pure — no I/O. Parses already-extracted statement text into candidate rows. */
function parseStatementText(text, format) {
  if (format !== SUPPORTED_FORMATS.HDFC_SAVINGS) return [];

  const rows = [];
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    const match = line.match(TRANSACTION_LINE_RE);
    if (!match) continue;

    const [, dateRaw, narration, , withdrawalRaw, depositRaw] = match;
    const withdrawal = amountOrNull(withdrawalRaw);
    const deposit = amountOrNull(depositRaw);
    if (withdrawal === null && deposit === null) continue; // malformed row — neither column parsed as an amount

    const extractedType = withdrawal !== null ? 'expense' : 'income';
    const extractedAmount = withdrawal !== null ? withdrawal : deposit;
    const extractedDate = parseSlashDate(dateRaw);
    const extractedMerchant = cleanMerchant(narration);

    rows.push({
      extractedAmount,
      extractedType,
      extractedMerchant,
      extractedDate,
      // A row only reaches here by matching the full structured line format
      // (date + narration + ref + amounts), so every field is unambiguous —
      // unlike Gmail's free-text parsing, there's no partial-extraction case.
      confidence: 'high',
      rawLine: line.slice(0, 300),
      rowKey: rowKey(extractedDate, extractedAmount, extractedType, extractedMerchant),
    });
  }
  return rows;
}

module.exports = { SUPPORTED_FORMATS, extractText, detectBankFormat, parseStatementText };
