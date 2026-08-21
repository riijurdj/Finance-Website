import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as ipoApi from '../api/ipo.api';
import { QUERY_KEYS } from '../constants/queryKeys';

export const useUpcomingIpos = (window) =>
  useQuery({
    queryKey: QUERY_KEYS.IPO_UPCOMING(window),
    queryFn: () => ipoApi.getUpcomingIpos(window),
    staleTime: 60 * 60 * 1000, // matches the 12h server-side cache — no point refetching sooner
  });

export const useIpoSearch = (query) =>
  useQuery({
    queryKey: QUERY_KEYS.IPO_SEARCH(query),
    queryFn: () => ipoApi.searchIpos(query),
    enabled: query.length > 1,
  });

export const useTrackedIpos = () =>
  useQuery({ queryKey: QUERY_KEYS.IPO_TRACKED, queryFn: ipoApi.getTrackedIpos });

export const useWatchIpo = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ipoApi.watchIpo,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.IPO_TRACKED }),
  });
};

export const useUnwatchIpo = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ipoApi.unwatchIpo,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.IPO_TRACKED }),
  });
};
