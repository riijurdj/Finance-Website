import { useQuery } from '@tanstack/react-query';
import * as analyticsApi from '../api/analytics.api';
import { QUERY_KEYS } from '../constants/queryKeys';

const ANALYTICS_STALE_TIME = 5 * 60 * 1000; // scores/breakdowns don't need to refetch on every render

export const useHealthScore = () =>
  useQuery({
    queryKey: QUERY_KEYS.HEALTH_SCORE,
    queryFn: analyticsApi.getHealthScore,
    staleTime: ANALYTICS_STALE_TIME,
  });

// Lazy — only fetched once the "why did this change?" breakdown is actually
// expanded, so a routine dashboard load doesn't pay for two extra requests.
export const useSpendingBreakdown = (enabled) =>
  useQuery({
    queryKey: QUERY_KEYS.SPENDING_BREAKDOWN,
    queryFn: analyticsApi.getSpendingBreakdown,
    staleTime: ANALYTICS_STALE_TIME,
    enabled,
  });

export const useNetWorthChange = (enabled) =>
  useQuery({
    queryKey: QUERY_KEYS.NET_WORTH_CHANGE,
    queryFn: analyticsApi.getNetWorthChange,
    staleTime: ANALYTICS_STALE_TIME,
    enabled,
  });
