import { useState, useRef } from 'react';
import { FileSpreadsheet, Upload } from 'lucide-react';
import Card from '../common/Card';
import { useImportCsv } from '../../hooks/usePortfolio';

function summarize(result) {
  const importedCount = result.imported.length;
  const skippedCount = result.skipped.length;
  return `${importedCount} new holding${importedCount === 1 ? '' : 's'} imported` +
    (skippedCount > 0 ? ` · ${skippedCount} already in your portfolio (skipped)` : '');
}

export default function ImportCsvCard() {
  const importCsv = useImportCsv();
  const [error, setError] = useState(null);
  const [summary, setSummary] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    setError(null);
    setSummary(null);
    try {
      const result = await importCsv.mutateAsync(file);
      setSummary(summarize(result));
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to import this CSV.');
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
        <FileSpreadsheet size={16} className="text-text-tertiary" aria-hidden="true" /> Import from Broker
      </h3>
      <p className="mt-2 text-xs text-text-secondary">
        Upload a Zerodha Console holdings export (CSV) to add your holdings automatically. Existing tickers are skipped, never overwritten.
      </p>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}
        role="button"
        tabIndex={0}
        aria-label="Upload broker holdings CSV"
        className={`mt-3 flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-dashed px-3 py-6 text-center transition-colors duration-fast ${
          dragActive ? 'border-accent bg-accent-subtle' : 'border-border-subtle hover:bg-border-subtle'
        }`}
      >
        <Upload size={18} className="text-text-tertiary" aria-hidden="true" />
        <p className="text-xs text-text-secondary">
          {importCsv.isPending ? 'Parsing holdings…' : 'Drag a CSV here, or click to choose a file'}
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>

      {summary && <p className="mt-2 text-xs text-text-secondary">{summary}</p>}
      {error && <p role="alert" className="mt-2 text-xs text-negative">{error}</p>}
    </Card>
  );
}
