import apiClient from './client';

export const getRules = async () => {
  const r = await apiClient.get('/rules');
  return r.data.data.rules;
};

export const addRule = async (data) => {
  const r = await apiClient.post('/rules', data);
  return r.data.data.rule;
};

export const updateRule = async (id, data) => {
  const r = await apiClient.put(`/rules/${id}`, data);
  return r.data.data.rule;
};

export const deleteRule = async (id) => {
  await apiClient.delete(`/rules/${id}`);
};
