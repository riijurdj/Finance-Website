import apiClient from './client';

export const getWatchlist = async () => {
  const r = await apiClient.get('/watchlist');
  return r.data.data.stocks;
};

export const addStock = async (data) => {
  await apiClient.post('/watchlist', data);
};

export const removeStock = async (ticker) => {
  await apiClient.delete(`/watchlist/${ticker}`);
};

export const setAlert = async (ticker, data) => {
  await apiClient.put(`/watchlist/${ticker}/alert`, data);
};
