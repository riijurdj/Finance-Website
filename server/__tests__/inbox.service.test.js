const { InboxService } = require('../services/inbox.service');
const { encrypt } = require('../utils/encryption');

function makeMocks() {
  return {
    gmailConnectionRepo: {
      findByUser: jest.fn(),
      upsertForUser: jest.fn().mockResolvedValue(true),
      deleteForUser: jest.fn().mockResolvedValue(true),
    },
    candidateRepo: {
      findBySourceMessageId: jest.fn(),
      findPendingForUser: jest.fn(),
      create: jest.fn(),
      requireById: jest.fn(),
      updateById: jest.fn(),
    },
    transactionRepo: {
      findNearMatches: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
    },
    eventBus: { emit: jest.fn() },
    categorizer: { categorize: jest.fn().mockResolvedValue('Food & Dining') },
    gmailAdapter: {
      exchangeAuthCode: jest.fn(),
      getValidAccessToken: jest.fn(),
      revokeAccessToken: jest.fn(),
      fetchRecentBankEmails: jest.fn(),
      parseTransactionEmail: jest.fn(),
    },
    pdfAdapter: {
      extractText: jest.fn(),
      detectBankFormat: jest.fn(),
      parseStatementText: jest.fn(),
    },
    documentService: {
      uploadDocument: jest.fn().mockResolvedValue({ _id: 'doc1' }),
    },
  };
}

function makeService(mocks) {
  return new InboxService(
    mocks.gmailConnectionRepo, mocks.candidateRepo, mocks.transactionRepo,
    mocks.eventBus, mocks.categorizer, mocks.gmailAdapter, mocks.pdfAdapter, mocks.documentService
  );
}

describe('InboxService.connectGmail', () => {
  it('stores tokens encrypted, never in plaintext', async () => {
    const mocks = makeMocks();
    mocks.gmailAdapter.exchangeAuthCode.mockResolvedValue({
      access_token: 'real-access-token', refresh_token: 'real-refresh-token', expiry_date: Date.now() + 3600000, scope: 'gmail.readonly',
    });

    const service = makeService(mocks);
    await service.connectGmail('u1', 'auth-code-123');

    const stored = mocks.gmailConnectionRepo.upsertForUser.mock.calls[0][1];
    expect(stored.encryptedAccessToken).not.toContain('real-access-token');
    expect(stored.encryptedRefreshToken).not.toContain('real-refresh-token');
  });

  it('throws ServiceUnavailableError when the code exchange fails', async () => {
    const mocks = makeMocks();
    mocks.gmailAdapter.exchangeAuthCode.mockRejectedValue(new Error('invalid_grant'));

    const service = makeService(mocks);
    await expect(service.connectGmail('u1', 'bad-code')).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
  });
});

