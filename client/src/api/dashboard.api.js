import apiClient from './client';

export const getDashboardSummary = async (period) => {
  const r = await apiClient.get('/dashboard/summary', { params: period ? { period } : {} });
  return r.data.data;
};

// Sprint 6 — same authenticated blob-fetch pattern as documents.api.js's
// downloadDocument: a raw <a href> would only carry the httpOnly auth
// cookie same-site, which breaks once frontend/backend are on different
// production domains.
export const exportDashboard = async (format) => {
  const r = await apiClient.get('/dashboard/export', { params: { format }, responseType: 'blob' });
  const url = URL.createObjectURL(r.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = `financeai-dashboard.${format}`;
  link.click();
  URL.revokeObjectURL(url);
};
