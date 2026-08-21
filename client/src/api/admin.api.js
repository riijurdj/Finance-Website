import apiClient from './client';

export const setupFirstAdmin = async (token) => {
  const r = await apiClient.post('/admin/setup', { token });
  return r.data.data.user;
};

export const getUsers = async () => {
  const r = await apiClient.get('/admin/users');
  return r.data.data.users;
};

export const promoteUser = async (id) => {
  const r = await apiClient.post(`/admin/users/${id}/promote`);
  return r.data.data.user;
};

export const demoteUser = async (id) => {
  const r = await apiClient.post(`/admin/users/${id}/demote`);
  return r.data.data.user;
};

export const getFeatureFlags = async () => {
  const r = await apiClient.get('/admin/feature-flags');
  return r.data.data.flags;
};

export const setFeatureFlag = async ({ key, enabled, description }) => {
  const r = await apiClient.put(`/admin/feature-flags/${key}`, { enabled, description });
  return r.data.data.flag;
};
