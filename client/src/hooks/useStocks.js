import { useQuery } from '@tanstack/react-query';
import * as stocksApi from '../api/stocks.api';
import { QUERY_KEYS } from '../constants/queryKeys';
import { isMarketOpen } from '../utils/date';

const PRICE_STALE_TIME = 60 * 1000;

export const useMarketOverview = () =>
  useQuery({
    queryKey: QUERY_KEYS.MARKET_OVERVIEW,
    queryFn: stocksApi.getMarketOverview,
    staleTime: PRICE_STALE_TIME,
    refetchInterval: isMarketOpen() ? PRICE_STALE_TIME : false,
  });

export const useStockSearch = (query) =>
  useQuery({
    queryKey: QUERY_KEYS.STOCK_SEARCH(query),
    queryFn: () => stocksApi.searchStocks(query),
    enabled: query.length > 1,
    staleTime: 5 * 60 * 1000, // search results don't need to be fresh to the second
  });

export const useStockHistory = (ticker, period = '3m') =>
  useQuery({
    queryKey: QUERY_KEYS.STOCK_HISTORY(ticker, period),
    queryFn: () => stocksApi.getStockHistory(ticker, period),
    enabled: Boolean(ticker),
    staleTime: PRICE_STALE_TIME,
  });

export const useStockFundamentals = (ticker) =>
  useQuery({
    queryKey: QUERY_KEYS.STOCK_FUNDAMENTALS(ticker),
    queryFn: () => stocksApi.getStockFundamentals(ticker),
    enabled: Boolean(ticker),
    staleTime: 5 * 60 * 1000, // P/E, EPS etc. move slowly — no need for 60s freshness
  });
