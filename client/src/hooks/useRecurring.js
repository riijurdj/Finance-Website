import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as recurringApi from '../api/recurring.api';
import { QUERY_KEYS } from '../constants/queryKeys';

export const useRecurring = () =>
  useQuery({ queryKey: QUERY_KEYS.RECURRING, queryFn: recurringApi.getRecurring });

export const useDismissedCount = () =>
  useQuery({ queryKey: QUERY_KEYS.DISMISSED_COUNT, queryFn: recurringApi.getDismissedCount });

function useInvalidateRecurring() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.RECURRING });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.DISMISSED_COUNT });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.DASHBOARD_SUMMARY });
  };
}

export const useAddRecurringItem = () => {
  const invalidate = useInvalidateRecurring();
  return useMutation({ mutationFn: recurringApi.addRecurringItem, onSuccess: invalidate });
};

export const useUpdateRecurringItem = () => {
  const invalidate = useInvalidateRecurring();
  return useMutation({
    mutationFn: ({ id, data }) => recurringApi.updateRecurringItem(id, data),
    onSuccess: invalidate,
  });
};

export const useDeleteRecurringItem = () => {
  const invalidate = useInvalidateRecurring();
  return useMutation({ mutationFn: recurringApi.deleteRecurringItem, onSuccess: invalidate });
};

export const useKeepRecurringSuggestion = () => {
  const invalidate = useInvalidateRecurring();
  return useMutation({ mutationFn: recurringApi.keepRecurringSuggestion, onSuccess: invalidate });
};

export const useIgnoreRecurringSuggestion = () => {
  const invalidate = useInvalidateRecurring();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: recurringApi.ignoreRecurringSuggestion,
    onSuccess: () => {
      invalidate();
      // Shared dismissed store — an ignore here also hides the pattern on Subscriptions.
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SUBSCRIPTIONS });
    },
  });
};

export const useRestoreIgnoredSuggestions = () => {
  const invalidate = useInvalidateRecurring();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: recurringApi.restoreIgnoredSuggestions,
    onSuccess: () => {
      invalidate();
      // Subscriptions' suggestion list also depends on the shared dismissed store.
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SUBSCRIPTIONS });
    },
  });
};
