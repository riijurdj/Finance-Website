import apiClient from './client';

export const getTags = async () => {
  const r = await apiClient.get('/tags');
  return r.data.data.tags;
};

export const createTag = async (name) => {
  const r = await apiClient.post('/tags', { name });
  return r.data.data.tag;
};

export const deleteTag = async (id) => {
  await apiClient.delete(`/tags/${id}`);
};
