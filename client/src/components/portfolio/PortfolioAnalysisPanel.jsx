import { Sparkles, Lightbulb } from 'lucide-react';
import Card from '../common/Card';
import { useAnalyzePortfolio } from '../../hooks/useAI';

export default function PortfolioAnalysisPanel() {
  const analyze = useAnalyzePortfolio();

  return (
    <Card tier="thin">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-accent" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-text-primary">AI Portfolio Analysis</h3>
        </div>
        <button
          type="button"
          onClick={() => analyze.mutate()}
          disabled={analyze.isPending}
          className="shrink-0 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50 sm:self-auto"
        >
          {analyze.isPending ? 'Analyzing…' : 'Analyze my portfolio'}
        </button>
      </div>

      {analyze.isError && (
        <p className="mt-3 text-xs text-negative">
          {analyze.error?.response?.data?.error?.message || 'Analysis failed. Try again.'}
        </p>
      )}

      {analyze.isSuccess && (
        <div className="mt-3 flex flex-col gap-2">
          <p className="text-sm text-text-primary">{analyze.data.analysis}</p>
          <p className="flex items-start gap-1.5 rounded-md bg-accent-subtle p-2 text-sm text-accent">
            <Lightbulb size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            {analyze.data.suggestion}
          </p>
        </div>
      )}
    </Card>
  );
}
