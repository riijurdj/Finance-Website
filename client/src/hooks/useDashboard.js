import { useQuery, useMutation } from '@tanstack/react-query';
import { getDashboardSummary, exportDashboard } from '../api/dashboard.api';
import { QUERY_KEYS } from '../constants/queryKeys';

export const useDashboardSummary = (period) =>
  useQuery({
    queryKey: [...QUERY_KEYS.DASHBOARD_SUMMARY, period],
    queryFn: () => getDashboardSummary(period),
    staleTime: 5 * 60 * 1000, // aggregates expense data — matches CLAUDE.md's expense: 300s
  });

export const useExportDashboard = () => useMutation({ mutationFn: exportDashboard });
