import { describe, it, expect, beforeEach } from 'vitest';
import { useAuthStore } from './auth';

describe('useAuthStore', () => {
  beforeEach(() => {
    useAuthStore.getState().logout();
  });

  it('should start with unauthenticated state', () => {
    const state = useAuthStore.getState();
    expect(state.accessToken).toBeNull();
    expect(state.user).toBeNull();
    expect(state.isAuthenticated).toBe(false);
  });

  it('should set token and user on login', () => {
    useAuthStore.getState().setAuth('access-token', {
      userId: 'u1',
      email: 'test@test.com',
      role: 'CUSTOMER',
    });

    const state = useAuthStore.getState();
    expect(state.accessToken).toBe('access-token');
    expect(state.isAuthenticated).toBe(true);
    expect(state.user?.email).toBe('test@test.com');
  });

  it('should clear state on logout', () => {
    useAuthStore.getState().setAuth('token', { userId: 'u1' });
    useAuthStore.getState().logout();

    const state = useAuthStore.getState();
    expect(state.accessToken).toBeNull();
    expect(state.user).toBeNull();
    expect(state.isAuthenticated).toBe(false);
  });

  it('should update token only', () => {
    useAuthStore.getState().setAuth('old-token', { userId: 'u1' });
    useAuthStore.getState().setToken('new-token');

    const state = useAuthStore.getState();
    expect(state.accessToken).toBe('new-token');
    expect(state.user?.userId).toBe('u1');
  });
});
