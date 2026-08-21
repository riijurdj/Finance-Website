import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;

  return (
    <div className="mt-4 flex items-center justify-center gap-3">
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
        className="rounded-md p-1.5 text-text-secondary transition-colors duration-fast hover:bg-border-subtle disabled:opacity-30"
      >
        <ChevronLeft size={16} />
      </button>
      <span className="tabular-nums text-sm text-text-secondary">Page {page} of {totalPages}</span>
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next page"
        className="rounded-md p-1.5 text-text-secondary transition-colors duration-fast hover:bg-border-subtle disabled:opacity-30"
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
