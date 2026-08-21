import { useState } from 'react';
import { Shield, Crown, ToggleLeft, ToggleRight, Plus } from 'lucide-react';
import Card from '../components/common/Card';
import Skeleton from '../components/common/Skeleton';
import ErrorState from '../components/common/ErrorState';
import { useAuth } from '../hooks/useAuth';
import {
  useSetupFirstAdmin, useUsers, usePromoteUser, useDemoteUser, useFeatureFlags, useSetFeatureFlag,
} from '../hooks/useAdmin';

function SetupCard() {
  const [token, setToken] = useState('');
  const setup = useSetupFirstAdmin();

  const handleSubmit = (e) => {
    e.preventDefault();
    setup.mutate(token);
  };

  return (
    <Card tier="hero">
      <h1 className="flex items-center gap-2 text-lg font-semibold text-text-primary">
        <Shield size={18} className="text-accent" aria-hidden="true" /> Become the First Admin
      </h1>
      <p className="mt-2 text-sm text-text-secondary">
        Enter the one-time <code className="rounded bg-border-subtle px-1">ADMIN_SETUP_TOKEN</code> to promote
        your own account. This only works while no admin exists yet.
      </p>
      <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
        <input
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Setup token"
          className="flex-1 rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
        />
        <button
          type="submit"
          disabled={!token || setup.isPending}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
        >
          {setup.isPending ? 'Checking…' : 'Become Admin'}
        </button>
      </form>
      {setup.isError && (
        <p role="alert" className="mt-2 text-xs text-negative">
          {setup.error?.response?.data?.error?.message || 'Setup failed.'}
        </p>
      )}
    </Card>
  );
}

function UsersSection() {
  const { user: me } = useAuth();
  const { data: users, isLoading, isError, refetch } = useUsers();
  const promote = usePromoteUser();
  const demote = useDemoteUser();

  if (isError) return <ErrorState message="Couldn't load users." onRetry={refetch} />;
  if (isLoading) return <div className="flex flex-col gap-2">{[1, 2, 3].map((i) => <Skeleton key={i} shape="row" />)}</div>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[480px] text-left text-sm">
        <thead>
          <tr className="border-b border-border-subtle text-text-secondary">
            <th className="px-2 py-2 font-medium">Name</th>
            <th className="px-2 py-2 font-medium">Email</th>
            <th className="px-2 py-2 font-medium">Role</th>
            <th className="px-2 py-2" />
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u._id} className="border-b border-border-subtle">
              <td className="px-2 py-2.5 text-text-primary">
                {u.name}
                {u._id === me?._id && <span className="ml-1.5 text-xs text-text-tertiary">(you)</span>}
              </td>
              <td className="px-2 py-2.5 text-text-secondary">{u.email}</td>
              <td className="px-2 py-2.5">
                {u.role === 'admin' ? (
                  <span className="inline-flex items-center gap-1 rounded-sm bg-accent-subtle px-2 py-1 text-[11px] font-medium uppercase tracking-wide text-accent">
                    <Crown size={11} aria-hidden="true" /> Admin
                  </span>
                ) : (
                  <span className="rounded-sm bg-border-subtle px-2 py-1 text-[11px] font-medium uppercase tracking-wide text-text-secondary">User</span>
                )}
              </td>
              <td className="px-2 py-2.5 text-right">
                {u.role === 'admin' ? (
                  <button
                    type="button"
                    disabled={u._id === me?._id || demote.isPending}
                    onClick={() => demote.mutate(u._id)}
                    className="text-xs font-medium text-negative transition-colors duration-fast hover:underline disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Demote
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={promote.isPending}
                    onClick={() => promote.mutate(u._id)}
                    className="text-xs font-medium text-accent transition-colors duration-fast hover:underline disabled:opacity-40"
                  >
                    Promote
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FeatureFlagsSection() {
  const { data: flags, isLoading, isError, refetch } = useFeatureFlags();
  const setFlag = useSetFeatureFlag();
  const [newKey, setNewKey] = useState('');

  if (isError) return <ErrorState message="Couldn't load feature flags." onRetry={refetch} />;
  if (isLoading) return <div className="flex flex-col gap-2">{[1, 2].map((i) => <Skeleton key={i} shape="row" />)}</div>;

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newKey.trim()) return;
    setFlag.mutate({ key: newKey.trim(), enabled: false });
    setNewKey('');
  };

  return (
    <div>
      {flags.length === 0 ? (
        <p className="text-sm text-text-tertiary">No feature flags yet.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {flags.map((f) => (
            <div key={f.key} className="flex items-center justify-between rounded-md border border-border-subtle px-3 py-2.5">
              <div>
                <p className="font-mono text-sm text-text-primary">{f.key}</p>
                {f.description && <p className="text-xs text-text-tertiary">{f.description}</p>}
              </div>
              <button
                type="button"
                onClick={() => setFlag.mutate({ key: f.key, enabled: !f.enabled })}
                disabled={setFlag.isPending}
                aria-label={`${f.enabled ? 'Disable' : 'Enable'} ${f.key}`}
                className={`flex items-center gap-1.5 text-xs font-medium ${f.enabled ? 'text-positive' : 'text-text-tertiary'}`}
              >
                {f.enabled ? <ToggleRight size={22} aria-hidden="true" /> : <ToggleLeft size={22} aria-hidden="true" />}
                {f.enabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleAdd} className="mt-3 flex gap-2">
        <input
          type="text"
          value={newKey}
          onChange={(e) => setNewKey(e.target.value)}
          placeholder="new_flag_key"
          className="flex-1 rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
        />
        <button
          type="submit"
          disabled={!newKey.trim() || setFlag.isPending}
          className="inline-flex items-center gap-1 rounded-md border border-border-subtle px-3 py-2 text-xs font-medium text-text-secondary transition-colors duration-fast hover:bg-border-subtle disabled:opacity-50"
        >
          <Plus size={13} aria-hidden="true" /> Add Flag (disabled)
        </button>
      </form>
    </div>
  );
}

export default function Admin() {
  const { user } = useAuth();

  if (user?.role !== 'admin') {
    return (
      <div className="mx-auto max-w-md">
        <SetupCard />
      </div>
    );
  }

  return (
    <div>
      <h1 className="flex items-center gap-2 text-2xl font-semibold text-text-primary">
        <Shield size={20} className="text-accent" aria-hidden="true" /> Admin
      </h1>

      <div className="mt-6">
        <Card tier="hero">
          <h3 className="mb-3 text-sm font-semibold text-text-primary">Users</h3>
          <UsersSection />
        </Card>
      </div>

      <div className="mt-6">
        <Card tier="hero">
          <h3 className="mb-1 text-sm font-semibold text-text-primary">Feature Flags</h3>
          <p className="mb-3 text-xs text-text-secondary">
            Toggle a flag on/off without redeploying. <code className="rounded bg-border-subtle px-1">ai_actions_enabled</code> is
            a real kill switch for AI Actions (defaults enabled if no row exists yet).
          </p>
          <FeatureFlagsSection />
        </Card>
      </div>
    </div>
  );
}
