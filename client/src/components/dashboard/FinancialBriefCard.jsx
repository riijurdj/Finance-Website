import { Sparkles, TrendingUp, AlertTriangle, Lightbulb, Info, ArrowUp, ArrowDown } from 'lucide-react';
import Card from '../common/Card';
import Skeleton from '../common/Skeleton';
import { formatINR } from '../../utils/currency';
import { useFinancialBrief } from '../../hooks/useAI';

// Same semantic-badge color convention as SignalBadge/GoalStatusBadge (§6/§9)
// — the pre-built `-bg` tokens, never an arbitrary opacity modifier on a raw
// color (see CLAUDE.md's note on the opacity-callback bug this design system
// already hit once).
const TONE_STYLES = {
  praise: { bg: 'bg-positive-bg', text: 'text-positive', Icon: TrendingUp },
  warning: { bg: 'bg-negative-bg', text: 'text-negative', Icon: AlertTriangle },
  tip: { bg: 'bg-accent-subtle', text: 'text-accent', Icon: Lightbulb },
  info: { bg: 'bg-border-subtle', text: 'text-text-secondary', Icon: Info },
};

function DeltaChip({ value, suffix = '%' }) {
  if (value === null || value === undefined) return null;
  const isUp = value >= 0;
  const Icon = isUp ? ArrowUp : ArrowDown;
  return (
    <span className={`tabular-nums inline-flex items-center gap-0.5 text-xs font-medium ${isUp ? 'text-positive' : 'text-negative'}`}>
      <Icon size={11} aria-hidden="true" />
      {Math.abs(value).toFixed(1)}{suffix}
    </span>
  );
}

// The Financial Brief — per 17_product_strategy.md §4/§10, the thing that
// gives someone a reason to open the app on a day they didn't plan to.
// Replaces the old daily-insights panel (Sprint 6 consolidation, see
// checkpoint.md) — same cached-once-per-day AI panel, upgraded to narrate
// Sprint 5's real analytics instead of a smaller ad-hoc aggregate. The score/
// deltas below are Sprint 5's own deterministic numbers; only the greeting
// and highlight prose come from Gemini.
export default function FinancialBriefCard() {
  const { data, isLoading, isError } = useFinancialBrief();

  if (isLoading) {
    return (
      <Card tier="hero">
        <Skeleton shape="text" className="mb-3 w-40" />
        <Skeleton shape="text" className="h-5 w-full" />
      </Card>
    );
  }

  if (isError || !data) {
    return (
      <Card tier="hero">
        <p className="text-xs text-text-tertiary">Your Financial Brief is temporarily unavailable.</p>
      </Card>
    );
  }

  return (
    <Card tier="hero">
      <div className="flex items-center gap-2">
        <Sparkles size={16} className="text-accent" aria-hidden="true" />
        <p className="text-sm font-medium text-text-primary">{data.greeting}</p>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-secondary">
        <span>Net worth {formatINR(data.netWorth.current)} <DeltaChip value={data.netWorth.changePct} /></span>
        <span>Savings rate {Math.round(data.savingsRate.current)}% <DeltaChip value={data.savingsRate.delta} /></span>
        <span>Health Score {data.healthScore.current}/100</span>
      </div>

      {data.highlights?.length > 0 && (
        <div className="mt-3 flex flex-col gap-2">
          {data.highlights.map((h, i) => {
            const style = TONE_STYLES[h.tone] || TONE_STYLES.info;
            const { Icon } = style;
            return (
              <div key={i} className={`flex items-start gap-2 rounded-md px-3 py-2 ${style.bg}`}>
                <Icon size={14} className={`mt-0.5 shrink-0 ${style.text}`} aria-hidden="true" />
                <div>
                  <p className={`text-xs font-medium ${style.text}`}>{h.title}</p>
                  <p className="mt-0.5 text-xs text-text-secondary">{h.body}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
