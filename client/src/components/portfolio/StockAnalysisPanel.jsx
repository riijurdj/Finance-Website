import { Sparkles } from 'lucide-react';
import Card from '../common/Card';
import { useAnalyzeStock } from '../../hooks/useAI';

export default function StockAnalysisPanel({ ticker }) {
  const analyze = useAnalyzeStock();

  return (
    <Card tier="thin">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-accent" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-text-primary">AI Stock Analysis</h3>
        </div>
        <button
          type="button"
          onClick={() => analyze.mutate(ticker)}
          disabled={analyze.isPending || !ticker}
          className="shrink-0 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
        >
          {analyze.isPending ? 'Analyzing…' : 'Analyze this stock'}
        </button>
      </div>

      {analyze.isError && (
        <p className="mt-3 text-xs text-negative">
          {analyze.error?.response?.data?.error?.message || 'Analysis failed. Try again.'}
        </p>
      )}

      {analyze.isSuccess && (
        <div className="mt-3 flex flex-col gap-3">
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-text-tertiary">Fundamentals</p>
            <p className="text-sm text-text-primary">{analyze.data.fundamentalSummary}</p>
          </div>
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-text-tertiary">Technicals</p>
            <p className="text-sm text-text-primary">{analyze.data.technicalSummary}</p>
          </div>
          <p className="rounded-md bg-accent-subtle p-2 text-sm text-accent">{analyze.data.overallTake}</p>
          <p className="text-[11px] text-text-tertiary">
            Not investment advice — always do your own research before buying or selling.
          </p>
        </div>
      )}
    </Card>
  );
}
