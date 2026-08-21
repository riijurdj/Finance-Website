const { OAuth2Client } = require('google-auth-library');

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';
// Bounds one sync's cost/time — a user with a huge inbox still only pulls the
// most recent matches, not their entire history, on any single sync call.
const MAX_MESSAGES_PER_SYNC = 50;

// 'postmessage' is the special redirect_uri Google's client libraries expect
// when the frontend used @react-oauth/google's popup-based auth-code flow
// (useGoogleLogin({ flow: 'auth-code' })) — this must match on both sides of
// the exchange or getToken() below fails.
function makeOAuthClient() {
  return new OAuth2Client(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, 'postmessage');
}

/** Exchanges the one-time auth code from the frontend for access/refresh tokens. */
async function exchangeAuthCode(code) {
  const client = makeOAuthClient();
  const { tokens } = await client.getToken(code);
  return tokens; // { access_token, refresh_token?, expiry_date, scope, token_type }
}

/**
 * Returns a valid access token, transparently refreshing via the stored
 * refresh token if the current one is expired. Throws if there's no refresh
 * token and the access token has expired — the caller (inbox.service.js)
 * turns that into a "please reconnect Gmail" error.
 */
async function getValidAccessToken({ accessToken, refreshToken, expiresAt }) {
  const client = makeOAuthClient();
  client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken || undefined,
    expiry_date: expiresAt.getTime(),
  });
  const { token } = await client.getAccessToken();
  const { expiry_date: newExpiry } = client.credentials;
  return {
    accessToken: token,
    expiresAt: newExpiry ? new Date(newExpiry) : expiresAt,
    refreshed: token !== accessToken,
  };
}

/** Best-effort revoke on disconnect — local token deletion succeeds either way. */
async function revokeAccessToken(accessToken) {
  const client = makeOAuthClient();
  await client.revokeToken(accessToken);
}

// --- Fetching -----------------------------------------------------------

function buildGmailSearchQuery(sinceDate) {
  const days = Math.max(1, Math.ceil((Date.now() - sinceDate.getTime()) / (24 * 60 * 60 * 1000)));
  return `(debited OR credited OR "transaction alert" OR "txn alert" OR UPI) newer_than:${days}d`;
}

async function listMessageIds(accessToken, query) {
  const url = `${GMAIL_API_BASE}/messages?q=${encodeURIComponent(query)}&maxResults=${MAX_MESSAGES_PER_SYNC}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw new Error(`Gmail message list failed: ${res.status}`);
  const data = await res.json();
  return (data.messages || []).map((m) => m.id);
}

// format=metadata + explicit header allowlist means we never fetch the full
// message body — only Subject/From/Date headers and Gmail's own short
// `snippet` field, per the project's "never log full transaction
// descriptions" discipline.
async function getMessageDetail(accessToken, id) {
  const params = new URLSearchParams({ format: 'metadata' });
  params.append('metadataHeaders', 'Subject');
  params.append('metadataHeaders', 'From');
  const url = `${GMAIL_API_BASE}/messages/${id}?${params.toString()}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw new Error(`Gmail message fetch failed: ${res.status}`);
  const data = await res.json();
  const headers = data.payload?.headers || [];
  const getHeader = (name) => headers.find((h) => h.name === name)?.value || null;
  return {
    id: data.id,
    subject: getHeader('Subject'),
    from: getHeader('From'),
    snippet: data.snippet || '',
    date: data.internalDate ? new Date(Number(data.internalDate)) : new Date(),
  };
}

// Sender-domain / subject-keyword heuristics for common Indian bank alert
// formats. This list is a starting point, not exhaustive — expect to tune it
// against real inboxes (per the sprint plan's own note that this needs
// tuning).
const BANK_SENDER_RE = /@(hdfcbank\.(net|com)|icicibank\.com|sbi\.co\.in|axisbank\.com|kotak\.com|idfcfirstbank\.com|yesbank\.in|paytmbank\.com|indusind\.com)/i;
const BANK_SUBJECT_RE = /\b(debited|credited|transaction alert|txn alert|payment (successful|received)|upi)\b/i;

function isLikelyBankEmail(from, subject) {
  return BANK_SENDER_RE.test(from || '') || BANK_SUBJECT_RE.test(subject || '');
}

/**
 * Fetches recent messages that look like bank/UPI transaction alerts. Never
 * fetches full message bodies (see getMessageDetail) — only what's needed to
 * parse an amount/merchant/date out of the subject + Gmail's own snippet.
 */
async function fetchRecentBankEmails(accessToken, sinceDate) {
  const query = buildGmailSearchQuery(sinceDate);
  const ids = await listMessageIds(accessToken, query);
  const results = await Promise.allSettled(ids.map((id) => getMessageDetail(accessToken, id)));
  return results
    .filter((r) => r.status === 'fulfilled')
    .map((r) => r.value)
    .filter((email) => isLikelyBankEmail(email.from, email.subject));
}

// --- Parsing (pure — no network, directly unit-testable) ----------------

