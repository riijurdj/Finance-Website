import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

// Badges: text-micro, uppercase, radius-sm, semantic -bg background + solid
// semantic text (§6) — never glass, and always paired with an icon so color
// alone never carries the meaning (§9).
const SIGNAL_STYLES = {
  BUY: { className: 'bg-positive-bg text-positive', Icon: TrendingUp },
  SELL: { className: 'bg-negative-bg text-negative', Icon: TrendingDown },
  HOLD: { className: 'bg-border-subtle text-text-secondary', Icon: Minus },
};

export default function SignalBadge({ signal }) {
  const { className, Icon } = SIGNAL_STYLES[signal] || SIGNAL_STYLES.HOLD;
  return (
    <span
      className={`animate-signal-in inline-flex items-center gap-1 rounded-sm px-2 py-1 text-[11px] font-medium uppercase tracking-wide ${className}`}
    >
      <Icon size={12} aria-hidden="true" />
      {signal}
    </span>
  );
}
