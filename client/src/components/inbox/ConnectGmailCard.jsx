import { useState } from 'react';
import { useGoogleLogin } from '@react-oauth/google';
import { Mail, RefreshCw, Unplug } from 'lucide-react';
import Card from '../common/Card';
import Skeleton from '../common/Skeleton';
import { formatIST } from '../../utils/date';
import { useGmailStatus, useConnectGmail, useDisconnectGmail, useSyncGmail } from '../../hooks/useInbox';

// Read-only scope, requested separately from login — the existing
// GoogleAuthButton's ID-token sign-in flow is completely unaffected by this.
const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';

function summarize(result) {
  const alreadyKnown = result.duplicate + result.alreadySeen;
  return `Scanned ${result.scanned} · ${result.created} new · ${alreadyKnown} already known · ${result.unparseable} skipped`;
}

export default function ConnectGmailCard() {
  const { data: status, isLoading } = useGmailStatus();
  const connectGmail = useConnectGmail();
  const disconnectGmail = useDisconnectGmail();
  const syncGmail = useSyncGmail();
  const [error, setError] = useState(null);
  const [syncSummary, setSyncSummary] = useState(null);

  const login = useGoogleLogin({
    flow: 'auth-code',
    scope: GMAIL_SCOPE,
    onSuccess: async (codeResponse) => {
      setError(null);
      try {
        await connectGmail.mutateAsync(codeResponse.code);
      } catch (err) {
        setError(err.response?.data?.error?.message || 'Failed to connect Gmail.');
      }
    },
    // Google's own consent screen (e.g. "Access blocked" / "app hasn't been
    // verified") is shown INSIDE the popup and closes it before onSuccess
    // fires — this is by far the most common cause while the OAuth consent
    // screen is still in "Testing" publishing status, so the message says
    // so directly instead of a generic "try again."
    onError: () => setError(
      'Gmail authorization was blocked or cancelled. If you saw a Google '
      + '"app hasn’t been verified" or "access blocked" screen, this '
      + 'Google account needs to be added as a test user on the app’s '
      + 'OAuth consent screen in Google Cloud Console before it can connect.'
    ),
  });

  const handleSync = async () => {
    setError(null);
    try {
      setSyncSummary(summarize(await syncGmail.mutateAsync()));
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Sync failed.');
    }
  };

  if (isLoading) {
    return (
      <Card tier="hero">
        <Skeleton shape="text" className="mb-3 w-24" />
        <Skeleton shape="row" />
      </Card>
    );
  }

  return (
    <Card tier="hero">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
          <Mail size={16} className="text-text-tertiary" aria-hidden="true" /> Gmail
        </h3>
        <span className={`text-xs font-medium ${status.connected ? 'text-positive' : 'text-text-tertiary'}`}>
          {status.connected ? 'Connected' : 'Not connected'}
        </span>
      </div>

      {status.connected ? (
        <>
          <p className="mt-2 text-xs text-text-tertiary">
            {status.lastSyncedAt ? `Last synced ${formatIST(status.lastSyncedAt)}` : 'Never synced yet'}
          </p>
          {syncSummary && <p className="mt-2 text-xs text-text-secondary">{syncSummary}</p>}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={handleSync}
              disabled={syncGmail.isPending}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
            >
              <RefreshCw size={13} aria-hidden="true" /> {syncGmail.isPending ? 'Syncing…' : 'Sync now'}
            </button>
            <button
              type="button"
              onClick={() => disconnectGmail.mutate()}
              disabled={disconnectGmail.isPending}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border-subtle px-3 py-1.5 text-xs font-medium text-text-secondary transition-colors duration-fast hover:bg-border-subtle disabled:opacity-50"
            >
              <Unplug size={13} aria-hidden="true" /> Disconnect
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-2 text-xs text-text-secondary">
            Connect Gmail to automatically find transactions from bank/UPI alert emails.
          </p>
          <button
            type="button"
            onClick={() => login()}
            disabled={connectGmail.isPending}
            className="mt-3 w-full rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
          >
            {connectGmail.isPending ? 'Connecting…' : 'Connect Gmail'}
          </button>
        </>
      )}

      {error && <p role="alert" className="mt-2 text-xs text-negative">{error}</p>}
    </Card>
  );
}
