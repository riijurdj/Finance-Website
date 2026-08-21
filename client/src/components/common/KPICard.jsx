import Card from './Card';
import Skeleton from './Skeleton';

const TREND_CLASS = { positive: 'text-positive', negative: 'text-negative', neutral: 'text-text-secondary' };

// §11 Dashboard spec — the 4-KPI-card row. `trend` pairs color with a +/- prefix
// so P&L direction never depends on color alone (§2.1).
export default function KPICard({ label, value, trend = 'neutral', trendLabel, icon: Icon, loading, tier = 'regular' }) {
  if (loading) {
    return (
      <Card tier={tier}>
        <Skeleton shape="text" className="w-24 mb-3" />
        <Skeleton shape="text" className="w-32 h-8" />
      </Card>
    );
  }

  return (
    <Card tier={tier}>
      <div className="flex items-start justify-between">
        <p className="text-sm text-text-secondary">{label}</p>
        {Icon && <Icon size={18} className="text-text-tertiary" aria-hidden="true" />}
      </div>
      <p className="tabular-nums mt-2 text-2xl font-bold text-text-primary">{value}</p>
      {trendLabel && <p className={`tabular-nums mt-1 text-xs font-medium ${TREND_CLASS[trend]}`}>{trendLabel}</p>}
    </Card>
  );
}
