import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Inbox, Landmark, Target, Wallet, Receipt, TrendingUp, Sparkles, Settings as SettingsIcon, Shield, LogOut, Wand2, Repeat, CalendarClock, Rocket } from 'lucide-react';
import { ROUTES } from '../../constants/routes';
import { useAuth } from '../../hooks/useAuth';
import { useTriggeredAlertsCount } from '../../hooks/useWatchlist';
import { usePendingCandidatesCount } from '../../hooks/useInbox';
import ThemeToggle from '../common/ThemeToggle';

const NAV_ITEMS = [
  { label: 'Dashboard', to: ROUTES.DASHBOARD, icon: LayoutDashboard },
  { label: 'Financial Inbox', to: ROUTES.FINANCIAL_INBOX, icon: Inbox },
  { label: 'Accounts', to: ROUTES.ACCOUNTS, icon: Landmark },
  { label: 'Goals', to: ROUTES.GOALS, icon: Target },
  { label: 'Portfolio', to: ROUTES.PORTFOLIO, icon: Wallet },
  { label: 'Expenses', to: ROUTES.EXPENSES, icon: Receipt },
  { label: 'Rules', to: ROUTES.RULES, icon: Wand2 },
  { label: 'Recurring', to: ROUTES.RECURRING, icon: CalendarClock },
  { label: 'Subscriptions', to: ROUTES.SUBSCRIPTIONS, icon: Repeat },
  { label: 'Market Signals', to: ROUTES.TRADING, icon: TrendingUp },
  { label: 'IPO Tracker', to: ROUTES.IPO_TRACKER, icon: Rocket },
  { label: 'AI Advisor', to: ROUTES.AI_ADVISOR, icon: Sparkles },
  { label: 'Settings', to: ROUTES.SETTINGS, icon: SettingsIcon },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const triggeredAlertsCount = useTriggeredAlertsCount();
  const pendingCandidatesCount = usePendingCandidatesCount();

  const handleLogout = async () => {
    await logout();
    navigate(ROUTES.LOGIN);
  };

  return (
    <aside className="glass-regular glass-glow sticky top-0 hidden h-screen w-56 shrink-0 md:flex md:flex-col">
      <div className="flex items-center justify-between px-4 py-5">
        <span className="text-lg font-semibold text-text-primary">FinanceAI</span>
        <ThemeToggle />
      </div>
      <nav className="flex flex-1 flex-col gap-1 px-2">
        {(user?.role === 'admin' ? [...NAV_ITEMS, { label: 'Admin', to: ROUTES.ADMIN, icon: Shield }] : NAV_ITEMS).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-fast ${
                isActive ? 'bg-accent-subtle text-accent' : 'text-text-secondary hover:bg-border-subtle'
              }`
            }
          >
            <item.icon size={18} aria-hidden="true" />
            {item.label}
            {item.to === ROUTES.TRADING && triggeredAlertsCount > 0 && (
              <span aria-label={`${triggeredAlertsCount} price alert${triggeredAlertsCount > 1 ? 's' : ''} triggered`} className="ml-auto h-1.5 w-1.5 rounded-full bg-accent" />
            )}
            {item.to === ROUTES.FINANCIAL_INBOX && pendingCandidatesCount > 0 && (
              <span
                aria-label={`${pendingCandidatesCount} financial event${pendingCandidatesCount > 1 ? 's' : ''} to review`}
                className="ml-auto rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white"
              >
                {pendingCandidatesCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-border-subtle px-4 py-3">
        <p className="truncate text-sm font-medium text-text-primary">{user?.name}</p>
        <p className="truncate text-xs text-text-tertiary">{user?.email}</p>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-2 flex items-center gap-1.5 text-xs font-medium text-text-secondary transition-colors duration-fast hover:text-negative"
        >
          <LogOut size={13} aria-hidden="true" />
          Log out
        </button>
      </div>
    </aside>
  );
}
