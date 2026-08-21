import { Link } from 'react-router-dom';
import { History, ArrowUpCircle, ArrowDownCircle } from 'lucide-react';
import Card from '../common/Card';
import Skeleton from '../common/Skeleton';
import { formatINR } from '../../utils/currency';
import { formatIST } from '../../utils/date';
import { ROUTES } from '../../constants/routes';

// Reads straight off the Dashboard summary's `recentActivity` field
// (dashboard.service.js's findRecentTransactions, newest 5) — no separate
// fetch, same as ComingUpWidget.
export default function RecentActivityWidget({ recentActivity, loading }) {
  if (loading) {
    return (
      <Card tier="hero">
        <Skeleton shape="text" className="mb-3 w-24" />
        <Skeleton shape="text" className="h-16 w-full" />
      </Card>
    );
  }

  const items = recentActivity || [];

  return (
    <Card tier="hero">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-sm text-text-secondary">
          <History size={18} className="text-text-tertiary" aria-hidden="true" /> Recent Activity
        </p>
        {items.length > 0 && (
          <Link to={ROUTES.EXPENSES} className="text-xs font-medium text-accent transition-colors duration-fast hover:underline">
            View all
          </Link>
        )}
      </div>

      {items.length === 0 ? (
        <p className="mt-3 text-xs text-text-tertiary">No transactions yet — add one to see it here.</p>
      ) : (
        <div className="mt-3 flex flex-col gap-2.5">
          {items.map((t) => {
            const Icon = t.type === 'income' ? ArrowUpCircle : ArrowDownCircle;
            return (
              <div key={t._id} className="flex items-center gap-2 text-xs">
                <Icon size={16} className={t.type === 'income' ? 'text-positive' : 'text-negative'} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-text-secondary">{t.description || t.category || 'Uncategorized'}</p>
                  <p className="text-text-tertiary">{formatIST(t.date)}</p>
                </div>
                <span className={`tabular-nums font-medium ${t.type === 'income' ? 'text-positive' : 'text-text-primary'}`}>
                  {t.type === 'income' ? '+' : '-'}{formatINR(t.amount)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
