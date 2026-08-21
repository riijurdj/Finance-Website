import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as settingsApi from '../api/settings.api';
import { useAuth } from './useAuth';

export const useUpdateProfile = () => {
  const { updateUser } = useAuth();
  return useMutation({
    mutationFn: settingsApi.updateProfile,
    onSuccess: (user) => updateUser(user),
  });
};

// Password change invalidates the session server-side (cookies cleared) — the
// caller is responsible for redirecting to /login after this resolves.
export const useChangePassword = () => {
  const { updateUser } = useAuth();
  return useMutation({
    mutationFn: settingsApi.changePassword,
    onSuccess: () => updateUser(null),
  });
};

export const useLogoutEverywhere = () => {
  const { updateUser } = useAuth();
  return useMutation({
    mutationFn: settingsApi.logoutEverywhere,
    onSuccess: () => updateUser(null),
  });
};

// Triggers a browser download of the exported JSON rather than returning data
// to render — there's nothing to cache, so this is a mutation, not a query.
export const useExportData = () =>
  useMutation({
    mutationFn: async () => {
      const data = await settingsApi.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'financeai-export.json';
      link.click();
      URL.revokeObjectURL(url);
    },
  });

// Named useDeleteUserAccount (not useDeleteAccount) to avoid colliding with
// useAccounts.js's useDeleteAccount, which deletes a financial Account entity
// (bank/cash/FD), an unrelated concept that happens to share the word "account".
export const useDeleteUserAccount = () => {
  const { updateUser } = useAuth();
  return useMutation({
    mutationFn: settingsApi.deleteAccount,
    onSuccess: () => updateUser(null),
  });
};

// Every query touches data this wipes (holdings, transactions, accounts,
// goals, recurring items, etc.) — invalidating the whole cache is simpler
// and safer than hand-maintaining a list of affected query keys here.
export const useWipeData = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: settingsApi.wipeData,
    onSuccess: () => queryClient.invalidateQueries(),
  });
};
