import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Trash2, RotateCcw, Eraser } from 'lucide-react';
import Card from '../components/common/Card';
import SettingsTabs from '../components/settings/SettingsTabs';
import { useAuth } from '../hooks/useAuth';
import { useExportData, useDeleteUserAccount, useWipeData } from '../hooks/useSettings';
import { useDismissedCount, useRestoreIgnoredSuggestions } from '../hooks/useRecurring';
import { ROUTES } from '../constants/routes';

export default function SettingsData() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const exportData = useExportData();
  const deleteAccount = useDeleteUserAccount();
  const wipeData = useWipeData();
  const { data: dismissedCount, isLoading: dismissedLoading } = useDismissedCount();
  const restoreIgnored = useRestoreIgnoredSuggestions();

  const [confirmation, setConfirmation] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);

  const [wipeConfirmation, setWipeConfirmation] = useState('');
  const [wipePassword, setWipePassword] = useState('');
  const [wipeError, setWipeError] = useState(null);
  const [wipeSuccess, setWipeSuccess] = useState(false);

  const canDelete = confirmation === 'DELETE' && (!user?.hasPassword || password.length > 0);
  const canWipe = wipeConfirmation === 'WIPE' && (!user?.hasPassword || wipePassword.length > 0);

  const handleDelete = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await deleteAccount.mutateAsync({ confirmation, password: user?.hasPassword ? password : undefined });
      navigate(ROUTES.LANDING);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to delete account.');
    }
  };

  const handleWipe = async (e) => {
    e.preventDefault();
    setWipeError(null);
    setWipeSuccess(false);
    try {
      await wipeData.mutateAsync({ confirmation: wipeConfirmation, password: user?.hasPassword ? wipePassword : undefined });
      setWipeConfirmation('');
      setWipePassword('');
      setWipeSuccess(true);
    } catch (err) {
      setWipeError(err.response?.data?.error?.message || 'Failed to wipe your data.');
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold text-text-primary">Settings</h1>
      <div className="mt-4"><SettingsTabs /></div>

      <div className="mt-6 flex max-w-lg flex-col gap-4">
        <Card tier="hero">
          <h3 className="mb-1 text-sm font-semibold text-text-primary">Export your data</h3>
          <p className="mb-3 text-sm text-text-secondary">
            Download everything FinanceAI has for your account — profile, accounts, liabilities,
            holdings, transactions, budgets, goals, tags, rules, recurring bills, subscriptions,
            and watchlist — as a single JSON file.
          </p>
          <button
            type="button"
            onClick={() => exportData.mutate()}
            disabled={exportData.isPending}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle px-4 py-2 text-sm font-medium text-text-primary transition-colors duration-fast hover:bg-border-subtle disabled:opacity-50"
          >
            <Download size={14} aria-hidden="true" />
            {exportData.isPending ? 'Preparing…' : 'Export as JSON'}
          </button>
        </Card>

        <Card tier="hero">
          <h3 className="mb-1 text-sm font-semibold text-text-primary">Ignored suggestions</h3>
          <p className="mb-3 text-sm text-text-secondary">
            Recurring bill and subscription suggestions you've dismissed stay hidden on the Recurring
            and Subscriptions pages. Restoring them brings every dismissed suggestion back for review.
          </p>
          <button
            type="button"
            onClick={() => restoreIgnored.mutate()}
            disabled={restoreIgnored.isPending || dismissedLoading || !dismissedCount}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle px-4 py-2 text-sm font-medium text-text-primary transition-colors duration-fast hover:bg-border-subtle disabled:opacity-50"
          >
            <RotateCcw size={14} aria-hidden="true" />
            {restoreIgnored.isPending
              ? 'Restoring…'
              : dismissedLoading
                ? 'Loading…'
                : `Restore ${dismissedCount || 0} ignored suggestion${dismissedCount === 1 ? '' : 's'}`}
          </button>
        </Card>

        <Card tier="hero" className="border border-negative-bg">
          <h3 className="mb-1 text-sm font-semibold text-negative">Wipe my data</h3>
          <p className="mb-3 text-sm text-text-secondary">
            Permanently deletes accounts, liabilities, holdings, transactions, budgets, goals, tags,
            rules, recurring bills, subscriptions, documents, and watchlist — but keeps your login and
            profile intact. Use this for a clean slate instead of deleting your account entirely.
          </p>

          {wipeSuccess && (
            <p role="status" className="mb-3 rounded-md bg-positive-bg px-3 py-2 text-sm text-positive">
              Your data has been wiped. Your account is unaffected.
            </p>
          )}
          {wipeError && (
            <p role="alert" className="mb-3 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">{wipeError}</p>
          )}

          <form onSubmit={handleWipe} className="flex flex-col gap-3">
            {user?.hasPassword && (
              <div>
                <label htmlFor="wipe-password" className="mb-1 block text-sm font-medium text-text-secondary">
                  Confirm your password
                </label>
                <input
                  id="wipe-password" type="password" autoComplete="current-password"
                  value={wipePassword} onChange={(e) => setWipePassword(e.target.value)}
                  className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-negative focus:outline-none"
                />
              </div>
            )}
            <div>
              <label htmlFor="wipe-confirm" className="mb-1 block text-sm font-medium text-text-secondary">
                Type <span className="font-mono">WIPE</span> to confirm
              </label>
              <input
                id="wipe-confirm" type="text"
                value={wipeConfirmation} onChange={(e) => setWipeConfirmation(e.target.value)}
                className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-negative focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={!canWipe || wipeData.isPending}
              className="inline-flex items-center justify-center gap-1.5 self-start rounded-md border border-negative px-4 py-2 text-sm font-medium text-negative transition-colors duration-fast hover:bg-negative-bg disabled:opacity-50"
            >
              <Eraser size={14} aria-hidden="true" />
              {wipeData.isPending ? 'Wiping…' : 'Wipe my data'}
            </button>
          </form>
        </Card>

        <Card tier="hero" className="border border-negative-bg">
          <h3 className="mb-1 text-sm font-semibold text-negative">Delete account</h3>
          <p className="mb-3 text-sm text-text-secondary">
            This permanently deletes your account and all associated data — accounts, liabilities,
            holdings, transactions, budgets, goals, tags, rules, recurring bills, subscriptions,
            and watchlist. This cannot be undone.
          </p>

          {error && (
            <p role="alert" className="mb-3 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">{error}</p>
          )}

          <form onSubmit={handleDelete} className="flex flex-col gap-3">
            {user?.hasPassword && (
              <div>
                <label htmlFor="delete-password" className="mb-1 block text-sm font-medium text-text-secondary">
                  Confirm your password
                </label>
                <input
                  id="delete-password" type="password" autoComplete="current-password"
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-negative focus:outline-none"
                />
              </div>
            )}
            <div>
              <label htmlFor="delete-confirm" className="mb-1 block text-sm font-medium text-text-secondary">
                Type <span className="font-mono">DELETE</span> to confirm
              </label>
              <input
                id="delete-confirm" type="text"
                value={confirmation} onChange={(e) => setConfirmation(e.target.value)}
                className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-negative focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={!canDelete || deleteAccount.isPending}
              className="inline-flex items-center justify-center gap-1.5 self-start rounded-md bg-negative px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
            >
              <Trash2 size={14} aria-hidden="true" />
              {deleteAccount.isPending ? 'Deleting…' : 'Delete my account'}
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
