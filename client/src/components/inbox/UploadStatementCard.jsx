import { useState, useRef } from 'react';
import { FileText, Upload } from 'lucide-react';
import Card from '../common/Card';
import { useUploadStatement } from '../../hooks/useInbox';

function summarize(result) {
  const alreadyKnown = result.duplicate + result.alreadySeen;
  return `Parsed ${result.scanned} transaction${result.scanned === 1 ? '' : 's'} · ${result.created} new · ${alreadyKnown} already exist (skipped)`;
}

export default function UploadStatementCard() {
  const uploadStatement = useUploadStatement();
  const [error, setError] = useState(null);
  const [summary, setSummary] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    setError(null);
    setSummary(null);
    try {
      const result = await uploadStatement.mutateAsync(file);
      setSummary(summarize(result));
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to parse statement.');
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
        <FileText size={16} className="text-text-tertiary" aria-hidden="true" /> Upload Statement
      </h3>
      <p className="mt-2 text-xs text-text-secondary">
        Upload a bank statement PDF to find transactions. Currently supports HDFC Bank savings account statements.
      </p>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}
        role="button"
        tabIndex={0}
        aria-label="Upload bank statement PDF"
        className={`mt-3 flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-dashed px-3 py-6 text-center transition-colors duration-fast ${
          dragActive ? 'border-accent bg-accent-subtle' : 'border-border-subtle hover:bg-border-subtle'
        }`}
      >
        <Upload size={18} className="text-text-tertiary" aria-hidden="true" />
        <p className="text-xs text-text-secondary">
          {uploadStatement.isPending ? 'Detecting bank and parsing transactions…' : 'Drag a PDF here, or click to choose a file'}
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>

      {summary && <p className="mt-2 text-xs text-text-secondary">{summary}</p>}
      {error && <p role="alert" className="mt-2 text-xs text-negative">{error}</p>}
    </Card>
  );
}
