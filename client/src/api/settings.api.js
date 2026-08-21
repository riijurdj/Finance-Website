import apiClient from './client';

export const updateProfile = async (data) => {
  const r = await apiClient.put('/settings/profile', data);
  return r.data.data.user;
};

export const changePassword = async (data) => {
  await apiClient.put('/settings/password', data);
};

export const logoutEverywhere = async () => {
  await apiClient.post('/settings/logout-everywhere');
};

export const exportData = async () => {
  const r = await apiClient.get('/settings/export');
  return r.data.data;
};

export const deleteAccount = async (data) => {
  await apiClient.delete('/settings/account', { data });
};

export const wipeData = async (data) => {
  await apiClient.post('/settings/wipe-data', data);
};
