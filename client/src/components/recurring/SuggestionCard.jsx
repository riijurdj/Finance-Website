import { Check, X } from 'lucide-react';
import Card from '../common/Card';
import { formatINR } from '../../utils/currency';
import { formatIST } from '../../utils/date';
import { CADENCE_LABEL } from '../../constants/cadence';
import { useKeepRecurringSuggestion, useIgnoreRecurringSuggestion } from '../../hooks/useRecurring';
import { useKeepSubscriptionSuggestion, useIgnoreSubscriptionSuggestion } from '../../hooks/useSubscriptions';

// Shared by Recurring and Subscriptions — a suggestion is never persisted
// server-side (recomputed fresh on every GET), so Keep round-trips this
// entire card's props back to the server as the new confirmed item's data.
export default function SuggestionCard({ suggestion, isSubscription }) {
  const {
    normalizedMerchant, displayName, category, cadence, occurrences,
    averageAmount, monthlyEquivalent, nextExpectedDate, confidence, patternKey,
  } = suggestion;

  const keepRecurring = useKeepRecurringSuggestion();
  const ignoreRecurring = useIgnoreRecurringSuggestion();
  const keepSubscription = useKeepSubscriptionSuggestion();
  const ignoreSubscription = useIgnoreSubscriptionSuggestion();
  const keepMutation = isSubscription ? keepSubscription : keepRecurring;
  const ignoreMutation = isSubscription ? ignoreSubscription : ignoreRecurring;

  const handleKeep = () => {
    keepMutation.mutate({
      normalizedMerchant, patternKey, name: displayName, category,
      amount: averageAmount, cadence, nextDate: nextExpectedDate,
    });
  };

  const handleIgnore = () => ignoreMutation.mutate(patternKey);

  const isPending = keepMutation.isPending || ignoreMutation.isPending;

  return (
    <Card tier="hero" className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h3 className="truncate text-sm font-semibold text-text-primary">{displayName}</h3>
          <span
            className={`shrink-0 rounded-sm px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
              confidence === 'high' ? 'bg-positive-bg text-positive' : 'bg-warning-bg text-warning'
            }`}
          >
            {confidence === 'high' ? 'High confidence' : 'Likely'}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-text-tertiary">
          {category && `${category} · `}{CADENCE_LABEL[cadence] || cadence} · seen {occurrences}x
          {nextExpectedDate && ` · next ~${formatIST(nextExpectedDate)}`}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <div className="text-right">
          <p className="tabular-nums text-sm font-medium text-text-primary">{formatINR(averageAmount)}</p>
          {monthlyEquivalent != null && cadence !== 'monthly' && (
            <p className="tabular-nums text-[11px] text-text-tertiary">{formatINR(monthlyEquivalent)}/mo</p>
          )}
        </div>
        <button
          type="button"
          onClick={handleKeep}
          disabled={isPending}
          aria-label={`Keep ${displayName}`}
          className="rounded-md bg-positive-bg p-1.5 text-positive transition-transform duration-instant active:scale-[0.95] disabled:opacity-50"
        >
          <Check size={16} />
        </button>
        <button
          type="button"
          onClick={handleIgnore}
          disabled={isPending}
          aria-label={`Ignore ${displayName}`}
          className="rounded-md p-1.5 text-text-tertiary transition-colors duration-fast hover:text-negative disabled:opacity-50"
        >
          <X size={16} />
        </button>
      </div>
    </Card>
  );
}
