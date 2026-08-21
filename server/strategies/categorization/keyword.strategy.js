// Ordered [keywords, category] pairs — first match wins, so more specific
// keywords should come before generic ones.
const KEYWORD_RULES = [
  [['zomato', 'swiggy', 'restaurant', 'cafe', 'dine', 'food'], 'Food & Dining'],
  [['uber', 'ola', 'rapido', 'metro', 'petrol', 'fuel', 'irctc', 'fastag'], 'Transport'],
  [['amazon', 'flipkart', 'myntra', 'ajio', 'shopping', 'mall'], 'Shopping'],
  [['electricity', 'water bill', 'broadband', 'wifi', 'recharge', 'gas bill', 'dth'], 'Bills & Utilities'],
  [['netflix', 'prime video', 'hotstar', 'spotify', 'movie', 'bookmyshow', 'pvr'], 'Entertainment'],
  [['pharmacy', 'hospital', 'doctor', 'medical', 'apollo', 'medicine'], 'Health'],
  [['rent', 'landlord'], 'Rent'],
  [['grocery', 'bigbasket', 'blinkit', 'zepto', 'supermarket', 'dmart'], 'Groceries'],
  [['mutual fund', 'sip', 'stock', 'demat', 'zerodha', 'groww'], 'Investments'],
];

class KeywordCategorizationStrategy {
  // Synchronous match, wrapped in a resolved promise so callers can treat every
  // strategy (this one, and the AI-based ones) identically. `userId` is part
  // of the shared Strategy interface (AI strategies need it for quota
  // tracking) — this strategy has no use for it, but must accept it.
  async categorize(description, userId) { // eslint-disable-line no-unused-vars
    if (!description) return 'Other';
    const text = description.toLowerCase();

    for (const [keywords, category] of KEYWORD_RULES) {
      if (keywords.some((kw) => text.includes(kw))) return category;
    }
    return 'Other';
  }
}

module.exports = KeywordCategorizationStrategy;
