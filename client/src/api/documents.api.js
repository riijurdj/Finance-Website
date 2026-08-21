import apiClient from './client';

export const getDocuments = async () => {
  const r = await apiClient.get('/documents');
  return r.data.data.documents;
};

export const uploadDocument = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const r = await apiClient.post('/documents', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  return r.data.data.document;
};

// A raw <a href> to the API's download URL would only carry the httpOnly
// auth cookie same-site (dev, same registrable domain across ports) — in
// production the frontend/backend are on genuinely different domains, so
// this fetches via apiClient (which does send the cookie cross-origin via
// withCredentials) and triggers the save client-side instead, same pattern
// as useSettings.js's useExportData.
export const downloadDocument = async (id, filename) => {
  const r = await apiClient.get(`/documents/${id}/download`, { responseType: 'blob' });
  const url = URL.createObjectURL(r.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

export const deleteDocument = async (id) => {
  await apiClient.delete(`/documents/${id}`);
};
