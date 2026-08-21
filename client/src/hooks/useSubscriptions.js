import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as subscriptionsApi from '../api/subscriptions.api';
import { QUERY_KEYS } from '../constants/queryKeys';

export const useSubscriptions = () =>
  useQuery({ queryKey: QUERY_KEYS.SUBSCRIPTIONS, queryFn: subscriptionsApi.getSubscriptions });

function useInvalidateSubscriptions() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SUBSCRIPTIONS });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.DASHBOARD_SUMMARY });
  };
}

export const useAddSubscription = () => {
  const invalidate = useInvalidateSubscriptions();
  return useMutation({ mutationFn: subscriptionsApi.addSubscription, onSuccess: invalidate });
};

export const useUpdateSubscription = () => {
  const invalidate = useInvalidateSubscriptions();
  return useMutation({
    mutationFn: ({ id, data }) => subscriptionsApi.updateSubscription(id, data),
    onSuccess: invalidate,
  });
};

export const useDeleteSubscription = () => {
  const invalidate = useInvalidateSubscriptions();
  return useMutation({ mutationFn: subscriptionsApi.deleteSubscription, onSuccess: invalidate });
};

export const useKeepSubscriptionSuggestion = () => {
  const invalidate = useInvalidateSubscriptions();
  return useMutation({ mutationFn: subscriptionsApi.keepSubscriptionSuggestion, onSuccess: invalidate });
};

export const useIgnoreSubscriptionSuggestion = () => {
  const invalidate = useInvalidateSubscriptions();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: subscriptionsApi.ignoreSubscriptionSuggestion,
    onSuccess: () => {
      invalidate();
      // Shared dismissed store — an ignore here also hides the pattern on Recurring,
      // and Recurring owns the dismissed-count query.
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.RECURRING });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.DISMISSED_COUNT });
    },
  });
};
