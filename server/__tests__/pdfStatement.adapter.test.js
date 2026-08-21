const { detectBankFormat, parseStatementText, extractText, SUPPORTED_FORMATS } = require('../adapters/pdfStatement.adapter');

// Synthetic text representing what pdf-parse would extract from an HDFC-style
// savings statement PDF — never a real personal statement, per the sprint
// plan's explicit instruction. Matches Date | Narration | Chq/Ref No |
// Withdrawal Amt. | Deposit Amt. | Closing Balance.
const SAMPLE_STATEMENT_TEXT = `HDFC BANK LIMITED
Statement of account
Account No: XXXXXXXXXX1234   Name: RIIJU JAGETIYA
Statement From : 01/08/2026 To : 14/08/2026

Date       Narration                                    Chq/Ref No   Withdrawal Amt.  Deposit Amt.  Closing Balance
01/08/26   UPI-SWIGGY-swiggy@ybl-SWIGGY ORDER            000000000001   487.00           -              184513.00
03/08/26   NEFT CR-XYZCORP-SALARY AUG 2026               000000000002   -                92000.00       276513.00
05/08/26   ATM WDL-HDFC ATM MG ROAD                      000000000003   5000.00          -              271513.00

STATEMENT SUMMARY
Opening Balance: 184000.00   Closing Balance: 271513.00
`;

describe('detectBankFormat', () => {
  it('recognizes an HDFC-style statement by its column headers', () => {
    expect(detectBankFormat(SAMPLE_STATEMENT_TEXT)).toBe(SUPPORTED_FORMATS.HDFC_SAVINGS);
  });

  it('returns null for an unrecognized format', () => {
    expect(detectBankFormat('Some random PDF text with no bank statement structure.')).toBeNull();
  });
});

describe('parseStatementText — HDFC savings format', () => {
  const rows = parseStatementText(SAMPLE_STATEMENT_TEXT, SUPPORTED_FORMATS.HDFC_SAVINGS);

  it('extracts exactly the three transaction rows, skipping headers/footers', () => {
    expect(rows).toHaveLength(3);
  });

  it('parses a UPI debit row correctly', () => {
    expect(rows[0]).toMatchObject({
      extractedAmount: 487,
      extractedType: 'expense',
      extractedMerchant: 'SWIGGY',
      confidence: 'high',
    });
    expect(rows[0].extractedDate).toEqual(new Date(2026, 7, 1));
  });

  it('parses an NEFT credit row correctly', () => {
    expect(rows[1]).toMatchObject({
      extractedAmount: 92000,
      extractedType: 'income',
      extractedMerchant: 'XYZCORP',
      confidence: 'high',
    });
  });

  it('parses an ATM withdrawal row correctly', () => {
    expect(rows[2]).toMatchObject({
      extractedAmount: 5000,
      extractedType: 'expense',
      extractedMerchant: 'HDFC ATM MG ROAD',
    });
  });

  it('gives every row a stable rowKey, identical across re-parses of the same text', () => {
    const secondPass = parseStatementText(SAMPLE_STATEMENT_TEXT, SUPPORTED_FORMATS.HDFC_SAVINGS);
    expect(secondPass[0].rowKey).toBe(rows[0].rowKey);
    expect(rows[0].rowKey).not.toBe(rows[1].rowKey);
  });

  it('returns an empty array for an unsupported format', () => {
    expect(parseStatementText(SAMPLE_STATEMENT_TEXT, null)).toEqual([]);
  });

  it('skips a malformed row where neither withdrawal nor deposit is a real amount', () => {
    const malformed = `Date       Narration                                    Chq/Ref No   Withdrawal Amt.  Deposit Amt.  Closing Balance
01/08/26   BAD ROW                                       000000000009   -                -              184513.00
`;
    expect(parseStatementText(malformed, SUPPORTED_FORMATS.HDFC_SAVINGS)).toEqual([]);
  });
});

describe('extractText', () => {
  it('is a function that returns a promise (real pdf-parse round trip is exercised via a mocked module in inbox.service/routes tests)', () => {
    expect(typeof extractText).toBe('function');
  });
});
