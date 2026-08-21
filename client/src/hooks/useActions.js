import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as actionsApi from '../api/actions.api';
import { QUERY_KEYS } from '../constants/queryKeys';

// Confirming/undoing an AI Action can change budgets, expense lists, goals,
// or dashboard totals — invalidate by prefix (React Query matches partially)
// so every affected query refetches regardless of which action type ran.
const AFFECTED_QUERY_KEYS = [['expenses'], QUERY_KEYS.GOALS, QUERY_KEYS.DASHBOARD_SUMMARY];

export const useConfirmAction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: actionsApi.confirmAction,
    onSuccess: () => AFFECTED_QUERY_KEYS.forEach((key) => queryClient.invalidateQueries({ queryKey: key })),
  });
};

export const useUndoAction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: actionsApi.undoAction,
    onSuccess: () => AFFECTED_QUERY_KEYS.forEach((key) => queryClient.invalidateQueries({ queryKey: key })),
  });
};
