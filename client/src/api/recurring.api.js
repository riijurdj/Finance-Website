import apiClient from './client';

export const getRecurring = async () => {
  const r = await apiClient.get('/recurring');
  return r.data.data;
};

export const addRecurringItem = async (data) => {
  const r = await apiClient.post('/recurring', data);
  return r.data.data.item;
};

export const updateRecurringItem = async (id, data) => {
  const r = await apiClient.put(`/recurring/${id}`, data);
  return r.data.data.item;
};

export const deleteRecurringItem = async (id) => {
  await apiClient.delete(`/recurring/${id}`);
};

export const keepRecurringSuggestion = async (suggestion) => {
  const r = await apiClient.post('/recurring/suggestions/keep', suggestion);
  return r.data.data.item;
};

export const ignoreRecurringSuggestion = async (patternKey) => {
  await apiClient.post('/recurring/suggestions/ignore', { patternKey });
};

// Dismissed-pattern state is shared between Recurring and Subscriptions
// (see recurringItem.controller.js) — only mounted here, not duplicated
// under /subscriptions.
export const getDismissedCount = async () => {
  const r = await apiClient.get('/recurring/dismissed/count');
  return r.data.data.count;
};

export const restoreIgnoredSuggestions = async () => {
  await apiClient.post('/recurring/dismissed/restore');
};
