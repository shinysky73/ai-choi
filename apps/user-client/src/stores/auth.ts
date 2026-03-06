import { create } from 'zustand';

interface User {
  userId?: string;
  adminId?: string;
  email?: string;
  customerName?: string;
  adminName?: string;
  role?: string;
  [key: string]: unknown;
}

interface AuthState {
  accessToken: string | null;
  user: User | null;
  isAuthenticated: boolean;
  setAuth: (token: string, user: User) => void;
  setToken: (token: string | null) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  isAuthenticated: false,

  setAuth: (token, user) =>
    set({ accessToken: token, user, isAuthenticated: true }),

  setToken: (token) => set({ accessToken: token }),

  logout: () =>
    set({ accessToken: null, user: null, isAuthenticated: false }),
}));
