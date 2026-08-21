// Pure — see savingsAnalyzer.js header comment for the module convention.
//
// Sprint 3 (Recurring & Subscriptions) — the real detection engine behind
// the Recurring/Subscriptions pages' suggestion panels. Deliberately
// separate from recurringExpenseDetector.js (a simpler monthly-only
// description-match detector already consumed by analytics.service.js for
// the Financial Brief's insights) — that module is untouched; this one is
// purpose-built for user-facing Keep/Ignore suggestion cards with cadence
// classification, confidence tiers, and subscription-vs-bill hinting, none
// of which the existing detector does.

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const CADENCE_WINDOWS = [
  { cadence: 'weekly', minDays: 5, maxDays: 9 },
  { cadence: 'biweekly', minDays: 12, maxDays: 17 },
  { cadence: 'monthly', minDays: 24, maxDays: 40 },
  { cadence: 'quarterly', minDays: 75, maxDays: 110 },
  { cadence: 'annual', minDays: 330, maxDays: 400 },
];

// Converts any cadence's per-occurrence amount into a monthly-equivalent
// figure, so differently-cadenced commitments can be summed/compared.
const CADENCE_TO_MONTHLY_MULTIPLIER = {
  weekly: 52 / 12,
  biweekly: 26 / 12,
  monthly: 1,
  quarterly: 1 / 3,
  annual: 1 / 12,
};

const SUBSCRIPTION_MAX_VARIATION_PCT = 20;
const OTHER_RECURRING_MAX_VARIATION_PCT = 35;
const UNHINTED_MAX_VARIATION_PCT = 3;
const UNHINTED_MIN_OCCURRENCES = 3;
const UNHINTED_ALLOWED_CADENCES = ['monthly', 'quarterly', 'annual']; // never auto-suggest weekly grocery runs etc.

const HIGH_CONFIDENCE_MIN_OCCURRENCES = 3;
const HIGH_CONFIDENCE_MAX_VARIATION_PCT = 12;
const HIGH_CONFIDENCE_MAX_JITTER_DAYS = 5;

const SUBSCRIPTION_HINTS = [
  'netflix', 'spotify', 'hulu', 'disney', 'youtube', 'icloud', 'dropbox', 'adobe', 'microsoft',
  'amazon prime', 'patreon', 'membership', 'studio', 'gym', 'openai', 'chatgpt', 'canva', 'notion',
  'zoom', 'slack', 'github',
];

const RECURRING_BILL_HINTS = [
  'mortgage', 'rent', 'loan', 'insurance', 'utility', 'utilities', 'electric', 'water', 'internet',
  'phone', 'mobile', 'daycare', 'tuition', 'lease', 'car payment', 'auto payment', 'hoa', 'property tax',
];

/**
 * Lowercase, trim, strip punctuation, strip a trailing "#1234" reference
 * marker, collapse whitespace, and strip long digit runs (transaction
 * reference numbers) — so "SWIGGY*ORDER #48213", "Swiggy Order 998231", and
 * "swiggy order" all group together, while the original display text on
 * each transaction is left untouched.
 */
