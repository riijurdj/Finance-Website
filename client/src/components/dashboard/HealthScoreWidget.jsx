import { HeartPulse } from 'lucide-react';
import Card from '../common/Card';
import Skeleton from '../common/Skeleton';
import ErrorState from '../common/ErrorState';
import { useHealthScore } from '../../hooks/useAnalytics';

const SUB_SCORE_LABELS = {
  savings: 'Savings',
  emergencyFund: 'Emergency Fund',
  debt: 'Debt',
  investing: 'Investing',
  diversification: 'Diversification',
  spendingControl: 'Spending Control',
};

function scoreTextColor(score) {
  if (score >= 70) return 'text-positive';
  if (score >= 40) return 'text-warning';
  return 'text-negative';
}

function scoreBarColor(score) {
  if (score >= 70) return 'bg-positive';
  if (score >= 40) return 'bg-warning';
  return 'bg-negative';
}

// Computed entirely by financialHealthScore.service.js — never an LLM
// output, per 17_product_strategy.md §7's hard rule. Gemini's role (a later
// sprint) is to narrate this number, never invent it.
export default function HealthScoreWidget() {
  const { data, isLoading, isError, refetch } = useHealthScore();

  if (isError) {
    return (
      <Card tier="hero">
        <ErrorState message="Couldn't load your Health Score." onRetry={refetch} />
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card tier="hero">
        <Skeleton shape="text" className="mb-3 w-32" />
        <Skeleton shape="text" className="h-10 w-20" />
      </Card>
    );
  }

  return (
    <Card tier="hero">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
        <HeartPulse size={16} className="text-text-tertiary" aria-hidden="true" /> Financial Health Score
      </h3>

      <p className={`tabular-nums mt-2 text-4xl font-bold ${scoreTextColor(data.overall)}`}>{data.overall}</p>
      <p className="mt-1 text-xs text-text-secondary">{data.explanation}</p>

      <div className="mt-4 flex flex-col gap-2.5">
        {Object.entries(data.subScores)
          .filter(([, score]) => score !== null)
          .map(([key, score]) => (
            <div key={key}>
              <div className="flex items-center justify-between text-xs">
                <span className="text-text-tertiary">{SUB_SCORE_LABELS[key]}</span>
                <span className="tabular-nums font-medium text-text-secondary">{Math.round(score)}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-border-subtle">
                <div
                  className={`h-full rounded-full transition-[width] duration-standard ease-standard ${scoreBarColor(score)}`}
                  style={{ width: `${score}%` }}
                />
              </div>
            </div>
          ))}
      </div>
    </Card>
  );
}
