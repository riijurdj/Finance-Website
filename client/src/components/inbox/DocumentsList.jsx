import { FileText, Download, Trash2 } from 'lucide-react';
import Card from '../common/Card';
import Skeleton from '../common/Skeleton';
import EmptyState from '../common/EmptyState';
import ErrorState from '../common/ErrorState';
import { formatIST } from '../../utils/date';
import { useDocuments, useDownloadDocument, useDeleteDocument } from '../../hooks/useDocuments';

const SOURCE_LABELS = { upload: 'Manual upload', gmail_auto: 'Gmail', pdf_import: 'Statement import' };
const STATUS_STYLES = {
  stored: 'bg-positive-bg text-positive',
  queued: 'bg-border-subtle text-text-secondary',
  review: 'bg-warning-bg text-warning',
};

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DocumentsList() {
  const { data: documents, isLoading, isError, refetch } = useDocuments();
  const downloadDocument = useDownloadDocument();
  const deleteDocument = useDeleteDocument();

  const handleDelete = (id, filename) => {
    if (window.confirm(`Delete "${filename}"? This cannot be undone.`)) {
      deleteDocument.mutate(id);
    }
  };

  return (
    <Card tier="hero">
      <h3 className="mb-3 text-sm font-semibold text-text-primary">Document Vault</h3>
      {isError ? (
        <ErrorState message="Couldn't load your documents." onRetry={refetch} />
      ) : isLoading ? (
        <div className="flex flex-col gap-2">{[1, 2].map((i) => <Skeleton key={i} shape="row" />)}</div>
      ) : documents.length === 0 ? (
        <EmptyState icon={FileText} message="No documents yet. Upload a file or add one to your Drive inbox." />
      ) : (
        <div className="flex flex-col divide-y divide-border-subtle">
          {documents.map((doc) => (
            <div key={doc._id} className="flex items-center gap-3 py-3">
              <FileText size={18} className="shrink-0 text-text-tertiary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-text-primary">{doc.filename}</p>
                <p className="text-xs text-text-tertiary">
                  {formatBytes(doc.size)} · {SOURCE_LABELS[doc.source] || doc.source} · {formatIST(doc.createdAt)}
                </p>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide ${STATUS_STYLES[doc.status]}`}>
                {doc.status}
              </span>
              <button
                type="button"
                onClick={() => downloadDocument.mutate({ id: doc._id, filename: doc.filename })}
                aria-label={`Download ${doc.filename}`}
                className="shrink-0 rounded-md p-1.5 text-text-tertiary transition-colors duration-fast hover:text-text-primary"
              >
                <Download size={14} />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(doc._id, doc.filename)}
                aria-label={`Delete ${doc.filename}`}
                className="shrink-0 rounded-md p-1.5 text-text-tertiary transition-colors duration-fast hover:text-negative"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
