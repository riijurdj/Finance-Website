// Shared dedup logic for the Financial Inbox — used by Sprint 3's Gmail import
// and (per 18_9sprint_product_plan.md Sprint 4) reused as-is for PDF statement
// import, so a transaction already recorded via one source is skipped if it
// also shows up via the other.
//
// The amount+date narrowing happens in transaction.repository.js's
// findNearMatches (a cheap DB filter, ±1 day window by default); this module
// only does the fuzzy description comparison on that already-narrowed list —
// kept pure and DB-free so it's directly unit-testable.

function normalizeTokens(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

// Jaccard similarity (intersection / union) over word tokens. 0.4 was chosen
// so that "SWIGGY BANGALORE" vs "Swiggy" (a manual entry vs. a Gmail-parsed
// merchant string) still matches, while "SWIGGY" vs "ZOMATO" doesn't — tune
// this threshold if real-world data shows false positives/negatives.
const SIMILARITY_THRESHOLD = 0.4;

function descriptionsAreSimilar(a, b, threshold = SIMILARITY_THRESHOLD) {
  const tokensA = new Set(normalizeTokens(a));
  const tokensB = new Set(normalizeTokens(b));
  if (tokensA.size === 0 || tokensB.size === 0) return false;

  let intersectionSize = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) intersectionSize += 1;
  }
  const unionSize = new Set([...tokensA, ...tokensB]).size;
  return intersectionSize / unionSize >= threshold;
}

// nearMatchTransactions is expected to already be amount+date-window filtered
// (see transaction.repository.js's findNearMatches) — this only decides
// whether any of them is describing the same real-world event.
function isDuplicateTransaction(candidateDescription, nearMatchTransactions) {
  return nearMatchTransactions.some((tx) => descriptionsAreSimilar(candidateDescription, tx.description));
}

module.exports = { descriptionsAreSimilar, isDuplicateTransaction, SIMILARITY_THRESHOLD };
