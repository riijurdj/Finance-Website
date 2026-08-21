import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as categoriesApi from '../api/categories.api';
import { QUERY_KEYS } from '../constants/queryKeys';

export const useCategories = () =>
  useQuery({ queryKey: QUERY_KEYS.CATEGORIES, queryFn: categoriesApi.getCategories });

// Flat list of every valid category name (built-in + custom) — the shape
// dropdowns elsewhere in the app want, without each caller re-deriving it.
export const useCategoryNames = () => {
  const { data, ...rest } = useCategories();
  const names = data ? [...data.builtIn, ...data.custom.map((c) => c.name)] : undefined;
  return { ...rest, data: names };
};

function useInvalidateCategories() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CATEGORIES });
}

export const useCreateCategory = () => {
  const invalidate = useInvalidateCategories();
  return useMutation({ mutationFn: categoriesApi.createCategory, onSuccess: invalidate });
};

export const useDeleteCategory = () => {
  const invalidate = useInvalidateCategories();
  return useMutation({ mutationFn: categoriesApi.deleteCategory, onSuccess: invalidate });
};
