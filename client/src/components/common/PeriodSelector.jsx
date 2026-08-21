import { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useUpdateProfile } from '../../hooks/useSettings';
import { PERIOD_OPTIONS } from '../../constants/periods';

// Shared between Dashboard and Expenses — persisted server-side on the User
// document via the existing PUT /settings/profile endpoint (see
// settings.service.js's updateProfile), so it survives refresh, re-login,
// and follows the user to any device/session.
export default function PeriodSelector() {
  const { user } = useAuth();
  const updateProfile = useUpdateProfile();
  const [error, setError] = useState(null);
  const value = user?.selectedPeriod || 'all-time';

  const handleChange = async (e) => {
    setError(null);
    try {
      await updateProfile.mutateAsync({ selectedPeriod: e.target.value });
    } catch (err) {
      // No local optimistic state to roll back — `value` is derived straight
      // from `user.selectedPeriod`, which useUpdateProfile only ever updates
      // on success, so a failed save leaves the select showing the old value.
      setError(err.response?.data?.error?.message || 'Failed to save period.');
    }
  };

  return (
    <div className="flex items-center gap-2">
      <select
        value={value}
        onChange={handleChange}
        disabled={updateProfile.isPending}
        aria-label="Date period"
        className="rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none disabled:opacity-50"
      >
        {PERIOD_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      {error && <span role="alert" className="text-xs text-negative">{error}</span>}
    </div>
  );
}
