import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as watchlistApi from '../api/watchlist.api';
import { QUERY_KEYS } from '../constants/queryKeys';
import { isMarketOpen } from '../utils/date';

const PRICE_STALE_TIME = 60 * 1000;

export const useWatchlist = () =>
  useQuery({
    queryKey: QUERY_KEYS.WATCHLIST,
    queryFn: watchlistApi.getWatchlist,
    staleTime: PRICE_STALE_TIME,
    refetchInterval: isMarketOpen() ? PRICE_STALE_TIME : false,
  });

// Powers the small alert-triggered dot on the sidebar/mobile "Trading" nav item —
// a long staleTime keeps this from polling aggressively just to feed a badge.
export const useTriggeredAlertsCount = () => {
  const { data } = useQuery({
    queryKey: QUERY_KEYS.WATCHLIST,
    queryFn: watchlistApi.getWatchlist,
    staleTime: PRICE_STALE_TIME,
  });
  return data?.filter((s) => s.alertTriggered).length || 0;
};

function useInvalidateWatchlist() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WATCHLIST });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SIGNALS });
  };
}

export const useAddStock = () => {
  const invalidate = useInvalidateWatchlist();
  return useMutation({ mutationFn: watchlistApi.addStock, onSuccess: invalidate });
};

export const useRemoveStock = () => {
  const invalidate = useInvalidateWatchlist();
  return useMutation({ mutationFn: watchlistApi.removeStock, onSuccess: invalidate });
};

export const useSetAlert = () => {
  const invalidate = useInvalidateWatchlist();
  return useMutation({
    mutationFn: ({ ticker, data }) => watchlistApi.setAlert(ticker, data),
    onSuccess: invalidate,
  });
};
