import { useState, useRef } from 'react';
import { FolderUp, Upload } from 'lucide-react';
import Card from '../common/Card';
import { useUploadDocument } from '../../hooks/useDocuments';

export default function UploadDocumentCard() {
  const uploadDocument = useUploadDocument();
  const [error, setError] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    setError(null);
    try {
      await uploadDocument.mutateAsync(file);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to upload this file.');
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  return (
    <Card tier="hero">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
        <FolderUp size={16} className="text-text-tertiary" aria-hidden="true" /> Upload Documents
      </h3>
      <p className="mt-2 text-xs text-text-secondary">
        Store any receipt, invoice, statement, or spreadsheet in your document vault, max 20MB per file.
        This just stores the file — it doesn't extract transactions.
      </p>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}
        role="button"
        tabIndex={0}
        aria-label="Upload a document"
        className={`mt-3 flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-dashed px-3 py-6 text-center transition-colors duration-fast ${
          dragActive ? 'border-accent bg-accent-subtle' : 'border-border-subtle hover:bg-border-subtle'
        }`}
      >
        <Upload size={18} className="text-text-tertiary" aria-hidden="true" />
        <p className="text-xs text-text-secondary">
          {uploadDocument.isPending ? 'Uploading…' : 'Drag a file here, or click to choose one'}
        </p>
        <input ref={inputRef} type="file" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
      </div>

      {error && <p role="alert" className="mt-2 text-xs text-negative">{error}</p>}
    </Card>
  );
}
