import axios from 'axios';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  withCredentials: true,
});

// These endpoints manage their own error handling (AuthContext / Login / Register
// pages) — a 401 from them is an expected outcome, not a dead session that needs
// refreshing. Excluding them here is what stops the interceptor from trying to
// "refresh" the very call that establishes whether a session exists at all.
const AUTH_BOOTSTRAP_PATHS = ['/auth/me', '/auth/login', '/auth/register', '/auth/google', '/auth/refresh'];

let isRefreshing = false;
let pendingQueue = [];

function flushQueue(error) {
  pendingQueue.forEach(({ resolve, reject }) => (error ? reject(error) : resolve()));
  pendingQueue = [];
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;
    const isBootstrapPath = AUTH_BOOTSTRAP_PATHS.some((p) => config?.url?.includes(p));

    if (response?.status !== 401 || config._retry || isBootstrapPath) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        pendingQueue.push({ resolve, reject });
      }).then(() => apiClient(config));
    }

    config._retry = true;
    isRefreshing = true;
    try {
      await apiClient.post('/auth/refresh');
      flushQueue(null);
      return apiClient(config);
    } catch (refreshError) {
      flushQueue(refreshError);
      // Let AuthContext decide what happens next (it listens for this and
      // clears its user state) — no hard redirect here, this stays an SPA.
      window.dispatchEvent(new Event('auth:session-expired'));
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

export default apiClient;
