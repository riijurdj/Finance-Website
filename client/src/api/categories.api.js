import apiClient from './client';

export const getCategories = async () => {
  const r = await apiClient.get('/categories');
  return r.data.data; // { builtIn, custom }
};

export const createCategory = async (name) => {
  const r = await apiClient.post('/categories', { name });
  return r.data.data.category;
};

export const deleteCategory = async (id) => {
  await apiClient.delete(`/categories/${id}`);
};
