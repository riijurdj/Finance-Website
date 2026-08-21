import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as expensesApi from '../api/expenses.api';
import { QUERY_KEYS } from '../constants/queryKeys';

const EXPENSE_STALE_TIME = 5 * 60 * 1000; // CLAUDE.md: expense: 300s

export const useTransactions = (filters = {}, page = 1) =>
  useQuery({
    queryKey: QUERY_KEYS.EXPENSES({ ...filters, page }),
    queryFn: () => expensesApi.getTransactions(filters, page),
    staleTime: EXPENSE_STALE_TIME,
  });

export const useExpenseSummary = () =>
  useQuery({
    queryKey: QUERY_KEYS.EXPENSES_SUMMARY,
    queryFn: expensesApi.getExpenseSummary,
    staleTime: EXPENSE_STALE_TIME,
  });

export const useBudgets = () =>
  useQuery({
    queryKey: QUERY_KEYS.BUDGETS,
    queryFn: expensesApi.getBudgets,
    staleTime: EXPENSE_STALE_TIME,
  });

function useInvalidateExpenses() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['expenses'] });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.DASHBOARD_SUMMARY });
  };
}

export const useAddTransaction = () => {
  const invalidate = useInvalidateExpenses();
  return useMutation({ mutationFn: expensesApi.addTransaction, onSuccess: invalidate });
};

export const useUpdateTransaction = () => {
  const invalidate = useInvalidateExpenses();
  return useMutation({
    mutationFn: ({ id, data }) => expensesApi.updateTransaction(id, data),
    onSuccess: invalidate,
  });
};

export const useDeleteTransaction = () => {
  const invalidate = useInvalidateExpenses();
  return useMutation({ mutationFn: expensesApi.deleteTransaction, onSuccess: invalidate });
};

export const useSetBudget = () => {
  const invalidate = useInvalidateExpenses();
  return useMutation({
    mutationFn: ({ category, limit }) => expensesApi.setBudget(category, limit),
    onSuccess: invalidate,
  });
};

export const useCopyBudgetsFromPreviousMonth = () => {
  const invalidate = useInvalidateExpenses();
  return useMutation({ mutationFn: expensesApi.copyBudgetsFromPreviousMonth, onSuccess: invalidate });
};
