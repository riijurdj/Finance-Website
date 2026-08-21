import { ShieldCheck } from 'lucide-react';
import Card from '../common/Card';
import Skeleton from '../common/Skeleton';
import ErrorState from '../common/ErrorState';
import { usePortfolioHealth } from '../../hooks/usePortfolio';

const SUB_SCORE_LABELS = {
  diversification: 'Diversification',
  performance: 'Performance vs. NIFTY50',
  risk: 'Risk (P&L spread)',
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

// Computed entirely by portfolioHealthScore.service.js — same "Gemini
// explains, never computes" rule as HealthScoreWidget.jsx's Financial Health
// Score. Mirrors that widget's styling for a consistent "score card" pattern
// across the app.
export default function PortfolioHealthWidget() {
  const { data, isLoading, isError, refetch } = usePortfolioHealth();

  if (isError) {
    return (
      <Card tier="hero">
        <ErrorState message="Couldn't load your Portfolio Health Score." onRetry={refetch} />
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
        <ShieldCheck size={16} className="text-text-tertiary" aria-hidden="true" /> Portfolio Health Score
      </h3>

      {data.overall === null ? (
        <p className="mt-2 text-xs text-text-secondary">{data.message}</p>
      ) : (
        <>
          <p className={`tabular-nums mt-2 text-4xl font-bold ${scoreTextColor(data.overall)}`}>{data.overall}</p>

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
        </>
      )}
    </Card>
  );
}
