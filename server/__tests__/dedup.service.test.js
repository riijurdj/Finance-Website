const { descriptionsAreSimilar, isDuplicateTransaction } = require('../services/dedup.service');

describe('descriptionsAreSimilar', () => {
  it('matches an exact merchant name', () => {
    expect(descriptionsAreSimilar('SWIGGY', 'SWIGGY')).toBe(true);
  });

  it('matches a longer variant against a shorter manual entry', () => {
    expect(descriptionsAreSimilar('SWIGGY BANGALORE', 'Swiggy')).toBe(true);
  });

  it('does not match unrelated merchants', () => {
    expect(descriptionsAreSimilar('SWIGGY', 'ZOMATO')).toBe(false);
  });

  it('treats missing descriptions as not similar', () => {
    expect(descriptionsAreSimilar(null, 'SWIGGY')).toBe(false);
    expect(descriptionsAreSimilar('SWIGGY', '')).toBe(false);
  });
});

describe('isDuplicateTransaction', () => {
  it('skips (exact-match) when a near-match transaction has the same merchant text', () => {
    const nearMatches = [{ description: 'SWIGGY BANGALORE' }];
    expect(isDuplicateTransaction('SWIGGY', nearMatches)).toBe(true);
  });

  it('skips (near-match) when a near-match transaction has a similar-enough description', () => {
    const nearMatches = [{ description: 'Amazon Pay purchase' }];
    expect(isDuplicateTransaction('AMAZON PAY', nearMatches)).toBe(true);
  });

  it('passes through a genuinely new transaction with no similar near-matches', () => {
    const nearMatches = [{ description: 'Netflix Subscription' }];
    expect(isDuplicateTransaction('SWIGGY', nearMatches)).toBe(false);
  });

  it('passes through when there are no near-matches at all', () => {
    expect(isDuplicateTransaction('SWIGGY', [])).toBe(false);
  });
});
