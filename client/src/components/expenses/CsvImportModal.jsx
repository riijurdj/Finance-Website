import { useState } from 'react';
import Modal from '../common/Modal';
import { usePreviewCsvImport, useImportCsv } from '../../hooks/useCsvImport';

const MAPPING_FIELDS = [
  { key: 'date', label: 'Date', required: true },
  { key: 'description', label: 'Description' },
  { key: 'amount', label: 'Amount (signed)' },
  { key: 'debit', label: 'Debit' },
  { key: 'credit', label: 'Credit' },
  { key: 'category', label: 'Category' },
  { key: 'account', label: 'Account' },
];

export default function CsvImportModal({ onClose }) {
  const preview = usePreviewCsvImport();
  const importCsv = useImportCsv();
  const [file, setFile] = useState(null);
  const [mapping, setMapping] = useState(null);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const handleFileChange = async (e) => {
    const chosen = e.target.files?.[0];
    if (!chosen) return;
    setFile(chosen);
    setError(null);
    setResult(null);
    try {
      const data = await preview.mutateAsync(chosen);
      setMapping(data.suggestedMapping);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to read this CSV.');
      setMapping(null);
    }
  };

  const handleMappingChange = (field, value) => {
    setMapping((prev) => ({ ...prev, [field]: value || null }));
  };

  const handleImport = async () => {
    setError(null);
    try {
      const data = await importCsv.mutateAsync({ file, mapping });
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to import this CSV.');
    }
  };

  const headers = preview.data?.headers || [];
  const hasNeitherAmountNorDebitCredit = mapping && !mapping.amount && !mapping.debit && !mapping.credit;
  const canImport = mapping?.date && !hasNeitherAmountNorDebitCredit;

  return (
    <Modal title="Import bank statement (CSV)" onClose={onClose}>
      {result ? (
        <div>
          <p className="text-sm text-text-primary">
            {result.inserted} new transaction{result.inserted === 1 ? '' : 's'} imported
            {result.duplicate > 0 && ` · ${result.duplicate} already existed (skipped)`}
            {result.skipped > 0 && ` · ${result.skipped} row${result.skipped === 1 ? '' : 's'} couldn't be read`}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-4 w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97]"
          >
            Done
          </button>
        </div>
      ) : (
        <>
          {error && <p role="alert" className="mb-3 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">{error}</p>}

          {!mapping && (
            <div>
              <label htmlFor="csv-file" className="mb-1 block text-sm font-medium text-text-secondary">
                Choose a CSV bank or card statement
              </label>
              <input
                id="csv-file" type="file" accept=".csv,text/csv" onChange={handleFileChange}
                className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary file:mr-3 file:rounded-md file:border-0 file:bg-border-subtle file:px-3 file:py-1.5 file:text-sm"
              />
              {preview.isPending && <p className="mt-2 text-xs text-text-tertiary">Reading columns…</p>}
            </div>
          )}

          {mapping && (
            <div className="flex flex-col gap-3">
              <p className="text-xs text-text-secondary">
                Match each field to a column from your file. Leave a field unmatched if your statement doesn't have it.
                Provide either Amount (signed) or both Debit/Credit.
              </p>
              {MAPPING_FIELDS.map(({ key, label, required }) => (
                <div key={key}>
                  <label htmlFor={`map-${key}`} className="mb-1 block text-xs font-medium text-text-secondary">
                    {label}{required && ' *'}
                  </label>
                  <select
                    id={`map-${key}`}
                    value={mapping[key] || ''}
                    onChange={(e) => handleMappingChange(key, e.target.value)}
                    className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
                  >
                    <option value="">— none —</option>
                    {headers.map((h) => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>
              ))}

              <button
                type="button"
                onClick={handleImport}
                disabled={!canImport || importCsv.isPending}
                className="mt-2 w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
              >
                {importCsv.isPending ? 'Importing…' : 'Import'}
              </button>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
