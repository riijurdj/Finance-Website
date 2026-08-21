const defaultGmailConnectionRepo = require('../repositories/gmailConnection.repository');
const defaultCandidateRepo = require('../repositories/transactionCandidate.repository');
const defaultTransactionRepo = require('../repositories/transaction.repository');
const defaultEventBus = require('../events/eventBus');
const defaultGmailAdapter = require('../adapters/gmail.adapter');
const defaultPdfAdapter = require('../adapters/pdfStatement.adapter');
const defaultDocumentService = require('./document.service');
const { getCategorizationStrategy } = require('../strategies/categorization');
const { isDuplicateTransaction } = require('./dedup.service');
const { encrypt, decrypt } = require('../utils/encryption');
const logger = require('../utils/logger');
const { ValidationError, ServiceUnavailableError } = require('../utils/errors');

const SYNC_WINDOW_DAYS = 30;
// Confirmed Transaction's `source` enum value per rawSource — see Transaction.model.js.
const SOURCE_TO_TRANSACTION_SOURCE = { gmail: 'gmail_auto', pdf: 'pdf_import' };

class InboxService {
  constructor(
    gmailConnectionRepo = defaultGmailConnectionRepo,
    candidateRepo = defaultCandidateRepo,
    transactionRepo = defaultTransactionRepo,
    eventBus = defaultEventBus,
    categorizer = getCategorizationStrategy(),
    gmailAdapter = defaultGmailAdapter,
    pdfAdapter = defaultPdfAdapter,
    documentService = defaultDocumentService
  ) {
    this.gmailConnectionRepo = gmailConnectionRepo;
    this.candidateRepo = candidateRepo;
    this.transactionRepo = transactionRepo;
    this.eventBus = eventBus;
    this.categorizer = categorizer;
    this.gmailAdapter = gmailAdapter;
    this.pdfAdapter = pdfAdapter;
    this.documentService = documentService;
  }

  async connectGmail(userId, code) {
    let tokens;
    try {
      tokens = await this.gmailAdapter.exchangeAuthCode(code);
    } catch (err) {
      logger.warn('Gmail auth code exchange failed', { error: err.message });
      throw new ServiceUnavailableError('Could not connect to Gmail. Please try again.');
    }
    if (!tokens.access_token) throw new ServiceUnavailableError('Could not connect to Gmail. Please try again.');

    await this.gmailConnectionRepo.upsertForUser(userId, {
      encryptedAccessToken: encrypt(tokens.access_token),
      encryptedRefreshToken: tokens.refresh_token ? encrypt(tokens.refresh_token) : null,
      accessTokenExpiresAt: new Date(tokens.expiry_date || Date.now() + 60 * 60 * 1000),
      grantedScope: tokens.scope || null,
      connectedAt: new Date(),
    });
    return { connected: true };
  }

  async getGmailStatus(userId) {
    const connection = await this.gmailConnectionRepo.findByUser(userId);
    return {
      connected: !!connection,
      connectedAt: connection?.connectedAt || null,
      lastSyncedAt: connection?.lastSyncedAt || null,
    };
  }

  async disconnectGmail(userId) {
    const connection = await this.gmailConnectionRepo.findByUser(userId);
    if (connection) {
      try {
        await this.gmailAdapter.revokeAccessToken(decrypt(connection.encryptedAccessToken));
      } catch (err) {
        // Best-effort — local disconnect below still succeeds even if Google's
        // revoke call fails (e.g. token already expired).
        logger.warn('Gmail token revoke failed, continuing with local disconnect', { error: err.message });
      }
    }
    await this.gmailConnectionRepo.deleteForUser(userId);
  }

