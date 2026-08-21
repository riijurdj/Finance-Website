import apiClient from './client';

// Sprint 7 — AI Actions. propose() isn't called directly by the frontend
// (chatWithAdvisor already proposes server-side and returns the action inline
// with its reply) — only confirm/undo are ever called from the UI.
export const confirmAction = async (id) => {
  const r = await apiClient.post(`/ai/actions/${id}/confirm`);
  return r.data.data.action;
};

export const undoAction = async (id) => {
  const r = await apiClient.post(`/ai/actions/${id}/undo`);
  return r.data.data.action;
};
