# compressed/csv-import-and-documents.md
Routes: GET/POST/DELETE /api/v1/documents (multer memoryStorage, 20MB cap); POST /api/v1/expenses/import-csv/preview + /confirm — auth-scoped
Storage: GridFS via server/utils/gridfs.js (mongoose.mongo.GridFSBucket, bucketName 'documents') — no new object-storage provider, reuses existing Atlas connection
Model: Document (userId, filename, mimeType, size, gridFsFileId, status, source: upload/gmail_auto/pdf_import) — gridFsFileId stripped from every API response via document.controller.js's toSafeDocument
CSV: server/adapters/csvStatement.adapter.js — generic header-name column detection (FIELD_HINTS), quote-aware line splitting, debit/credit OR signed-amount with parentheses-negative support
Feature flag: FEATURE_FLAG_KEYS.CSV_TRANSACTION_IMPORT_ENABLED — fail-closed default (off until admin enables)
Pattern reference: document.service.js mirrors account.service.js's layered CRUD; inbox.service.js's uploadStatement now calls documentService.uploadDocument first (source: pdf_import) before parsing
Pages: client/src/components/inbox/{UploadDocumentCard,DocumentsList}.jsx on FinancialInbox; CsvImportModal.jsx (3-step: upload/preview → column-map → confirm) on Expenses
Gotcha: downloads go through authenticated apiClient blob-fetch, not a raw <a href> — cross-origin prod (Vercel/Render) won't send the httpOnly cookie on a plain link
Cascade: settings.service.js's deleteAccount (goes through documentService.deleteAllForUser, not documentRepo directly, to avoid orphaning GridFS blobs) /exportData extended for Document
