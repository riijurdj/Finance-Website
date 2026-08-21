import apiClient from './client';

export const getGmailStatus = async () => {
  const r = await apiClient.get('/inbox/gmail/status');
  return r.data.data;
};

export const connectGmail = async (code) => {
  const r = await apiClient.post('/inbox/gmail/connect', { code });
  return r.data.data;
};

export const disconnectGmail = async () => {
  await apiClient.delete('/inbox/gmail/connect');
};

export const syncGmail = async () => {
  const r = await apiClient.post('/inbox/sync-gmail');
  return r.data.data;
};

export const uploadStatement = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const r = await apiClient.post('/inbox/upload-statement', formData);
  return r.data.data;
};

export const getCandidates = async () => {
  const r = await apiClient.get('/inbox');
  return r.data.data.candidates;
};

export const confirmCandidate = async (id) => {
  const r = await apiClient.post(`/inbox/${id}/confirm`);
  return r.data.data.transaction;
};

export const rejectCandidate = async (id) => {
  await apiClient.post(`/inbox/${id}/reject`);
};
