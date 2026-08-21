import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as portfolioApi from '../api/portfolio.api';
import { QUERY_KEYS } from '../constants/queryKeys';
import { isMarketOpen } from '../utils/date';

// Holdings/summary embed live prices — same 60s cadence as stock data (CLAUDE.md),
// and stop polling once the market's closed for the day.
const PRICE_STALE_TIME = 60 * 1000;
const priceRefetchInterval = () => (isMarketOpen() ? PRICE_STALE_TIME : false);

export const useHoldings = () =>
  useQuery({
    queryKey: QUERY_KEYS.HOLDINGS,
    queryFn: portfolioApi.getHoldings,
    staleTime: PRICE_STALE_TIME,
    refetchInterval: priceRefetchInterval(),
  });

export const usePortfolioSummary = () =>
  useQuery({
    queryKey: QUERY_KEYS.PORTFOLIO_SUMMARY,
    queryFn: portfolioApi.getPortfolioSummary,
    staleTime: PRICE_STALE_TIME,
    refetchInterval: priceRefetchInterval(),
  });

// Scores/benchmark don't need to refetch on every render like live prices do.
const ANALYTICS_STALE_TIME = 5 * 60 * 1000;

export const usePortfolioHealth = () =>
  useQuery({ queryKey: QUERY_KEYS.PORTFOLIO_HEALTH, queryFn: portfolioApi.getPortfolioHealth, staleTime: ANALYTICS_STALE_TIME });

export const useBenchmarkComparison = () =>
  useQuery({ queryKey: QUERY_KEYS.BENCHMARK_COMPARISON, queryFn: portfolioApi.getBenchmarkComparison, staleTime: ANALYTICS_STALE_TIME });

function useInvalidatePortfolio() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.HOLDINGS });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PORTFOLIO_SUMMARY });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.DASHBOARD_SUMMARY });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PORTFOLIO_HEALTH });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BENCHMARK_COMPARISON });
  };
}

export const useAddHolding = () => {
  const invalidate = useInvalidatePortfolio();
  return useMutation({ mutationFn: portfolioApi.addHolding, onSuccess: invalidate });
};

export const useUpdateHolding = () => {
  const invalidate = useInvalidatePortfolio();
  return useMutation({
    mutationFn: ({ id, data }) => portfolioApi.updateHolding(id, data),
    onSuccess: invalidate,
  });
};

export const useDeleteHolding = () => {
  const invalidate = useInvalidatePortfolio();
  return useMutation({ mutationFn: portfolioApi.deleteHolding, onSuccess: invalidate });
};

export const useImportCsv = () => {
  const invalidate = useInvalidatePortfolio();
  return useMutation({ mutationFn: portfolioApi.importCsv, onSuccess: invalidate });
};
