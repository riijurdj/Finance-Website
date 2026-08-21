import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import Card from '../components/common/Card';
import SettingsTabs from '../components/settings/SettingsTabs';
import { useAuth } from '../hooks/useAuth';
import { useChangePassword, useLogoutEverywhere } from '../hooks/useSettings';
import { ROUTES } from '../constants/routes';

const PASSWORD_HINT = 'At least 8 characters, with uppercase, lowercase, a number, and a special character (@$!%*?&).';

export default function SettingsSecurity() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const changePassword = useChangePassword();
  const logoutEverywhere = useLogoutEverywhere();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [error, setError] = useState(null);

  const isGoogleOnly = user && !user.hasPassword; // see note below on hasPassword

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (form.newPassword !== form.confirmPassword) {
      setError('New passwords do not match');
      return;
    }
    try {
      await changePassword.mutateAsync({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      navigate(ROUTES.LOGIN);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to change password.');
    }
  };

  const handleLogoutEverywhere = async () => {
    if (!window.confirm('Log out of FinanceAI on all devices?')) return;
    await logoutEverywhere.mutateAsync();
    navigate(ROUTES.LOGIN);
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold text-text-primary">Settings</h1>
      <div className="mt-4"><SettingsTabs /></div>

      <div className="mt-6 flex max-w-lg flex-col gap-4">
        <Card tier="hero">
          <h3 className="mb-3 text-sm font-semibold text-text-primary">Change password</h3>

          {isGoogleOnly ? (
            <p className="text-sm text-text-tertiary">
              This account signs in with Google — there's no password to change here.
            </p>
          ) : (
            <>
              {error && (
                <p role="alert" className="mb-3 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">{error}</p>
              )}
              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div>
                  <label htmlFor="currentPassword" className="mb-1 block text-sm font-medium text-text-secondary">Current password</label>
                  <input
                    id="currentPassword" name="currentPassword" type="password" required autoComplete="current-password"
                    value={form.currentPassword} onChange={handleChange}
                    className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="newPassword" className="mb-1 block text-sm font-medium text-text-secondary">New password</label>
                  <input
                    id="newPassword" name="newPassword" type="password" required autoComplete="new-password"
                    value={form.newPassword} onChange={handleChange}
                    aria-describedby="new-password-hint"
                    className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
                  />
                  <p id="new-password-hint" className="mt-1 text-xs text-text-tertiary">{PASSWORD_HINT}</p>
                </div>
                <div>
                  <label htmlFor="confirmPassword" className="mb-1 block text-sm font-medium text-text-secondary">Confirm new password</label>
                  <input
                    id="confirmPassword" name="confirmPassword" type="password" required autoComplete="new-password"
                    value={form.confirmPassword} onChange={handleChange}
                    className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={changePassword.isPending}
                  className="self-start rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
                >
                  {changePassword.isPending ? 'Changing…' : 'Change password'}
                </button>
              </form>
            </>
          )}
        </Card>

        <Card tier="hero">
          <h3 className="mb-1 text-sm font-semibold text-text-primary">Sessions</h3>
          <p className="mb-3 text-sm text-text-secondary">
            Signed in on this device. Logging out everywhere ends your session here and on any other device.
          </p>
          <button
            type="button"
            onClick={handleLogoutEverywhere}
            disabled={logoutEverywhere.isPending}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle px-4 py-2 text-sm font-medium text-negative transition-colors duration-fast hover:bg-negative-bg disabled:opacity-50"
          >
            <LogOut size={14} aria-hidden="true" />
            {logoutEverywhere.isPending ? 'Logging out…' : 'Log out everywhere'}
          </button>
        </Card>
      </div>
    </div>
  );
}
