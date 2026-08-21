import apiClient from './client';

export const previewCsvImport = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const r = await apiClient.post('/expenses/import-csv/preview', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return r.data.data;
};

export const importCsv = async (file, mapping) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('mapping', JSON.stringify(mapping));
  const r = await apiClient.post('/expenses/import-csv', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return r.data.data;
};
