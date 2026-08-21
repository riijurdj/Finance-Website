import apiClient from './client';

export const getMarketOverview = async () => {
  const r = await apiClient.get('/stocks/market');
  return r.data.data;
};

export const searchStocks = async (query) => {
  const r = await apiClient.get('/stocks/search', { params: { q: query } });
  return r.data.data.results;
};

export const getStockHistory = async (ticker, period = '3m') => {
  const r = await apiClient.get(`/stocks/history/${ticker}`, { params: { period } });
  return r.data.data.history;
};

export const getStockFundamentals = async (ticker) => {
  const r = await apiClient.get(`/stocks/fundamentals/${ticker}`);
  return r.data.data;
};
