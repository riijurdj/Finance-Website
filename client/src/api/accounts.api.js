import apiClient from './client';

export const getAccounts = async () => {
  const r = await apiClient.get('/accounts');
  return r.data.data.accounts;
};

export const addAccount = async (data) => {
  const r = await apiClient.post('/accounts', data);
  return r.data.data.account;
};

export const updateAccount = async (id, data) => {
  const r = await apiClient.put(`/accounts/${id}`, data);
  return r.data.data.account;
};

export const deleteAccount = async (id) => {
  await apiClient.delete(`/accounts/${id}`);
};