  #decryptStoredTokens(connection) {
    try {
      return {
        accessToken: decrypt(connection.encryptedAccessToken),
        refreshToken: connection.encryptedRefreshToken ? decrypt(connection.encryptedRefreshToken) : null,
      };
    } catch (err) {
      throw new ServiceUnavailableError('Your Gmail connection is corrupted. Please reconnect Gmail.');
    }
  }

  async #getValidAccessToken(userId) {
    const connection = await this.gmailConnectionRepo.findByUser(userId);
    if (!connection) throw new ValidationError('Gmail is not connected yet.', 'gmail');
    const { accessToken, refreshToken } = this.#decryptStoredTokens(connection);

    try {
      const result = await this.gmailAdapter.getValidAccessToken({
        accessToken, refreshToken, expiresAt: connection.accessTokenExpiresAt,
      });
      if (result.refreshed) {
        await this.gmailConnectionRepo.upsertForUser(userId, {
          encryptedAccessToken: encrypt(result.accessToken),
          accessTokenExpiresAt: result.expiresAt,
        });
      }
      return result.accessToken;
    } catch (err) {
      logger.warn('Gmail access token refresh failed', { error: err.message });
      throw new ServiceUnavailableError('Your Gmail connection has expired. Please reconnect Gmail.');
    }
  }

  // Shared by both ingestion sources (Gmail here, PDF statement import below)
  // per 18_9sprint_product_plan.md Sprint 4's explicit instruction not to
  // duplicate the dedup/categorization/candidate-creation pipeline Sprint 3
  // built. `parsed` is the common shape both adapters produce: extractedAmount/
  // Type/Merchant/Date/confidence.
  async #createCandidate(userId, { rawSource, sourceMessageId, parsed, rawSnippet }) {
    const nearMatches = await this.transactionRepo.findNearMatches(userId, parsed.extractedAmount, parsed.extractedDate);
    if (isDuplicateTransaction(parsed.extractedMerchant, nearMatches)) return 'duplicate';

    const suggestedCategory = await this.categorizer.categorize(parsed.extractedMerchant || '', userId);
    await this.candidateRepo.create(userId, {
      rawSource,
      sourceMessageId: sourceMessageId || null,
      extractedAmount: parsed.extractedAmount,
      extractedType: parsed.extractedType,
      extractedMerchant: parsed.extractedMerchant,
      extractedDate: parsed.extractedDate,
      suggestedCategory,
      confidence: parsed.confidence,
      rawSnippet: (rawSnippet || '').slice(0, 300),
    });
    return 'created';
  }

  // Idempotency check shared by both sources — Gmail uses the message id,
  // PDF import uses a content-derived row hash (see pdfStatement.adapter.js's
  // rowKey) so re-uploading the same statement before reviewing its
  // candidates doesn't create duplicates. Checked before parsing so an
  // already-processed item is skipped cheaply, without redoing extraction.
  async #alreadySeen(userId, sourceMessageId) {
    return !!(sourceMessageId && await this.candidateRepo.findBySourceMessageId(userId, sourceMessageId));
  }

  async syncGmail(userId) {
    const accessToken = await this.#getValidAccessToken(userId);
    const sinceDate = new Date(Date.now() - SYNC_WINDOW_DAYS * 24 * 60 * 60 * 1000);

    let emails;
    try {
      emails = await this.gmailAdapter.fetchRecentBankEmails(accessToken, sinceDate);
    } catch (err) {
      logger.warn('Gmail message fetch failed', { error: err.message });
      throw new ServiceUnavailableError('Could not fetch Gmail messages right now. Please try again shortly.');
    }

    const counts = { scanned: emails.length, created: 0, duplicate: 0, alreadySeen: 0, unparseable: 0 };
    for (const email of emails) {
      if (await this.#alreadySeen(userId, email.id)) {
        counts.alreadySeen += 1;
        continue;
      }
      const parsed = this.gmailAdapter.parseTransactionEmail(email);
      if (!parsed) {
        counts.unparseable += 1;
        continue;
      }
      const outcome = await this.#createCandidate(userId, { rawSource: 'gmail', sourceMessageId: email.id, parsed, rawSnippet: email.snippet });
      counts[outcome] += 1;
    }

    await this.gmailConnectionRepo.upsertForUser(userId, { lastSyncedAt: new Date() });
    return counts;
  }

  async uploadStatement(userId, fileBuffer, fileMeta = {}) {
    // Sprint 2 — persist the original bytes FIRST, before any parsing is
    // attempted, so an audit trail exists even for a file that turns out to
    // be unparseable or an unsupported format (matches the Ledgerly-inspired
    // spec's "store original file in R2 first" ordering). A persistence
    // failure here is not swallowed — if we can't even store the file, the
    // upload should fail loudly rather than silently skip straight to
    // parsing an un-audited buffer.
    await this.documentService.uploadDocument(userId, {
      buffer: fileBuffer,
      filename: fileMeta.filename || 'statement.pdf',
      mimeType: fileMeta.mimeType || 'application/pdf',
      size: fileMeta.size ?? fileBuffer.length,
      source: 'pdf_import',
      status: 'stored',
    });

    let text;
    try {
      text = await this.pdfAdapter.extractText(fileBuffer);
    } catch (err) {
      logger.warn('PDF text extraction failed', { error: err.message });
      throw new ValidationError('Could not read this PDF. Make sure it is a valid, non-password-protected file.', 'file');
    }

    const format = this.pdfAdapter.detectBankFormat(text);
    if (!format) {
      throw new ValidationError('Unsupported bank statement format. Currently supported: HDFC Bank savings account statements.', 'file');
    }

    const rows = this.pdfAdapter.parseStatementText(text, format);
    const counts = { scanned: rows.length, created: 0, duplicate: 0, alreadySeen: 0, unparseable: 0 };
    for (const row of rows) {
      if (await this.#alreadySeen(userId, row.rowKey)) {
        counts.alreadySeen += 1;
        continue;
      }
      const outcome = await this.#createCandidate(userId, { rawSource: 'pdf', sourceMessageId: row.rowKey, parsed: row, rawSnippet: row.rawLine });
      counts[outcome] += 1;
    }
    return counts;
  }

  async getPendingCandidates(userId) {
    return this.candidateRepo.findPendingForUser(userId);
  }

  async confirmCandidate(userId, id) {
    const candidate = await this.candidateRepo.requireById(userId, id);
    if (candidate.status !== 'pending') throw new ValidationError('This item has already been reviewed.', 'status');

    const transaction = await this.transactionRepo.create(userId, {
      type: candidate.extractedType,
      amount: candidate.extractedAmount,
      category: candidate.suggestedCategory,
      description: candidate.extractedMerchant,
      date: candidate.extractedDate,
      aiCategorized: true,
      source: SOURCE_TO_TRANSACTION_SOURCE[candidate.rawSource] || 'manual',
    });

    await this.candidateRepo.updateById(userId, id, { status: 'confirmed' });
    this.eventBus.emit('transaction.created', { userId, transactionId: transaction._id });
    return transaction;
  }

  async rejectCandidate(userId, id) {
    const candidate = await this.candidateRepo.requireById(userId, id);
    if (candidate.status !== 'pending') throw new ValidationError('This item has already been reviewed.', 'status');
    await this.candidateRepo.updateById(userId, id, { status: 'rejected' });
  }
}

const inboxService = new InboxService();
module.exports = inboxService;
module.exports.InboxService = InboxService;