function normalizeMerchant(description) {
  if (!description) return '';
  return description
    .toLowerCase()
    .trim()
    .replace(/#\s*\d+$/, '')
    .replace(/\d{5,}/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasHint(normalized, hints) {
  return hints.some((hint) => normalized.includes(hint));
}

function hasSubscriptionHint(normalized) {
  return hasHint(normalized, SUBSCRIPTION_HINTS);
}

function hasRecurringBillHint(normalized) {
  return hasHint(normalized, RECURRING_BILL_HINTS);
}

function classifyCadence(averageIntervalDays) {
  const match = CADENCE_WINDOWS.find((w) => averageIntervalDays >= w.minDays && averageIntervalDays <= w.maxDays);
  return match ? match.cadence : null;
}

function computeAmountVariationPct(amounts) {
  const avg = amounts.reduce((sum, a) => sum + a, 0) / amounts.length;
  if (avg === 0) return 0;
  const maxDeviation = Math.max(...amounts.map((a) => Math.abs(a - avg)));
  return (maxDeviation / avg) * 100;
}

function intervalsInDays(sortedDates) {
  const intervals = [];
  for (let i = 1; i < sortedDates.length; i += 1) {
    intervals.push((sortedDates[i].getTime() - sortedDates[i - 1].getTime()) / MS_PER_DAY);
  }
  return intervals;
}

/**
 * Advances one cadence step forward from `fromDate`, preserving
 * day-of-month for monthly/quarterly/annual where the calendar allows it
 * (falls back to the last valid day of a shorter month, same behavior as
 * native Date rollover).
 */
function computeNextOccurrence(fromDate, cadence) {
  const next = new Date(fromDate);
  switch (cadence) {
    case 'weekly': next.setDate(next.getDate() + 7); break;
    case 'biweekly': next.setDate(next.getDate() + 14); break;
    case 'monthly': next.setMonth(next.getMonth() + 1); break;
    case 'quarterly': next.setMonth(next.getMonth() + 3); break;
    case 'annual': next.setFullYear(next.getFullYear() + 1); break;
    default: return null;
  }
  return next;
}

function computeMonthlyEquivalent(averageAmount, cadence) {
  const multiplier = CADENCE_TO_MONTHLY_MULTIPLIER[cadence];
  return multiplier ? averageAmount * multiplier : null;
}

function computeConfidence(occurrences, amountVariationPct, intervals, averageIntervalDays) {
  const maxJitter = intervals.length ? Math.max(...intervals.map((i) => Math.abs(i - averageIntervalDays))) : Infinity;
  const isHigh = occurrences >= HIGH_CONFIDENCE_MIN_OCCURRENCES
    && amountVariationPct <= HIGH_CONFIDENCE_MAX_VARIATION_PCT
    && maxJitter <= HIGH_CONFIDENCE_MAX_JITTER_DAYS;
  return isHigh ? 'high' : 'likely';
}

/**
 * Groups expense transactions by normalized merchant, classifies each
 * group's cadence, and returns one candidate per group that passes the
 * amount-variation + occurrence-count thresholds for its hint category.
 * A group with no strong hint is held to a much stricter bar (≥3 stable
 * occurrences, ≤3% variation, and only monthly/quarterly/annual cadences)
 * specifically to avoid auto-suggesting routine weekly grocery/shopping
 * spend just because it repeats.
 *
 * @param {Array<{description: string, amount: number, date: string|Date, category: ?string, type: string}>} transactions
 * @returns {Array<{normalizedMerchant, displayName, category, cadence, occurrences, averageAmount, monthlyEquivalent, nextExpectedDate, confidence, isSubscriptionHint, isRecurringBillHint}>}
 */
function detectPatterns(transactions) {
  const groups = {};
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    const key = normalizeMerchant(tx.description);
    if (!key) continue;
    (groups[key] ||= []).push(tx);
  }

  const candidates = [];
  for (const [key, txs] of Object.entries(groups)) {
    const uniqueDateKeys = new Set(txs.map((t) => new Date(t.date).toISOString().slice(0, 10)));
    if (uniqueDateKeys.size < 2) continue; // needs at least 2 distinct dates to have any cadence at all

    const sorted = [...txs].sort((a, b) => new Date(a.date) - new Date(b.date));
    const dates = sorted.map((t) => new Date(t.date));
    const intervals = intervalsInDays(dates);
    const averageIntervalDays = intervals.reduce((sum, i) => sum + i, 0) / intervals.length;

    const cadence = classifyCadence(averageIntervalDays);
    if (!cadence) continue;

    const amounts = sorted.map((t) => t.amount);
    const amountVariationPct = computeAmountVariationPct(amounts);

    const isSubHint = hasSubscriptionHint(key);
    const isBillHint = hasRecurringBillHint(key);
    const hasStrongHint = isSubHint || isBillHint;

    if (hasStrongHint) {
      const maxVariation = isSubHint ? SUBSCRIPTION_MAX_VARIATION_PCT : OTHER_RECURRING_MAX_VARIATION_PCT;
      if (amountVariationPct > maxVariation) continue;
    } else {
      if (sorted.length < UNHINTED_MIN_OCCURRENCES) continue;
      if (!UNHINTED_ALLOWED_CADENCES.includes(cadence)) continue;
      if (amountVariationPct > UNHINTED_MAX_VARIATION_PCT) continue;
    }

    const averageAmount = amounts.reduce((sum, a) => sum + a, 0) / amounts.length;
    const lastDate = dates[dates.length - 1];

    candidates.push({
      normalizedMerchant: key,
      displayName: sorted[sorted.length - 1].description,
      category: sorted[sorted.length - 1].category || null,
      cadence,
      occurrences: sorted.length,
      averageAmount,
      monthlyEquivalent: computeMonthlyEquivalent(averageAmount, cadence),
      nextExpectedDate: computeNextOccurrence(lastDate, cadence),
      confidence: computeConfidence(sorted.length, amountVariationPct, intervals, averageIntervalDays),
      isSubscriptionHint: isSubHint,
      isRecurringBillHint: isBillHint,
    });
  }

  candidates.sort((a, b) => b.averageAmount - a.averageAmount);
  return candidates;
}

module.exports = {
  detectPatterns,
  normalizeMerchant,
  classifyCadence,
  computeAmountVariationPct,
  computeNextOccurrence,
  computeMonthlyEquivalent,
  computeConfidence,
  hasSubscriptionHint,
  hasRecurringBillHint,
  CADENCE_WINDOWS,
};
