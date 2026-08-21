import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as tagsApi from '../api/tags.api';
import { QUERY_KEYS } from '../constants/queryKeys';

export const useTags = () =>
  useQuery({ queryKey: QUERY_KEYS.TAGS, queryFn: tagsApi.getTags });

function useInvalidateTags() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TAGS });
}

export const useCreateTag = () => {
  const invalidate = useInvalidateTags();
  return useMutation({ mutationFn: tagsApi.createTag, onSuccess: invalidate });
};

export const useDeleteTag = () => {
  const invalidate = useInvalidateTags();
  return useMutation({ mutationFn: tagsApi.deleteTag, onSuccess: invalidate });
};
