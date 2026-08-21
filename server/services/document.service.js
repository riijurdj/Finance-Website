const defaultDocumentRepo = require('../repositories/document.repository');
const gridfs = require('../utils/gridfs');
const { ValidationError } = require('../utils/errors');
const { MAX_DOCUMENT_SIZE_BYTES } = require('../config/constants');

class DocumentService {
  constructor(documentRepo = defaultDocumentRepo, gridfsClient = gridfs) {
    this.documentRepo = documentRepo;
    this.gridfsClient = gridfsClient;
  }

  async uploadDocument(userId, { buffer, filename, mimeType, size, source = 'upload', status = 'stored' }) {
    if (size > MAX_DOCUMENT_SIZE_BYTES) {
      throw new ValidationError('File is too large (max 20MB).', 'file');
    }
    const gridFsFileId = await this.gridfsClient.uploadBuffer(buffer, filename, { userId: String(userId) });
    return this.documentRepo.create(userId, { filename, mimeType, size, gridFsFileId, source, status });
  }

  async getDocuments(userId) {
    return this.documentRepo.findAllForUser(userId);
  }

  async getDownloadStream(userId, id) {
    const doc = await this.documentRepo.requireById(userId, id);
    return { doc, stream: this.gridfsClient.openDownloadStream(doc.gridFsFileId) };
  }

  async deleteDocument(userId, id) {
    const doc = await this.documentRepo.requireById(userId, id);
    await this.gridfsClient.deleteFile(doc.gridFsFileId);
    await this.documentRepo.deleteById(userId, id);
  }

  // Used by settings.service.js's account-deletion cascade — a plain
  // Document.deleteMany would only remove the metadata rows and orphan
  // every GridFS blob, so each file is deleted individually first.
  async deleteAllForUser(userId) {
    // limit: 0 is Mongo's own "no limit" sentinel (not JS's Infinity, which
    // the driver can't encode as a BSON int32) — see
    // document.repository.js's findAllForUser.
    const docs = await this.documentRepo.findAllForUser(userId, 0);
    await Promise.all(docs.map((doc) => this.gridfsClient.deleteFile(doc.gridFsFileId)));
    await this.documentRepo.deleteAllForUser(userId);
  }
}

const documentService = new DocumentService();
module.exports = documentService;
module.exports.DocumentService = DocumentService;
