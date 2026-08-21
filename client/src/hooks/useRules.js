import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as rulesApi from '../api/rules.api';
import { QUERY_KEYS } from '../constants/queryKeys';

export const useRules = () =>
  useQuery({ queryKey: QUERY_KEYS.RULES, queryFn: rulesApi.getRules });

function useInvalidateRules() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.RULES });
}

export const useAddRule = () => {
  const invalidate = useInvalidateRules();
  return useMutation({ mutationFn: rulesApi.addRule, onSuccess: invalidate });
};

export const useUpdateRule = () => {
  const invalidate = useInvalidateRules();
  return useMutation({ mutationFn: ({ id, data }) => rulesApi.updateRule(id, data), onSuccess: invalidate });
};

export const useDeleteRule = () => {
  const invalidate = useInvalidateRules();
  return useMutation({ mutationFn: rulesApi.deleteRule, onSuccess: invalidate });
};
