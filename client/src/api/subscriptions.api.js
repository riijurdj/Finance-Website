import apiClient from './client';

export const getSubscriptions = async () => {
  const r = await apiClient.get('/subscriptions');
  return r.data.data;
};

export const addSubscription = async (data) => {
  const r = await apiClient.post('/subscriptions', data);
  return r.data.data.item;
};

export const updateSubscription = async (id, data) => {
  const r = await apiClient.put(`/subscriptions/${id}`, data);
  return r.data.data.item;
};

export const deleteSubscription = async (id) => {
  await apiClient.delete(`/subscriptions/${id}`);
};

export const keepSubscriptionSuggestion = async (suggestion) => {
  const r = await apiClient.post('/subscriptions/suggestions/keep', suggestion);
  return r.data.data.item;
};

// Dismissing here writes to the same shared DismissedRecurringPattern store
// as /recurring/suggestions/ignore — count/restore live only on the
// Recurring page's API (recurring.api.js).
export const ignoreSubscriptionSuggestion = async (patternKey) => {
  await apiClient.post('/subscriptions/suggestions/ignore', { patternKey });
};
