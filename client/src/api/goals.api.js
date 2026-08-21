import apiClient from './client';

export const getGoals = async () => {
  const r = await apiClient.get('/goals');
  return r.data.data.goals;
};

export const addGoal = async (data) => {
  const r = await apiClient.post('/goals', data);
  return r.data.data.goal;
};

export const updateGoal = async (id, data) => {
  const r = await apiClient.put(`/goals/${id}`, data);
  return r.data.data.goal;
};

export const deleteGoal = async (id) => {
  await apiClient.delete(`/goals/${id}`);
};
