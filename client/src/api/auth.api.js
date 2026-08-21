import apiClient from './client';

export const register = async (data) => {
  const r = await apiClient.post('/auth/register', data);
  return r.data.data;
};

export const login = async (data) => {
  const r = await apiClient.post('/auth/login', data);
  return r.data.data;
};

export const googleLogin = async (idToken) => {
  const r = await apiClient.post('/auth/google', { idToken });
  return r.data.data;
};

export const logout = async () => {
  const r = await apiClient.post('/auth/logout');
  return r.data.data;
};

export const getMe = async () => {
  const r = await apiClient.get('/auth/me');
  return r.data.data;
};
