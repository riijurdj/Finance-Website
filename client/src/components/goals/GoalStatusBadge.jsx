import { TrendingUp, AlertTriangle, TrendingDown } from 'lucide-react';

// Same badge treatment as SignalBadge.jsx (§6/§9): semantic -bg background +
// solid semantic text, always paired with an icon so color alone never
// carries the meaning.
const STATUS_STYLES = {
  on_track: { className: 'bg-positive-bg text-positive', Icon: TrendingUp, label: 'On Track' },
  at_risk: { className: 'bg-warning-bg text-warning', Icon: AlertTriangle, label: 'At Risk' },
  behind: { className: 'bg-negative-bg text-negative', Icon: TrendingDown, label: 'Behind' },
};

// No badge when status is null — a goal with no target date has no pace to
// be on/behind, so showing a badge would imply a deadline that doesn't exist.
export default function GoalStatusBadge({ status }) {
  const style = STATUS_STYLES[status];
  if (!style) return null;

  const { className, Icon, label } = style;
  return (
    <span className={`inline-flex items-center gap-1 rounded-sm px-2 py-1 text-[11px] font-medium uppercase tracking-wide ${className}`}>
      <Icon size={12} aria-hidden="true" />
      {label}
    </span>
  );
}
