import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import { createApiClient } from './api';

vi.mock('axios', async () => {
  const actual = await vi.importActual('axios');
  const create = vi.fn(() => {
    const instance = (actual as any).default.create();
    instance.interceptors.request.use = vi.fn((fn) => {
      (instance as any).__requestInterceptor = fn;
    });
    instance.interceptors.response.use = vi.fn((successFn, errorFn) => {
      (instance as any).__responseSuccessInterceptor = successFn;
      (instance as any).__responseErrorInterceptor = errorFn;
    });
    instance.post = vi.fn();
    return instance;
  });
  return { default: { ...actual, create } };
});

describe('createApiClient', () => {
  let getToken: ReturnType<typeof vi.fn>;
  let setToken: ReturnType<typeof vi.fn>;
  let onAuthFailure: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    getToken = vi.fn().mockReturnValue('test-access-token');
    setToken = vi.fn();
    onAuthFailure = vi.fn();
    vi.clearAllMocks();
  });

  it('should create an axios instance with base URL', () => {
    const client = createApiClient({
      baseURL: 'http://localhost:3000',
      getToken,
      setToken,
      onAuthFailure,
    });
    expect(client).toBeDefined();
  });

  it('should add Authorization header via request interceptor', () => {
    const client = createApiClient({
      baseURL: 'http://localhost:3000',
      getToken,
      setToken,
      onAuthFailure,
    });

    const interceptor = (client as any).__requestInterceptor;
    const config = { headers: {} as any };
    const result = interceptor(config);

    expect(result.headers.Authorization).toBe('Bearer test-access-token');
  });

  it('should not add Authorization header when no token', () => {
    getToken.mockReturnValue(null);
    const client = createApiClient({
      baseURL: 'http://localhost:3000',
      getToken,
      setToken,
      onAuthFailure,
    });

    const interceptor = (client as any).__requestInterceptor;
    const config = { headers: {} as any };
    const result = interceptor(config);

    expect(result.headers.Authorization).toBeUndefined();
  });
});
