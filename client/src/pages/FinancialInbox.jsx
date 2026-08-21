import { useState } from 'react';
import { Inbox as InboxIcon } from 'lucide-react';
import Card from '../components/common/Card';
import Skeleton from '../components/common/Skeleton';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import ConnectGmailCard from '../components/inbox/ConnectGmailCard';
import UploadStatementCard from '../components/inbox/UploadStatementCard';
import UploadDocumentCard from '../components/inbox/UploadDocumentCard';
import DocumentsList from '../components/inbox/DocumentsList';
import CandidateCard from '../components/inbox/CandidateCard';
import { useCandidates, useConfirmCandidate } from '../hooks/useInbox';

export default function FinancialInbox() {
  const { data: candidates, isLoading, isError, refetch } = useCandidates();
  const confirmCandidate = useConfirmCandidate();
  const [bulkConfirming, setBulkConfirming] = useState(false);

  if (isError) {
    return <ErrorState message="Couldn't load your Financial Inbox." onRetry={refetch} />;
  }

  const highConfidenceIds = (candidates || []).filter((c) => c.confidence === 'high').map((c) => c._id);

  const handleConfirmAllHighConfidence = async () => {
    setBulkConfirming(true);
    try {
      // Sequential, not Promise.all — keeps each confirm's cache invalidation
      // simple and avoids bursting the API with N simultaneous writes.
      for (const id of highConfidenceIds) {
        await confirmCandidate.mutateAsync(id);
      }
    } finally {
      setBulkConfirming(false);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold text-text-primary">Financial Inbox</h1>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <ConnectGmailCard />
        <UploadStatementCard />
        <UploadDocumentCard />
      </div>

      <div className="mt-6">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} shape="card" />)}
          </div>
        ) : candidates.length === 0 ? (
          <Card tier="hero">
            <EmptyState
              icon={InboxIcon}
              message="No new financial events found yet. Connect Gmail or upload a bank statement PDF to start finding transactions automatically."
            />
          </Card>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-text-secondary">
                {candidates.length} new financial event{candidates.length === 1 ? '' : 's'} found.
              </p>
              {highConfidenceIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleConfirmAllHighConfidence}
                  disabled={bulkConfirming}
                  className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
                >
                  {bulkConfirming ? 'Confirming…' : `Confirm All High Confidence (${highConfidenceIds.length})`}
                </button>
              )}
            </div>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {candidates.map((c) => <CandidateCard key={c._id} {...c} />)}
            </div>
          </>
        )}
      </div>

      <div className="mt-6">
        <DocumentsList />
      </div>
    </div>
  );
}
