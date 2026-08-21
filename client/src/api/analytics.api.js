import apiClient from './client';

export const getHealthScore = async () => {
  const r = await apiClient.get('/analytics/health-score');
  return r.data.data;
};

export const getSpendingBreakdown = async () => {
  const r = await apiClient.get('/analytics/spending-breakdown');
  return r.data.data;
};

export const getNetWorthChange = async () => {
  const r = await apiClient.get('/analytics/net-worth-change');
  return r.data.data;
};
