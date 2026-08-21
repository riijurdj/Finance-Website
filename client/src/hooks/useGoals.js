import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as goalsApi from '../api/goals.api';
import { QUERY_KEYS } from '../constants/queryKeys';

export const useGoals = () =>
  useQuery({ queryKey: QUERY_KEYS.GOALS, queryFn: goalsApi.getGoals });

function useInvalidateGoals() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.GOALS });
}

export const useAddGoal = () => {
  const invalidate = useInvalidateGoals();
  return useMutation({ mutationFn: goalsApi.addGoal, onSuccess: invalidate });
};

export const useUpdateGoal = () => {
  const invalidate = useInvalidateGoals();
  return useMutation({
    mutationFn: ({ id, data }) => goalsApi.updateGoal(id, data),
    onSuccess: invalidate,
  });
};

export const useDeleteGoal = () => {
  const invalidate = useInvalidateGoals();
  return useMutation({ mutationFn: goalsApi.deleteGoal, onSuccess: invalidate });
};
