import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as accountsApi from '../api/accounts.api';
import { QUERY_KEYS } from '../constants/queryKeys';

export const useAccounts = () =>
  useQuery({ queryKey: QUERY_KEYS.ACCOUNTS, queryFn: accountsApi.getAccounts });

function useInvalidateAccounts() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ACCOUNTS });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.DASHBOARD_SUMMARY });
  };
}

export const useAddAccount = () => {
  const invalidate = useInvalidateAccounts();
  return useMutation({ mutationFn: accountsApi.addAccount, onSuccess: invalidate });
};

export const useUpdateAccount = () => {
  const invalidate = useInvalidateAccounts();
  return useMutation({
    mutationFn: ({ id, data }) => accountsApi.updateAccount(id, data),
    onSuccess: invalidate,
  });
};

export const useDeleteAccount = () => {
  const invalidate = useInvalidateAccounts();
  return useMutation({ mutationFn: accountsApi.deleteAccount, onSuccess: invalidate });
};
