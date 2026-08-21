import apiClient from './client';

export const getTransactions = async (filters = {}, page = 1, limit = 20) => {
  const r = await apiClient.get('/expenses', { params: { ...filters, page, limit } });
  return { transactions: r.data.data.transactions, meta: r.data.meta };
};

export const addTransaction = async (data) => {
  const r = await apiClient.post('/expenses', data);
  return r.data.data.transaction;
};

export const updateTransaction = async (id, data) => {
  const r = await apiClient.put(`/expenses/${id}`, data);
  return r.data.data.transaction;
};

export const deleteTransaction = async (id) => {
  await apiClient.delete(`/expenses/${id}`);
};

export const getExpenseSummary = async () => {
  const r = await apiClient.get('/expenses/summary');
  return r.data.data;
};

export const getBudgets = async () => {
  const r = await apiClient.get('/expenses/budgets');
  return r.data.data;
};

export const setBudget = async (category, limit) => {
  const r = await apiClient.post('/expenses/budgets', { category, limit });
  return r.data.data.budget;
};

export const copyBudgetsFromPreviousMonth = async () => {
  const r = await apiClient.post('/expenses/budgets/copy-previous');
  return r.data.data;
};
