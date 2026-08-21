import apiClient from './client';

export const getUpcomingIpos = async (window) => {
  const r = await apiClient.get('/ipo/upcoming', { params: { window } });
  return r.data.data.ipos;
};

export const searchIpos = async (q) => {
  const r = await apiClient.get('/ipo/search', { params: { q } });
  return r.data.data.ipos;
};

export const getTrackedIpos = async () => {
  const r = await apiClient.get('/ipo/watch');
  return r.data.data.ipos;
};

export const watchIpo = async (data) => {
  const r = await apiClient.post('/ipo/watch', data);
  return r.data.data.ipo;
};

export const unwatchIpo = async (id) => {
  await apiClient.delete(`/ipo/watch/${id}`);
};
