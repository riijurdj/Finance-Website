import { useQuery, useMutation } from '@tanstack/react-query';
import * as signalsApi from '../api/signals.api';
import { QUERY_KEYS } from '../constants/queryKeys';

// Signals are server-cached for 15 min (Signal model TTL) — polling faster than
// that just re-serves the same cached document, so a 60s client staleTime keeps
// the UI responsive to a fresh watchlist without hammering the endpoint.
const SIGNALS_STALE_TIME = 60 * 1000;

export const useSignals = () =>
  useQuery({
    queryKey: QUERY_KEYS.SIGNALS,
    queryFn: signalsApi.getSignals,
    staleTime: SIGNALS_STALE_TIME,
  });

// Aggregate history — doesn't need to refetch on every render.
export const useTrackRecord = () =>
  useQuery({
    queryKey: QUERY_KEYS.SIGNAL_TRACK_RECORD,
    queryFn: signalsApi.getTrackRecord,
    staleTime: 5 * 60 * 1000,
  });

export const useBacktest = () => useMutation({ mutationFn: signalsApi.runBacktest });
