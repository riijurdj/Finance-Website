import { useState } from 'react';
import { User } from 'lucide-react';
import Card from '../components/common/Card';
import SettingsTabs from '../components/settings/SettingsTabs';
import { useAuth } from '../hooks/useAuth';
import { useUpdateProfile } from '../hooks/useSettings';

const RISK_OPTIONS = [
  { value: 'conservative', label: 'Conservative' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'aggressive', label: 'Aggressive' },
];

export default function Settings() {
  const { user } = useAuth();
  const updateProfile = useUpdateProfile();
  const [name, setName] = useState(user?.name || '');
  const [riskAppetite, setRiskAppetite] = useState(user?.riskAppetite || 'moderate');
  const [savedMessage, setSavedMessage] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSavedMessage(null);
    try {
      await updateProfile.mutateAsync({ name, riskAppetite });
      setSavedMessage('Profile updated.');
    } catch {
      // error surfaced via updateProfile.isError below
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold text-text-primary">Settings</h1>
      <div className="mt-4"><SettingsTabs /></div>

      <div className="mt-6 max-w-lg">
        <Card tier="hero">
          <div className="mb-5 flex items-center gap-3">
            {user?.avatar ? (
              <img src={user.avatar} alt="" className="h-14 w-14 rounded-full" />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-border-subtle text-text-tertiary">
                <User size={22} aria-hidden="true" />
              </div>
            )}
            <div>
              <p className="font-medium text-text-primary">{user?.name}</p>
              <p className="text-sm text-text-tertiary">{user?.email}</p>
            </div>
          </div>

          {updateProfile.isError && (
            <p role="alert" className="mb-4 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">
              {updateProfile.error?.response?.data?.error?.message || 'Failed to update profile.'}
            </p>
          )}
          {savedMessage && (
            <p role="status" className="mb-4 rounded-md bg-positive-bg px-3 py-2 text-sm text-positive">
              {savedMessage}
            </p>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label htmlFor="name" className="mb-1 block text-sm font-medium text-text-secondary">Name</label>
              <input
                id="name" type="text" required maxLength={100}
                value={name} onChange={(e) => setName(e.target.value)}
                className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <span className="mb-1 block text-sm font-medium text-text-secondary">Currency</span>
              <div className="rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-tertiary">
                INR (₹) — the only currency FinanceAI supports right now
              </div>
            </div>

            <fieldset>
              <legend className="mb-1 block text-sm font-medium text-text-secondary">Risk appetite</legend>
              <div className="grid grid-cols-3 gap-2">
                {RISK_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className={`cursor-pointer rounded-md border px-2 py-2 text-center text-xs font-medium transition-colors duration-fast ${
                      riskAppetite === opt.value
                        ? 'border-accent bg-accent-subtle text-accent'
                        : 'border-border-subtle text-text-secondary'
                    }`}
                  >
                    <input
                      type="radio" name="riskAppetite" value={opt.value}
                      checked={riskAppetite === opt.value}
                      onChange={(e) => setRiskAppetite(e.target.value)}
                      className="sr-only"
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </fieldset>

            <button
              type="submit"
              disabled={updateProfile.isPending}
              className="self-start rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
            >
              {updateProfile.isPending ? 'Saving…' : 'Save changes'}
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
