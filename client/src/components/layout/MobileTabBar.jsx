import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Wallet, Receipt, TrendingUp, Sparkles } from 'lucide-react';
import { ROUTES } from '../../constants/routes';
import { useTriggeredAlertsCount } from '../../hooks/useWatchlist';

// §10 — mobile collapses the sidebar into a bottom tab bar for the 5 primary
// sections; Settings moves to the top bar instead (see MobileTopBar).
const TAB_ITEMS = [
  { label: 'Home', to: ROUTES.DASHBOARD, icon: LayoutDashboard },
  { label: 'Portfolio', to: ROUTES.PORTFOLIO, icon: Wallet },
  { label: 'Expenses', to: ROUTES.EXPENSES, icon: Receipt },
  { label: 'Trading', to: ROUTES.TRADING, icon: TrendingUp },
  { label: 'AI', to: ROUTES.AI_ADVISOR, icon: Sparkles },
];

export default function MobileTabBar() {
  const triggeredAlertsCount = useTriggeredAlertsCount();

  return (
    <nav className="glass-regular glass-glow fixed inset-x-0 bottom-0 z-20 flex justify-around py-2 md:hidden">
      {TAB_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            `relative flex flex-col items-center gap-0.5 rounded-md px-3 py-1 text-[11px] font-medium transition-colors duration-fast ${
              isActive ? 'text-accent' : 'text-text-secondary'
            }`
          }
        >
          <item.icon size={20} aria-hidden="true" />
          {item.label}
          {item.to === ROUTES.TRADING && triggeredAlertsCount > 0 && (
            <span aria-label={`${triggeredAlertsCount} price alert${triggeredAlertsCount > 1 ? 's' : ''} triggered`} className="absolute right-2 top-0 h-1.5 w-1.5 rounded-full bg-accent" />
          )}
        </NavLink>
      ))}
    </nav>
  );
}
