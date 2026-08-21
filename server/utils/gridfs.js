const mongoose = require('mongoose');

// Sprint 2 (CSV Import + Document Persistence) — original uploaded file
// bytes are stored here instead of the previous parse-then-discard posture
// (see pdfStatement.adapter.js's original comment). GridFS was chosen over a
// new cloud bucket (S3/R2) specifically to avoid provisioning new
// infrastructure/credentials this project doesn't already have — it reuses
// the existing MongoDB Atlas connection, one bucket ('documents') shared
// across all users, every read/write already userId-scoped one layer up in
// document.service.js.
const BUCKET_NAME = 'documents';

// Lazily created — must not run before mongoose.connect() has resolved.
let bucket = null;
function getBucket() {
  if (!bucket) {
    bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: BUCKET_NAME });
  }
  return bucket;
}

function uploadBuffer(buffer, filename, metadata) {
  return new Promise((resolve, reject) => {
    const uploadStream = getBucket().openUploadStream(filename, { metadata });
    uploadStream.on('error', reject);
    uploadStream.on('finish', () => resolve(uploadStream.id));
    uploadStream.end(buffer);
  });
}

function openDownloadStream(fileId) {
  return getBucket().openDownloadStream(fileId);
}

async function deleteFile(fileId) {
  try {
    await getBucket().delete(fileId);
  } catch (err) {
    // Already gone (e.g. a retried delete, or metadata/blob got out of sync)
    // — not a reason to fail the caller's own delete/cascade operation.
    if (!/file.*not found/i.test(err.message)) throw err;
  }
}

module.exports = { uploadBuffer, openDownloadStream, deleteFile };
