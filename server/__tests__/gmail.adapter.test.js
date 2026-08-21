const { parseTransactionEmail, isLikelyBankEmail, buildGmailSearchQuery } = require('../adapters/gmail.adapter');

const fallbackDate = new Date('2026-08-01T00:00:00.000Z');

describe('parseTransactionEmail — synthetic Indian bank alert formats', () => {
  it('parses an HDFC-style UPI debit alert with full confidence', () => {
    const result = parseTransactionEmail({
      subject: 'Update on your HDFC Bank A/c',
      snippet: 'Rs.487.00 debited from A/c XX1234 on 14-Aug-26 to VPA swiggy@ybl SWIGGY. Not you? Call 18002586161',
      from: 'HDFC Bank <alerts@hdfcbank.net>',
      date: fallbackDate,
    });

    expect(result).toEqual({
      extractedAmount: 487,
      extractedType: 'expense',
      extractedMerchant: 'SWIGGY',
      extractedDate: new Date(2026, 7, 14),
      confidence: 'high',
    });
  });

  it('parses an ICICI-style salary credit alert with full confidence', () => {
    const result = parseTransactionEmail({
      subject: 'Credit Alert',
      snippet: 'INR 92,000.00 credited to your Account XX5678 on 14-Aug-2026. Info: SALARY XYZCORP. Avl Bal: INR 1,45,000.00',
      from: 'ICICI Bank <alerts@icicibank.com>',
      date: fallbackDate,
    });

    expect(result.extractedAmount).toBe(92000);
    expect(result.extractedType).toBe('income');
    expect(result.extractedMerchant).toBe('SALARY XYZCORP');
    expect(result.extractedDate).toEqual(new Date(2026, 7, 14));
    expect(result.confidence).toBe('high');
  });

  it('parses an SBI-style numeric-date debit alert with full confidence', () => {
    const result = parseTransactionEmail({
      subject: 'Transaction Alert',
      snippet: 'Dear Customer, Rs 1499.00 was debited from your A/c no. XX9012 on 12-08-2026 towards AMAZON PAY. If not done by you, forward this SMS to 9223008093',
      from: 'SBI <alerts@sbi.co.in>',
      date: fallbackDate,
    });

    expect(result.extractedAmount).toBe(1499);
    expect(result.extractedType).toBe('expense');
    expect(result.extractedMerchant).toBe('AMAZON PAY');
    expect(result.extractedDate).toEqual(new Date(2026, 7, 12));
    expect(result.confidence).toBe('high');
  });

  it('returns low confidence and falls back to the sender name when no merchant/date can be parsed', () => {
    const result = parseTransactionEmail({
      subject: 'Account Update',
      snippet: 'Rs.500.00 has been debited from your account.',
      from: 'HDFC Bank <alerts@hdfcbank.net>',
      date: fallbackDate,
    });

    expect(result.extractedAmount).toBe(500);
    expect(result.extractedType).toBe('expense');
    expect(result.extractedMerchant).toBe('HDFC Bank'); // sender-derived fallback
    expect(result.extractedDate).toBe(fallbackDate); // no date found in text, falls back to email date
    expect(result.confidence).toBe('low');
  });

  it('returns null when no amount can be found at all (not a transaction alert)', () => {
    const result = parseTransactionEmail({
      subject: 'Your OTP for login',
      snippet: 'Your one-time password is 483920. Do not share this with anyone.',
      from: 'HDFC Bank <alerts@hdfcbank.net>',
      date: fallbackDate,
    });

    expect(result).toBeNull();
  });

  it('defaults to expense (low confidence) when debit/credit direction is ambiguous', () => {
    const result = parseTransactionEmail({
      subject: 'Payment Update',
      snippet: 'Rs.250.00 was processed on your account.',
      from: 'HDFC Bank <alerts@hdfcbank.net>',
      date: fallbackDate,
    });

    expect(result.extractedAmount).toBe(250);
    expect(result.extractedType).toBe('expense');
    expect(result.confidence).toBe('low');
  });
});

describe('isLikelyBankEmail', () => {
  it('matches a known bank sender domain regardless of subject', () => {
    expect(isLikelyBankEmail('HDFC Bank <alerts@hdfcbank.net>', 'Newsletter')).toBe(true);
  });

  it('matches a transaction keyword in the subject regardless of sender', () => {
    expect(isLikelyBankEmail('someone@example.com', 'Your account was debited')).toBe(true);
  });

  it('rejects an unrelated email from an unrelated sender', () => {
    expect(isLikelyBankEmail('newsletter@example.com', 'Weekly digest')).toBe(false);
  });
});

describe('buildGmailSearchQuery', () => {
  it('scopes the search to the number of days since sinceDate', () => {
    const sinceDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    expect(buildGmailSearchQuery(sinceDate)).toContain('newer_than:10d');
  });
});
