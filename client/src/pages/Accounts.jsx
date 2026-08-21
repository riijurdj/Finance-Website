import { useState } from 'react';
import { Plus, Wallet, CreditCard } from 'lucide-react';
import Card from '../components/common/Card';
import Skeleton from '../components/common/Skeleton';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import AccountCard from '../components/accounts/AccountCard';
import LiabilityCard from '../components/accounts/LiabilityCard';
import AddAccountModal from '../components/accounts/AddAccountModal';
import AddLiabilityModal from '../components/accounts/AddLiabilityModal';
import { useAccounts } from '../hooks/useAccounts';
import { useLiabilities } from '../hooks/useLiabilities';

// Filled accent + glow, matching the app's established primary-action button
// convention (e.g. ConnectGmailCard's "Connect Gmail") — previously an
// outline-only secondary style that read as flat/unthemed next to the
// hero-tier cards below it.
function AddButton({ onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white shadow-[0_0_12px_rgb(var(--glow-color)/0.35)] transition-transform duration-instant hover:brightness-110 active:scale-[0.97]"
    >
      <Plus size={14} /> {label}
    </button>
  );
}

export default function Accounts() {
  const { data: accounts, isLoading: accountsLoading, isError: accountsError, refetch: refetchAccounts } = useAccounts();
  const { data: liabilities, isLoading: liabilitiesLoading, isError: liabilitiesError, refetch: refetchLiabilities } = useLiabilities();
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [showAddLiability, setShowAddLiability] = useState(false);

  if (accountsError || liabilitiesError) {
    return <ErrorState message="Couldn't load your accounts." onRetry={() => { refetchAccounts(); refetchLiabilities(); }} />;
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-text-primary">Accounts</h1>
      <p className="mt-1 text-sm text-text-secondary">
        Manual entry for now — no bank sync yet. Keep balances up to date for an accurate net worth.
      </p>

      <div className="mt-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
            <Wallet size={16} className="text-text-tertiary" aria-hidden="true" /> Assets
          </h2>
          <AddButton onClick={() => setShowAddAccount(true)} label="Add Account" />
        </div>

        {accountsLoading ? (
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} shape="card" />)}
          </div>
        ) : accounts.length === 0 ? (
          <div className="mt-3">
            <Card tier="hero">
              <EmptyState
                icon={Wallet}
                message="No accounts yet — add your bank, cash, or FD balances to get an accurate net worth."
                actionLabel="Add Account"
                onAction={() => setShowAddAccount(true)}
              />
            </Card>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {accounts.map((a) => <AccountCard key={a._id} {...a} />)}
          </div>
        )}
      </div>

      <div className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
            <CreditCard size={16} className="text-text-tertiary" aria-hidden="true" /> Liabilities
          </h2>
          <AddButton onClick={() => setShowAddLiability(true)} label="Add Liability" />
        </div>

        {liabilitiesLoading ? (
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2].map((i) => <Skeleton key={i} shape="card" />)}
          </div>
        ) : liabilities.length === 0 ? (
          <div className="mt-3">
            <Card tier="hero">
              <EmptyState
                icon={CreditCard}
                message="No liabilities yet — add credit cards, loans, or EMIs to see them subtracted from your net worth."
                actionLabel="Add Liability"
                onAction={() => setShowAddLiability(true)}
              />
            </Card>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {liabilities.map((l) => <LiabilityCard key={l._id} {...l} />)}
          </div>
        )}
      </div>

      {showAddAccount && <AddAccountModal onClose={() => setShowAddAccount(false)} />}
      {showAddLiability && <AddLiabilityModal onClose={() => setShowAddLiability(false)} />}
    </div>
  );
}
