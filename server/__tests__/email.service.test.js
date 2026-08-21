const { EmailService } = require('../services/email.service');

function makeMocks() {
  return { resendAdapter: { sendEmail: jest.fn() } };
}

const USER = { _id: 'u1', name: 'Riiju', email: 'riiju@example.com' };

describe('EmailService.sendBudgetAlertEmail', () => {
  it('sends to the user\'s email with the category and percentage in the subject', async () => {
    const mocks = makeMocks();
    mocks.resendAdapter.sendEmail.mockResolvedValue({ id: 'email-1' });

    const service = new EmailService(mocks.resendAdapter);
    const result = await service.sendBudgetAlertEmail(USER, {
      category: 'Food & Dining', limit: 5000, spent: 4600, pct: 92, threshold: 90,
    });

    expect(result).toBe(true);
    const [call] = mocks.resendAdapter.sendEmail.mock.calls[0];
    expect(call.to).toBe('riiju@example.com');
    expect(call.subject).toContain('Food & Dining');
    expect(call.subject).toContain('92%');
    expect(call.html).toContain('Riiju');
    expect(call.html).toContain('₹5,000');
  });

  it('HTML-escapes the user\'s name before interpolating into the email body', async () => {
    const mocks = makeMocks();
    mocks.resendAdapter.sendEmail.mockResolvedValue({ id: 'email-1' });

    const service = new EmailService(mocks.resendAdapter);
    await service.sendBudgetAlertEmail(
      { ...USER, name: '<script>alert(1)</script>' },
      { category: 'Food & Dining', limit: 5000, spent: 4600, pct: 92, threshold: 90 }
    );

    const [call] = mocks.resendAdapter.sendEmail.mock.calls[0];
    expect(call.html).not.toContain('<script>');
    expect(call.html).toContain('&lt;script&gt;');
  });

  it('never throws when the email provider fails — degrades to false', async () => {
    const mocks = makeMocks();
    mocks.resendAdapter.sendEmail.mockRejectedValue(new Error('Resend API down'));

    const service = new EmailService(mocks.resendAdapter);
    const result = await service.sendBudgetAlertEmail(USER, {
      category: 'Food & Dining', limit: 5000, spent: 4600, pct: 92, threshold: 90,
    });

    expect(result).toBe(false);
  });
});

describe('EmailService.sendStockAlertEmail', () => {
  it('sends to the user\'s email with the ticker and threshold in the subject', async () => {
    const mocks = makeMocks();
    mocks.resendAdapter.sendEmail.mockResolvedValue({ id: 'email-2' });

    const service = new EmailService(mocks.resendAdapter);
    const result = await service.sendStockAlertEmail(USER, {
      ticker: 'RELIANCE.NS', stockName: 'Reliance Industries', currentPrice: 3010, direction: 'above', threshold: 2900,
    });

    expect(result).toBe(true);
    const [call] = mocks.resendAdapter.sendEmail.mock.calls[0];
    expect(call.to).toBe('riiju@example.com');
    expect(call.subject).toContain('RELIANCE.NS');
    expect(call.subject).toContain('above');
    expect(call.html).toContain('Reliance Industries');
    expect(call.html).toContain('₹3,010');
  });

  it('describes a below-threshold alert distinctly from an above-threshold one', async () => {
    const mocks = makeMocks();
    mocks.resendAdapter.sendEmail.mockResolvedValue({ id: 'email-3' });

    const service = new EmailService(mocks.resendAdapter);
    await service.sendStockAlertEmail(USER, {
      ticker: 'TCS.NS', stockName: 'TCS', currentPrice: 3400, direction: 'below', threshold: 3500,
    });

    const [call] = mocks.resendAdapter.sendEmail.mock.calls[0];
    expect(call.subject).toContain('below');
    expect(call.html).toContain('fallen below');
  });

  it('never throws when the email provider fails — degrades to false', async () => {
    const mocks = makeMocks();
    mocks.resendAdapter.sendEmail.mockRejectedValue(new Error('Resend API down'));

    const service = new EmailService(mocks.resendAdapter);
    const result = await service.sendStockAlertEmail(USER, {
      ticker: 'RELIANCE.NS', stockName: 'Reliance Industries', currentPrice: 3010, direction: 'above', threshold: 2900,
    });

    expect(result).toBe(false);
  });
});

describe('EmailService.sendIpoReminderEmail', () => {
  it('sends to the user\'s email with the IPO name in the subject and expected date in the body', async () => {
    const mocks = makeMocks();
    mocks.resendAdapter.sendEmail.mockResolvedValue({ id: 'email-4' });

    const service = new EmailService(mocks.resendAdapter);
    const result = await service.sendIpoReminderEmail(USER, {
      name: 'Alpha Corp', symbol: 'AAA', expectedDate: '2026-09-01', priceRange: '100-110',
    });

    expect(result).toBe(true);
    const [call] = mocks.resendAdapter.sendEmail.mock.calls[0];
    expect(call.to).toBe('riiju@example.com');
    expect(call.subject).toContain('Alpha Corp');
    expect(call.html).toContain('AAA');
    expect(call.html).toContain('100-110');
  });

  it('never throws when the email provider fails — degrades to false', async () => {
    const mocks = makeMocks();
    mocks.resendAdapter.sendEmail.mockRejectedValue(new Error('Resend API down'));

    const service = new EmailService(mocks.resendAdapter);
    const result = await service.sendIpoReminderEmail(USER, { name: 'Alpha Corp', symbol: 'AAA', expectedDate: '2026-09-01', priceRange: null });

    expect(result).toBe(false);
  });
});
