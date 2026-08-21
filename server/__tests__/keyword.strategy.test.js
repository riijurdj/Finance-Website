const KeywordCategorizationStrategy = require('../strategies/categorization/keyword.strategy');

describe('KeywordCategorizationStrategy.categorize', () => {
  const strategy = new KeywordCategorizationStrategy();

  it.each([
    ['Swiggy order #1234', 'Food & Dining'],
    ['Uber ride to airport', 'Transport'],
    ['Amazon purchase', 'Shopping'],
    ['Electricity bill payment', 'Bills & Utilities'],
    ['Netflix subscription', 'Entertainment'],
    ['Apollo Pharmacy', 'Health'],
    ['Monthly rent to landlord', 'Rent'],
    ['BigBasket grocery order', 'Groceries'],
    ['Zerodha SIP investment', 'Investments'],
  ])('categorizes "%s" as %s', async (description, expected) => {
    expect(await strategy.categorize(description)).toBe(expected);
  });

  it('defaults to Other for an unrecognized description', async () => {
    expect(await strategy.categorize('xyz random text')).toBe('Other');
  });

  it('defaults to Other when there is no description at all', async () => {
    expect(await strategy.categorize(undefined)).toBe('Other');
  });
});
