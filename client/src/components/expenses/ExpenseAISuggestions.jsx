import { Sparkles } from 'lucide-react';
import Card from '../common/Card';
import { useExpenseSuggestions } from '../../hooks/useAI';

export default function ExpenseAISuggestions() {
  const suggest = useExpenseSuggestions();

  return (
    <Card tier="hero">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-accent" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-text-primary">AI Suggestions</h3>
        </div>
        <button
          type="button"
          onClick={() => suggest.mutate()}
          disabled={suggest.isPending}
          className="shrink-0 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
        >
          {suggest.isPending ? 'Thinking…' : 'Get suggestions'}
        </button>
      </div>

      {suggest.isError && (
        <p className="mt-3 text-xs text-negative">
          {suggest.error?.response?.data?.error?.message || 'Could not get suggestions. Try again.'}
        </p>
      )}

      {suggest.isSuccess && (
        <ul className="mt-3 flex flex-col gap-2">
          {suggest.data.map((s, i) => (
            <li key={i} className="rounded-md bg-accent-subtle p-2 text-sm text-accent">{s}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}
