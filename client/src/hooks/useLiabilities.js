import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as liabilitiesApi from '../api/liabilities.api';
import { QUERY_KEYS } from '../constants/queryKeys';

export const useLiabilities = () =>
  useQuery({ queryKey: QUERY_KEYS.LIABILITIES, queryFn: liabilitiesApi.getLiabilities });

function useInvalidateLiabilities() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.LIABILITIES });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.DASHBOARD_SUMMARY });
  };
}

export const useAddLiability = () => {
  const invalidate = useInvalidateLiabilities();
  return useMutation({ mutationFn: liabilitiesApi.addLiability, onSuccess: invalidate });
};

export const useUpdateLiability = () => {
  const invalidate = useInvalidateLiabilities();
  return useMutation({
    mutationFn: ({ id, data }) => liabilitiesApi.updateLiability(id, data),
    onSuccess: invalidate,
  });
};

export const useDeleteLiability = () => {
  const invalidate = useInvalidateLiabilities();
  return useMutation({ mutationFn: liabilitiesApi.deleteLiability, onSuccess: invalidate });
};
