import { createContext, useEffect, useState, useCallback } from 'react';
import { useDispatch } from 'react-redux';
import * as authApi from '../api/auth.api';
import { setUser, clearUser } from '../store/slices/auth.slice';

export const AuthContext = createContext(null);

// The Redux auth.slice is the single source of truth for `user` state — this
// context is a thin wrapper exposing the auth actions (login/register/logout)
// so components don't import the API layer directly. Avoids two competing
// stores drifting out of sync.
export function AuthProvider({ children }) {
  const dispatch = useDispatch();
  const [user, setLocalUser] = useState(null);
  const [loading, setLoading] = useState(true); // true while hydrating session on first load

  const applyUser = useCallback(
    (u) => {
      setLocalUser(u);
      dispatch(u ? setUser(u) : clearUser());
    },
    [dispatch]
  );

  useEffect(() => {
    authApi
      .getMe()
      .then(({ user: me }) => applyUser(me))
      .catch(() => applyUser(null))
      .finally(() => setLoading(false));
  }, [applyUser]);

  // Fired by the axios interceptor (client.js) when a mid-session refresh
  // fails on some other protected call — imperative code outside React can't
  // call applyUser directly, so it signals through this instead.
  useEffect(() => {
    const handleSessionExpired = () => applyUser(null);
    window.addEventListener('auth:session-expired', handleSessionExpired);
    return () => window.removeEventListener('auth:session-expired', handleSessionExpired);
  }, [applyUser]);

  const login = useCallback(
    async (email, password) => {
      const { user: u } = await authApi.login({ email, password });
      applyUser(u);
      return u;
    },
    [applyUser]
  );

  const register = useCallback(
    async (data) => {
      const { user: u } = await authApi.register(data);
      applyUser(u);
      return u;
    },
    [applyUser]
  );

  const loginWithGoogle = useCallback(
    async (idToken) => {
      const { user: u } = await authApi.googleLogin(idToken);
      applyUser(u);
      return u;
    },
    [applyUser]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      applyUser(null);
    }
  }, [applyUser]);

  const value = {
    user,
    isAuthenticated: Boolean(user),
    loading,
    login,
    register,
    loginWithGoogle,
    logout,
    // For flows that mutate the user server-side without going through the
    // login/register/logout endpoints — Settings' profile update (refresh the
    // cached user) and password-change/account-deletion (both already clear
    // cookies server-side, this just syncs local state to match).
    updateUser: applyUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
