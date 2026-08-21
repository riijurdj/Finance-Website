const documentService = require('../services/document.service');
const { ValidationError } = require('../utils/errors');

// gridFsFileId is an internal storage reference (used only by document.
// service.js to stream/delete the blob) — never surfaced to the client, same
// posture as settings.service.js's exportData stripping it from the export.
function toSafeDocument({ gridFsFileId, ...safe }) {
  return safe;
}

const getDocuments = async (req, res, next) => {
  try {
    const documents = await documentService.getDocuments(req.user._id);
    res.status(200).json({ success: true, data: { documents: documents.map(toSafeDocument) } });
  } catch (err) {
    next(err);
  }
};

const uploadDocument = async (req, res, next) => {
  try {
    if (!req.file) throw new ValidationError('No file uploaded.', 'file');
    const document = await documentService.uploadDocument(req.user._id, {
      buffer: req.file.buffer,
      filename: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      source: 'upload',
    });
    res.status(201).json({ success: true, data: { document: toSafeDocument(document) } });
  } catch (err) {
    next(err);
  }
};

const downloadDocument = async (req, res, next) => {
  try {
    const { doc, stream } = await documentService.getDownloadStream(req.user._id, req.params.id);
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${doc.filename}"`);
    stream.on('error', next);
    stream.pipe(res);
  } catch (err) {
    next(err);
  }
};

const deleteDocument = async (req, res, next) => {
  try {
    await documentService.deleteDocument(req.user._id, req.params.id);
    res.status(200).json({ success: true, data: { status: 'deleted' } });
  } catch (err) {
    next(err);
  }
};

module.exports = { getDocuments, uploadDocument, downloadDocument, deleteDocument };
