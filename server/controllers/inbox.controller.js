const inboxService = require('../services/inbox.service');
const { ValidationError } = require('../utils/errors');

const connectGmail = async (req, res, next) => {
  try {
    const result = await inboxService.connectGmail(req.user._id, req.body.code);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

const disconnectGmail = async (req, res, next) => {
  try {
    await inboxService.disconnectGmail(req.user._id);
    res.status(200).json({ success: true, data: { status: 'disconnected' } });
  } catch (err) {
    next(err);
  }
};

const getGmailStatus = async (req, res, next) => {
  try {
    const status = await inboxService.getGmailStatus(req.user._id);
    res.status(200).json({ success: true, data: status });
  } catch (err) {
    next(err);
  }
};

const syncGmail = async (req, res, next) => {
  try {
    const result = await inboxService.syncGmail(req.user._id);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

const uploadStatement = async (req, res, next) => {
  try {
    if (!req.file) throw new ValidationError('No file uploaded.', 'file');
    const result = await inboxService.uploadStatement(req.user._id, req.file.buffer, {
      filename: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
    });
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

const getPendingCandidates = async (req, res, next) => {
  try {
    const candidates = await inboxService.getPendingCandidates(req.user._id);
    res.status(200).json({ success: true, data: { candidates } });
  } catch (err) {
    next(err);
  }
};

const confirmCandidate = async (req, res, next) => {
  try {
    const transaction = await inboxService.confirmCandidate(req.user._id, req.params.id);
    res.status(200).json({ success: true, data: { transaction } });
  } catch (err) {
    next(err);
  }
};

const rejectCandidate = async (req, res, next) => {
  try {
    await inboxService.rejectCandidate(req.user._id, req.params.id);
    res.status(200).json({ success: true, data: { status: 'rejected' } });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  connectGmail, disconnectGmail, getGmailStatus, syncGmail, uploadStatement,
  getPendingCandidates, confirmCandidate, rejectCandidate,
};
