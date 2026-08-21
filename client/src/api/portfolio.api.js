import apiClient from './client';

export const getHoldings = async () => {
  const r = await apiClient.get('/portfolio');
  return r.data.data.holdings;
};

export const getPortfolioSummary = async () => {
  const r = await apiClient.get('/portfolio/summary');
  return r.data.data;
};

export const addHolding = async (data) => {
  const r = await apiClient.post('/portfolio', data);
  return r.data.data.holding;
};

export const updateHolding = async (id, data) => {
  const r = await apiClient.put(`/portfolio/${id}`, data);
  return r.data.data.holding;
};

export const deleteHolding = async (id) => {
  await apiClient.delete(`/portfolio/${id}`);
};

export const getPortfolioHealth = async () => {
  const r = await apiClient.get('/portfolio/health');
  return r.data.data;
};

export const getBenchmarkComparison = async () => {
  const r = await apiClient.get('/portfolio/benchmark');
  return r.data.data;
};

export const importCsv = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const r = await apiClient.post('/portfolio/import-csv', formData);
  return r.data.data;
};
