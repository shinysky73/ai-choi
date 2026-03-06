import { createApiClient } from './api';
import { useAuthStore } from '../stores/auth';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

export const api = createApiClient({
  baseURL: API_BASE_URL,
  getToken: () => useAuthStore.getState().accessToken,
  setToken: (token) => useAuthStore.getState().setToken(token),
  onAuthFailure: () => {
    useAuthStore.getState().logout();
    window.location.href = '/login';
  },
});
