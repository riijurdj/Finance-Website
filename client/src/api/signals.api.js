import apiClient from './client';

export const getSignals = async () => {
  const r = await apiClient.get('/signals');
  return r.data.data.signals;
};

export const getSignal = async (ticker) => {
  const r = await apiClient.get(`/signals/${ticker}`);
  return r.data.data.signal;
};

export const getTrackRecord = async () => {
  const r = await apiClient.get('/signals/track-record');
  return r.data.data; // { '1d': {...}, '5d': {...}, '20d': {...} }
};

export const runBacktest = async ({ ticker, startDate, endDate }) => {
  const r = await apiClient.post('/signals/backtest', { ticker, startDate, endDate });
  return r.data.data; // { trades, summary }
};
