import { Link } from 'react-router-dom';
import { CalendarClock } from 'lucide-react';
import Card from '../common/Card';
import Skeleton from '../common/Skeleton';
import { formatINR } from '../../utils/currency';
import { formatIST } from '../../utils/date';
import { CADENCE_LABEL } from '../../constants/cadence';
import { ROUTES } from '../../constants/routes';

// Reads straight off the Dashboard summary's `comingUp` field (dashboard.
// service.js's buildComingUp) — no separate fetch, same as NetWorthCard.
export default function ComingUpWidget({ comingUp, loading }) {
  if (loading) {
    return (
      <Card tier="hero">
        <Skeleton shape="text" className="mb-3 w-24" />
        <Skeleton shape="text" className="h-16 w-full" />
      </Card>
    );
  }

  const items = comingUp || [];

  return (
    <Card tier="hero">
      <p className="flex items-center gap-1.5 text-sm text-text-secondary">
        <CalendarClock size={18} className="text-text-tertiary" aria-hidden="true" /> Coming Up
      </p>

      {items.length === 0 ? (
        <p className="mt-3 text-xs text-text-tertiary">No upcoming bills or subscriptions with a date set.</p>
      ) : (
        <div className="mt-3 flex flex-col gap-2.5">
          {items.map((item) => (
            <Link
              key={item._id}
              to={item.isSubscription ? ROUTES.SUBSCRIPTIONS : ROUTES.RECURRING}
              className="flex items-center justify-between text-xs transition-colors duration-fast hover:text-accent"
            >
              <span className="text-text-secondary">
                {item.name} <span className="text-text-tertiary">· {CADENCE_LABEL[item.cadence] || item.cadence}</span>
              </span>
              <span className="tabular-nums text-right text-text-secondary">
                {formatINR(item.amount)}
                <span className="ml-1.5 text-text-tertiary">{formatIST(item.nextDate)}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}
