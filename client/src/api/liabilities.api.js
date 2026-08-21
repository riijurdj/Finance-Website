import apiClient from './client';

export const getLiabilities = async () => {
  const r = await apiClient.get('/liabilities');
  return r.data.data.liabilities;
};

export const addLiability = async (data) => {
  const r = await apiClient.post('/liabilities', data);
  return r.data.data.liability;
};

export const updateLiability = async (id, data) => {
  const r = await apiClient.put(`/liabilities/${id}`, data);
  return r.data.data.liability;
};

export const deleteLiability = async (id) => {
  await apiClient.delete(`/liabilities/${id}`);
};
