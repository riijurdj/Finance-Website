import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as inboxApi from '../api/inbox.api';
import { QUERY_KEYS } from '../constants/queryKeys';

export const useGmailStatus = () =>
  useQuery({ queryKey: QUERY_KEYS.INBOX_GMAIL_STATUS, queryFn: inboxApi.getGmailStatus });

export const useCandidates = () =>
  useQuery({ queryKey: QUERY_KEYS.INBOX_CANDIDATES, queryFn: inboxApi.getCandidates });

// Powers the small nav badge dot, same pattern as useWatchlist.js's
// useTriggeredAlertsCount.
export const usePendingCandidatesCount = () => {
  const { data } = useQuery({ queryKey: QUERY_KEYS.INBOX_CANDIDATES, queryFn: inboxApi.getCandidates });
  return data?.length || 0;
};

function useInvalidateGmailStatus() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.INBOX_GMAIL_STATUS });
}

function useInvalidateCandidates() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.INBOX_CANDIDATES });
}

export const useConnectGmail = () => {
  const invalidate = useInvalidateGmailStatus();
  return useMutation({ mutationFn: inboxApi.connectGmail, onSuccess: invalidate });
};

export const useDisconnectGmail = () => {
  const invalidate = useInvalidateGmailStatus();
  return useMutation({ mutationFn: inboxApi.disconnectGmail, onSuccess: invalidate });
};

export const useSyncGmail = () => {
  const invalidateCandidates = useInvalidateCandidates();
  const invalidateStatus = useInvalidateGmailStatus();
  return useMutation({
    mutationFn: inboxApi.syncGmail,
    onSuccess: () => {
      invalidateCandidates();
      invalidateStatus();
    },
  });
};

export const useUploadStatement = () => {
  const invalidate = useInvalidateCandidates();
  return useMutation({ mutationFn: inboxApi.uploadStatement, onSuccess: invalidate });
};

export const useConfirmCandidate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: inboxApi.confirmCandidate,
    onSuccess: () => {
      // A confirmed candidate becomes a real Transaction — refresh everything
      // that depends on the transaction list, same invalidation shape as
      // useExpenses.js's useAddTransaction.
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.INBOX_CANDIDATES });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.DASHBOARD_SUMMARY });
    },
  });
};

export const useRejectCandidate = () => {
  const invalidate = useInvalidateCandidates();
  return useMutation({ mutationFn: inboxApi.rejectCandidate, onSuccess: invalidate });
};
