const { parseCsvText, detectColumns, parseRow } = require('../adapters/csvStatement.adapter');

describe('parseCsvText', () => {
  it('splits headers and rows, handling a quoted comma-thousands value', () => {
    const text = 'Date,Description,Amount\n2026-08-01,"Salary, August",50000\n2026-08-02,Groceries,-1200';
    const { headers, rows } = parseCsvText(text);

    expect(headers).toEqual(['Date', 'Description', 'Amount']);
    expect(rows).toHaveLength(2);
    // The internal comma inside the quoted field must NOT split the cell —
    // that's the whole point of quote-aware splitting.
    expect(rows[0]).toEqual({ Date: '2026-08-01', Description: 'Salary, August', Amount: '50000' });
  });

  it('returns empty headers/rows for blank input', () => {
    expect(parseCsvText('')).toEqual({ headers: [], rows: [] });
  });

  it('strips trailing carriage returns (Windows line endings)', () => {
    const text = 'Date,Amount\r\n2026-08-01,100\r\n';
    const { headers, rows } = parseCsvText(text);
    expect(headers).toEqual(['Date', 'Amount']);
    expect(rows[0].Amount).toBe('100');
  });
});

describe('detectColumns', () => {
  it('matches common header names case-insensitively', () => {
    const mapping = detectColumns(['Date', 'Narration', 'Debit', 'Credit']);
    expect(mapping).toEqual({
      date: 'Date', description: 'Narration', amount: null, debit: 'Debit', credit: 'Credit',
      category: null, account: null,
    });
  });

  it('leaves a field unmapped (null) when no header hints match — never guesses', () => {
    const mapping = detectColumns(['Col1', 'Col2']);
    expect(mapping.date).toBeNull();
    expect(mapping.description).toBeNull();
  });
});

describe('parseRow', () => {
  it('derives type/amount from separate debit/credit columns', () => {
    const mapping = { date: 'Date', description: 'Narration', debit: 'Debit', credit: 'Credit', category: null, account: null };
    const debitRow = parseRow({ Date: '2026-08-01', Narration: 'Swiggy', Debit: '450', Credit: '' }, mapping);
    expect(debitRow).toEqual({ date: expect.any(Date), description: 'Swiggy', amount: 450, type: 'expense', category: null, account: null });

    const creditRow = parseRow({ Date: '2026-08-01', Narration: 'Salary', Debit: '', Credit: '50000' }, mapping);
    expect(creditRow.type).toBe('income');
    expect(creditRow.amount).toBe(50000);
  });

  it('honors a single signed amount column\'s sign convention', () => {
    const mapping = { date: 'Date', description: 'Description', amount: 'Amount', category: null, account: null };
    const expenseRow = parseRow({ Date: '2026-08-01', Description: 'Groceries', Amount: '-1200' }, mapping);
    expect(expenseRow.type).toBe('expense');
    expect(expenseRow.amount).toBe(1200);

    const incomeRow = parseRow({ Date: '2026-08-01', Description: 'Refund', Amount: '500' }, mapping);
    expect(incomeRow.type).toBe('income');
  });

  it('handles accounting-style negative amounts in parentheses', () => {
    const mapping = { date: 'Date', description: 'Description', amount: 'Amount', category: null, account: null };
    const row = parseRow({ Date: '2026-08-01', Description: 'Fee', Amount: '(99)' }, mapping);
    expect(row.type).toBe('expense');
    expect(row.amount).toBe(99);
  });

  it('returns null for a row missing a parseable date', () => {
    const mapping = { date: 'Date', amount: 'Amount', category: null, account: null };
    expect(parseRow({ Date: 'not-a-date', Amount: '100' }, mapping)).toBeNull();
  });

  it('returns null for a row with no usable amount/type (both debit and credit blank)', () => {
    const mapping = { date: 'Date', debit: 'Debit', credit: 'Credit', category: null, account: null };
    expect(parseRow({ Date: '2026-08-01', Debit: '', Credit: '' }, mapping)).toBeNull();
  });

  it('returns null when a zero-amount row has no real transaction to represent', () => {
    const mapping = { date: 'Date', amount: 'Amount', category: null, account: null };
    expect(parseRow({ Date: '2026-08-01', Amount: '0' }, mapping)).toBeNull();
  });
});
