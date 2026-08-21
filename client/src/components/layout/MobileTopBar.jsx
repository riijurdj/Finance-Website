import { useNavigate } from 'react-router-dom';
import { Inbox, Landmark, Target, Settings as SettingsIcon, LogOut } from 'lucide-react';
import { ROUTES } from '../../constants/routes';
import { useAuth } from '../../hooks/useAuth';
import { usePendingCandidatesCount } from '../../hooks/useInbox';
import ThemeToggle from '../common/ThemeToggle';

export default function MobileTopBar() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const pendingCandidatesCount = usePendingCandidatesCount();

  const handleLogout = async () => {
    await logout();
    navigate(ROUTES.LOGIN);
  };

  return (
    <header className="glass-regular glass-glow sticky top-0 z-20 flex items-center justify-between px-4 py-3 md:hidden">
      <span className="text-base font-semibold text-text-primary">FinanceAI</span>
      <div className="flex items-center gap-1">
        <ThemeToggle />
        <button
          type="button"
          onClick={() => navigate(ROUTES.FINANCIAL_INBOX)}
          aria-label={pendingCandidatesCount > 0 ? `Financial Inbox, ${pendingCandidatesCount} to review` : 'Financial Inbox'}
          className="relative rounded-md p-2 text-text-secondary transition-colors duration-fast hover:bg-border-subtle"
        >
          <Inbox size={16} />
          {pendingCandidatesCount > 0 && (
            <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-accent" />
          )}
        </button>
        <button
          type="button"
          onClick={() => navigate(ROUTES.ACCOUNTS)}
          aria-label="Accounts"
          className="rounded-md p-2 text-text-secondary transition-colors duration-fast hover:bg-border-subtle"
        >
          <Landmark size={16} />
        </button>
        <button
          type="button"
          onClick={() => navigate(ROUTES.GOALS)}
          aria-label="Goals"
          className="rounded-md p-2 text-text-secondary transition-colors duration-fast hover:bg-border-subtle"
        >
          <Target size={16} />
        </button>
        <button
          type="button"
          onClick={() => navigate(ROUTES.SETTINGS)}
          aria-label="Settings"
          className="rounded-md p-2 text-text-secondary transition-colors duration-fast hover:bg-border-subtle"
        >
          <SettingsIcon size={16} />
        </button>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Log out"
          className="rounded-md p-2 text-text-secondary transition-colors duration-fast hover:text-negative"
        >
          <LogOut size={16} />
        </button>
      </div>
    </header>
  );
}