describe('InboxService.syncGmail', () => {
  function connectedMocks() {
    const mocks = makeMocks();
    mocks.gmailConnectionRepo.findByUser.mockResolvedValue({
      encryptedAccessToken: encrypt('valid-access-token'),
      encryptedRefreshToken: encrypt('valid-refresh-token'),
      accessTokenExpiresAt: new Date(Date.now() + 3600000),
    });
    mocks.gmailAdapter.getValidAccessToken.mockResolvedValue({
      accessToken: 'valid-access-token', expiresAt: new Date(Date.now() + 3600000), refreshed: false,
    });
    return mocks;
  }

  it('throws a ValidationError when Gmail is not connected', async () => {
    const mocks = makeMocks();
    mocks.gmailConnectionRepo.findByUser.mockResolvedValue(null);

    const service = makeService(mocks);
    await expect(service.syncGmail('u1')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('creates a candidate for a new, non-duplicate, parseable email', async () => {
    const mocks = connectedMocks();
    mocks.gmailAdapter.fetchRecentBankEmails.mockResolvedValue([
      { id: 'msg1', subject: 'Debit Alert', snippet: 'Rs.487 debited to SWIGGY', from: 'alerts@hdfcbank.net', date: new Date() },
    ]);
    mocks.candidateRepo.findBySourceMessageId.mockResolvedValue(null);
    mocks.gmailAdapter.parseTransactionEmail.mockReturnValue({
      extractedAmount: 487, extractedType: 'expense', extractedMerchant: 'SWIGGY', extractedDate: new Date(), confidence: 'high',
    });

    const service = makeService(mocks);
    const result = await service.syncGmail('u1');

    expect(result).toMatchObject({ scanned: 1, created: 1, duplicate: 0, alreadySeen: 0, unparseable: 0 });
    expect(mocks.candidateRepo.create).toHaveBeenCalledWith('u1', expect.objectContaining({
      rawSource: 'gmail', sourceMessageId: 'msg1', extractedMerchant: 'SWIGGY',
    }));
    expect(mocks.gmailConnectionRepo.upsertForUser).toHaveBeenCalledWith('u1', expect.objectContaining({ lastSyncedAt: expect.any(Date) }));
  });

  it('skips an email already seen in a prior sync (idempotency)', async () => {
    const mocks = connectedMocks();
    mocks.gmailAdapter.fetchRecentBankEmails.mockResolvedValue([
      { id: 'msg1', subject: 'x', snippet: 'x', from: 'x', date: new Date() },
    ]);
    mocks.candidateRepo.findBySourceMessageId.mockResolvedValue({ _id: 'existing-candidate' });

    const service = makeService(mocks);
    const result = await service.syncGmail('u1');

    expect(result.alreadySeen).toBe(1);
    expect(mocks.candidateRepo.create).not.toHaveBeenCalled();
  });

  it('skips an email that duplicates an existing confirmed transaction', async () => {
    const mocks = connectedMocks();
    mocks.gmailAdapter.fetchRecentBankEmails.mockResolvedValue([
      { id: 'msg1', subject: 'x', snippet: 'x', from: 'x', date: new Date() },
    ]);
    mocks.candidateRepo.findBySourceMessageId.mockResolvedValue(null);
    mocks.gmailAdapter.parseTransactionEmail.mockReturnValue({
      extractedAmount: 487, extractedType: 'expense', extractedMerchant: 'SWIGGY', extractedDate: new Date(), confidence: 'high',
    });
    mocks.transactionRepo.findNearMatches.mockResolvedValue([{ description: 'Swiggy order' }]);

    const service = makeService(mocks);
    const result = await service.syncGmail('u1');

    expect(result.duplicate).toBe(1);
    expect(mocks.candidateRepo.create).not.toHaveBeenCalled();
  });

  it('skips an email that cannot be parsed as a transaction', async () => {
    const mocks = connectedMocks();
    mocks.gmailAdapter.fetchRecentBankEmails.mockResolvedValue([
      { id: 'msg1', subject: 'OTP', snippet: 'Your OTP is 1234', from: 'x', date: new Date() },
    ]);
    mocks.candidateRepo.findBySourceMessageId.mockResolvedValue(null);
    mocks.gmailAdapter.parseTransactionEmail.mockReturnValue(null);

    const service = makeService(mocks);
    const result = await service.syncGmail('u1');

    expect(result.unparseable).toBe(1);
    expect(mocks.candidateRepo.create).not.toHaveBeenCalled();
  });
});

describe('InboxService.uploadStatement', () => {
  const sampleRow = {
    extractedAmount: 487, extractedType: 'expense', extractedMerchant: 'SWIGGY',
    extractedDate: new Date(), confidence: 'high', rawLine: '01/08/26 ...', rowKey: 'row-hash-1',
  };

  it('throws a ValidationError for an unrecognized bank format', async () => {
    const mocks = makeMocks();
    mocks.pdfAdapter.extractText.mockResolvedValue('some unrelated PDF text');
    mocks.pdfAdapter.detectBankFormat.mockReturnValue(null);

    const service = makeService(mocks);
    await expect(service.uploadStatement('u1', Buffer.from('fake'))).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mocks.candidateRepo.create).not.toHaveBeenCalled();
  });

  it('throws a ValidationError when the PDF cannot be read at all', async () => {
    const mocks = makeMocks();
    mocks.pdfAdapter.extractText.mockRejectedValue(new Error('invalid PDF structure'));

    const service = makeService(mocks);
    await expect(service.uploadStatement('u1', Buffer.from('fake'))).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('creates a candidate for each new, non-duplicate row', async () => {
    const mocks = makeMocks();
    mocks.pdfAdapter.extractText.mockResolvedValue('hdfc statement text');
    mocks.pdfAdapter.detectBankFormat.mockReturnValue('hdfc_savings');
    mocks.pdfAdapter.parseStatementText.mockReturnValue([sampleRow]);
    mocks.candidateRepo.findBySourceMessageId.mockResolvedValue(null);

    const service = makeService(mocks);
    const result = await service.uploadStatement('u1', Buffer.from('fake'));

    expect(result).toMatchObject({ scanned: 1, created: 1, duplicate: 0, alreadySeen: 0 });
    expect(mocks.candidateRepo.create).toHaveBeenCalledWith('u1', expect.objectContaining({
      rawSource: 'pdf', sourceMessageId: 'row-hash-1', extractedMerchant: 'SWIGGY',
    }));
  });

  it('skips a row already imported from a prior upload of the same statement (idempotency)', async () => {
    const mocks = makeMocks();
    mocks.pdfAdapter.extractText.mockResolvedValue('hdfc statement text');
    mocks.pdfAdapter.detectBankFormat.mockReturnValue('hdfc_savings');
    mocks.pdfAdapter.parseStatementText.mockReturnValue([sampleRow]);
    mocks.candidateRepo.findBySourceMessageId.mockResolvedValue({ _id: 'existing' });

    const service = makeService(mocks);
    const result = await service.uploadStatement('u1', Buffer.from('fake'));

    expect(result.alreadySeen).toBe(1);
    expect(mocks.candidateRepo.create).not.toHaveBeenCalled();
  });

  it('skips a row that duplicates a transaction already imported via Gmail', async () => {
    const mocks = makeMocks();
    mocks.pdfAdapter.extractText.mockResolvedValue('hdfc statement text');
    mocks.pdfAdapter.detectBankFormat.mockReturnValue('hdfc_savings');
    mocks.pdfAdapter.parseStatementText.mockReturnValue([sampleRow]);
    mocks.candidateRepo.findBySourceMessageId.mockResolvedValue(null);
    mocks.transactionRepo.findNearMatches.mockResolvedValue([{ description: 'SWIGGY BANGALORE' }]);

    const service = makeService(mocks);
    const result = await service.uploadStatement('u1', Buffer.from('fake'));

    expect(result.duplicate).toBe(1);
    expect(mocks.candidateRepo.create).not.toHaveBeenCalled();
  });
});

describe('InboxService.confirmCandidate', () => {
  it('creates a real Transaction with source gmail_auto and marks the candidate confirmed', async () => {
    const mocks = makeMocks();
    mocks.candidateRepo.requireById.mockResolvedValue({
      _id: 'c1', status: 'pending', rawSource: 'gmail', extractedType: 'expense',
      extractedAmount: 487, extractedMerchant: 'SWIGGY', extractedDate: new Date(), suggestedCategory: 'Food & Dining',
    });
    mocks.transactionRepo.create.mockResolvedValue({ _id: 't1' });

    const service = makeService(mocks);
    await service.confirmCandidate('u1', 'c1');

    expect(mocks.transactionRepo.create).toHaveBeenCalledWith('u1', expect.objectContaining({ source: 'gmail_auto', amount: 487 }));
    expect(mocks.candidateRepo.updateById).toHaveBeenCalledWith('u1', 'c1', { status: 'confirmed' });
    expect(mocks.eventBus.emit).toHaveBeenCalledWith('transaction.created', { userId: 'u1', transactionId: 't1' });
  });

  it('creates a real Transaction with source pdf_import for a PDF-sourced candidate', async () => {
    const mocks = makeMocks();
    mocks.candidateRepo.requireById.mockResolvedValue({
      _id: 'c2', status: 'pending', rawSource: 'pdf', extractedType: 'expense',
      extractedAmount: 5000, extractedMerchant: 'HDFC ATM MG ROAD', extractedDate: new Date(), suggestedCategory: 'Other',
    });
    mocks.transactionRepo.create.mockResolvedValue({ _id: 't2' });

    const service = makeService(mocks);
    await service.confirmCandidate('u1', 'c2');

    expect(mocks.transactionRepo.create).toHaveBeenCalledWith('u1', expect.objectContaining({ source: 'pdf_import', amount: 5000 }));
  });

  it('rejects confirming a candidate that was already reviewed', async () => {
    const mocks = makeMocks();
    mocks.candidateRepo.requireById.mockResolvedValue({ _id: 'c1', status: 'confirmed' });

    const service = makeService(mocks);
    await expect(service.confirmCandidate('u1', 'c1')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mocks.transactionRepo.create).not.toHaveBeenCalled();
  });
});

describe('InboxService.rejectCandidate', () => {
  it('marks a pending candidate rejected without creating a transaction', async () => {
    const mocks = makeMocks();
    mocks.candidateRepo.requireById.mockResolvedValue({ _id: 'c1', status: 'pending' });

    const service = makeService(mocks);
    await service.rejectCandidate('u1', 'c1');

    expect(mocks.candidateRepo.updateById).toHaveBeenCalledWith('u1', 'c1', { status: 'rejected' });
    expect(mocks.transactionRepo.create).not.toHaveBeenCalled();
  });
});
