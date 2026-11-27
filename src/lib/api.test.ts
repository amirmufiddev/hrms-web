import axios from 'axios';
import { api } from './api';
import * as redirectModule from './redirect';

jest.mock('./redirect', () => ({
  redirectToUrl: jest.fn(),
}));

describe('API interceptors', () => {
  const mockLocalStorage = (() => {
    let store: Record<string, string> = {};
    return {
      getItem: jest.fn((key: string) => store[key] || null),
      setItem: jest.fn((key: string, value: string) => {
        store[key] = value;
      }),
      removeItem: jest.fn((key: string) => {
        delete store[key];
      }),
      clear: jest.fn(() => {
        store = {};
      }),
    };
  })();

  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage.clear();
    Object.defineProperty(window, 'localStorage', {
      value: mockLocalStorage,
      writable: true,
    });
  });

  it('adds Authorization header when token exists in localStorage', async () => {
    mockLocalStorage.setItem('hrms_token', 'test-access-token');

    // Find the request interceptor handler
    const requestInterceptor = (api.interceptors.request as any).handlers[0];
    const config = await requestInterceptor.fulfilled({
      headers: {},
    });

    expect(config.headers.Authorization).toBe('Bearer test-access-token');
  });

  it('does not send an SSO company header', async () => {
    mockLocalStorage.setItem('hrms_token', 'test-access-token');
    mockLocalStorage.setItem('hrms_company_id', 'een-id');

    const requestInterceptor = (api.interceptors.request as any).handlers[0];
    const config = await requestInterceptor.fulfilled({ headers: {} });

    expect(config.headers.Authorization).toBe('Bearer test-access-token');
    expect(Object.keys(config.headers)).toEqual(['Authorization']);
  });

  it('handles 401 by clearing localStorage and redirecting to /login', async () => {
    mockLocalStorage.setItem('hrms_token', 'test-access-token');
    mockLocalStorage.setItem('hrms_user', '{"id":"1"}');
    mockLocalStorage.setItem('hrms_refresh_token', 'test-refresh-token');

    const responseInterceptor = (api.interceptors.response as any).handlers[0];
    const error401 = {
      response: {
        status: 401,
        data: { message: 'Unauthorized' },
      },
    };

    await expect(responseInterceptor.rejected(error401)).rejects.toEqual(error401);
    expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('hrms_token');
    expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('hrms_user');
    expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('hrms_refresh_token');
    expect(redirectModule.redirectToUrl).toHaveBeenCalledWith('/login');
  });

  it('leaves a failed login 401 for the caller', async () => {
    mockLocalStorage.setItem('hrms_token', 'stale-token');

    const responseInterceptor = (api.interceptors.response as any).handlers[0];
    const error401 = {
      config: { url: '/auth/login' },
      response: {
        status: 401,
        data: { message: 'Invalid credentials' },
      },
    };

    await expect(responseInterceptor.rejected(error401)).rejects.toEqual(error401);
    expect(mockLocalStorage.removeItem).not.toHaveBeenCalled();
    expect(redirectModule.redirectToUrl).not.toHaveBeenCalled();
  });
});