const AMOUNT_RE = /(?:rs\.?|inr)\s*[:-]?\s*([\d,]+(?:\.\d{1,2})?)/i;
const DEBIT_RE = /\b(debited|debit|spent|paid|purchase|withdrawn)\b/i;
const CREDIT_RE = /\b(credited|credit|received|deposited)\b/i;

// Tried in order, most format-specific first. Each captures a merchant/payee
// name and stops at the next common delimiter in these alert formats.
const MERCHANT_PATTERNS = [
  /\bto\s+vpa\s+\S+\s+([a-z0-9][a-z0-9 &._'-]{1,40}?)(?:[.,]|\s+not\b|\s+on\b|$)/i,
  /\btowards\s+([a-z0-9][a-z0-9 &._'-]{1,40}?)(?:[.,]|\s+if\b|\s+on\b|$)/i,
  /\binfo\s*[:-]\s*([a-z0-9][a-z0-9 &._'-]{1,40}?)(?:[.,]|\s+avl\b|$)/i,
  /\bat\s+([a-z0-9][a-z0-9 &._'-]{1,40}?)(?:[.,]|\s+on\b|$)/i,
];

const MONTH_INDEX = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};
const DATE_MONTHNAME_RE = /\b(\d{1,2})[-\s]([a-z]{3,9})[-\s](\d{2,4})\b/i;
const DATE_NUMERIC_RE = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/;

function normalizeYear(year) {
  return year < 100 ? 2000 + year : year;
}

function extractAmount(text) {
  const match = text.match(AMOUNT_RE);
  if (!match) return null;
  const amount = parseFloat(match[1].replace(/,/g, ''));
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

// Returns 'expense'/'income' if unambiguous, or null if neither/both matched
// (the caller decides how to handle an ambiguous direction).
function extractType(text) {
  const isDebit = DEBIT_RE.test(text);
  const isCredit = CREDIT_RE.test(text);
  if (isDebit && !isCredit) return 'expense';
  if (isCredit && !isDebit) return 'income';
  return null;
}

function extractMerchant(text) {
  for (const pattern of MERCHANT_PATTERNS) {
    const match = text.match(pattern);
    if (match) return match[1].trim();
  }
  return null;
}

// { date, matched } — matched is false when we had to fall back to the
// email's own received date rather than parsing one out of the text.
function extractDate(text, fallbackDate) {
  const monthNameMatch = text.match(DATE_MONTHNAME_RE);
  if (monthNameMatch) {
    const [, day, monthName, yearRaw] = monthNameMatch;
    const monthIndex = MONTH_INDEX[monthName.slice(0, 3).toLowerCase()];
    if (monthIndex !== undefined) {
      const date = new Date(normalizeYear(Number(yearRaw)), monthIndex, Number(day));
      if (!Number.isNaN(date.getTime())) return { date, matched: true };
    }
  }

  const numericMatch = text.match(DATE_NUMERIC_RE);
  if (numericMatch) {
    // Indian date convention: day first.
    const [, day, month, yearRaw] = numericMatch;
    const date = new Date(normalizeYear(Number(yearRaw)), Number(month) - 1, Number(day));
    if (!Number.isNaN(date.getTime())) return { date, matched: true };
  }

  return { date: fallbackDate, matched: false };
}

function deriveMerchantFromSender(from) {
  if (!from) return null;
  const nameMatch = from.match(/^"?([^"<]+?)"?\s*</);
  if (nameMatch) return nameMatch[1].trim();
  const domainMatch = from.match(/@([^>.\s]+)/);
  return domainMatch ? domainMatch[1] : null;
}

/**
 * Parses one email's subject/snippet into a transaction candidate shape, or
 * returns null if no amount could be found at all (not a transaction alert
 * we can use, e.g. an OTP or promotional email that slipped past the sender/
 * subject filter).
 */
function parseTransactionEmail({ subject, snippet, from, date: emailDate }) {
  const text = `${subject || ''} ${snippet || ''}`;
  const extractedAmount = extractAmount(text);
  if (extractedAmount === null) return null;

  const matchedType = extractType(text);
  const extractedType = matchedType || 'expense'; // debit alerts are the more common case; low confidence when we had to guess

  // Confidence is based on the raw regex match, not the sender-derived
  // fallback below — a merchant guessed from "who sent this email" (the bank)
  // is a weaker signal than one actually parsed out of the alert text.
  const rawMerchant = extractMerchant(text);
  const extractedMerchant = rawMerchant || deriveMerchantFromSender(from);
  const { date: extractedDate, matched: dateMatched } = extractDate(text, emailDate);

  const confidence = matchedType && rawMerchant && dateMatched ? 'high' : 'low';

  return { extractedAmount, extractedType, extractedMerchant, extractedDate, confidence };
}

module.exports = {
  exchangeAuthCode,
  getValidAccessToken,
  revokeAccessToken,
  fetchRecentBankEmails,
  isLikelyBankEmail,
  parseTransactionEmail,
  buildGmailSearchQuery,
};
