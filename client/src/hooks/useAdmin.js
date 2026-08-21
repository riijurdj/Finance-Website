import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as adminApi from '../api/admin.api';
import { useAuth } from './useAuth';

const QUERY_KEYS = {
  USERS: ['admin', 'users'],
  FEATURE_FLAGS: ['admin', 'feature-flags'],
};

// The server reissues fresh cookies with the new role (see admin.controller.js's
// setup handler) — this just needs to update the client's own user state to
// match, so nav/route gating reacts immediately without a page reload.
export const useSetupFirstAdmin = () => {
  const { updateUser } = useAuth();
  return useMutation({ mutationFn: adminApi.setupFirstAdmin, onSuccess: updateUser });
};

export const useUsers = () => useQuery({ queryKey: QUERY_KEYS.USERS, queryFn: adminApi.getUsers });

export const useFeatureFlags = () => useQuery({ queryKey: QUERY_KEYS.FEATURE_FLAGS, queryFn: adminApi.getFeatureFlags });

function useInvalidateUsers() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.USERS });
}

export const usePromoteUser = () => {
  const invalidate = useInvalidateUsers();
  return useMutation({ mutationFn: adminApi.promoteUser, onSuccess: invalidate });
};

export const useDemoteUser = () => {
  const invalidate = useInvalidateUsers();
  return useMutation({ mutationFn: adminApi.demoteUser, onSuccess: invalidate });
};

export const useSetFeatureFlag = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminApi.setFeatureFlag,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.FEATURE_FLAGS }),
  });
};
