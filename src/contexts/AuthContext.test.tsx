import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from './AuthContext';
import { authApi } from '@/lib/api';
import { redirectToUrl } from '@/lib/redirect';

// Mock the API module
jest.mock('@/lib/api', () => ({
  api: {
    defaults: { headers: { common: {} } },
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() },
    },
  },
  authApi: {
    getProfile: jest.fn(),
    login: jest.fn(),
  },
}));

jest.mock('@/lib/redirect', () => ({
  redirectToUrl: jest.fn(),
}));

// Mock localStorage
const mockLocalStorage = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: jest.fn((key: string) => store[key] || null),
    setItem: jest.fn((key: string, value: string) => { store[key] = value; }),
    removeItem: jest.fn((key: string) => { delete store[key]; }),
    clear: jest.fn(() => { store = {}; }),
  };
})();

Object.defineProperty(window, 'localStorage', { value: mockLocalStorage });

function TestComponent() {
  const auth = useAuth();
  return (
    <div>
      <span data-testid="is-authenticated">{String(auth.isAuthenticated)}</span>
      <span data-testid="is-loading">{String(auth.isLoading)}</span>
      <span data-testid="is-manager">{String(auth.isManager)}</span>
      <span data-testid="is-admin">{String(auth.isAdmin)}</span>
      <span data-testid="is-super-admin">{String(auth.isSuperAdmin)}</span>
      <span data-testid="user-email">{auth.user?.email || 'none'}</span>
      <button onClick={() => auth.login('user@test.com', 'password123')}>Login</button>
      <button onClick={() => auth.setSession('token123', 'refresh123')}>Set Session</button>
      <button onClick={auth.logout}>Logout</button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage.clear();
    (authApi.getProfile as jest.Mock).mockRejectedValue(new Error('No token'));
  });

  it('provides initial unauthenticated state', async () => {
    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('is-loading').textContent).toBe('false');
    });

    expect(screen.getByTestId('is-authenticated').textContent).toBe('false');
    expect(screen.getByTestId('user-email').textContent).toBe('none');
  });

  it('login stores the access token and loads the profile', async () => {
    const mockUser = {
      id: '1',
      email: 'user@test.com',
      role: 'HR_ADMIN',
      tenantId: 't1',
      permissions: ['*:*'],
    };
    (authApi.login as jest.Mock).mockResolvedValue({
      data: { accessToken: 'jwt-1', user: mockUser },
    });
    (authApi.getProfile as jest.Mock).mockResolvedValue({ data: mockUser });

    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('is-loading').textContent).toBe('false');
    });

    await act(async () => {
      screen.getByText('Login').click();
    });

    await waitFor(() => {
      expect(screen.getByTestId('is-authenticated').textContent).toBe('true');
    });
    expect(authApi.login).toHaveBeenCalledWith({
      email: 'user@test.com',
      password: 'password123',
    });
    expect(mockLocalStorage.setItem).toHaveBeenCalledWith('hrms_token', 'jwt-1');
  });

  it('setSession stores token, refreshToken, and fetches user profile', async () => {
    const mockUser = {
      id: 'usr_1',
      ssoUserId: 'sso_1',
      email: 'test@example.com',
      role: 'HR_ADMIN',
      tenantId: 't1',
      company: { id: 't1', name: 'Test Corp', code: 'TC' },
    };

    (authApi.getProfile as jest.Mock).mockResolvedValue({
      data: mockUser,
    });

    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('is-loading').textContent).toBe('false');
    });

    await act(async () => {
      screen.getByText('Set Session').click();
    });

    await waitFor(() => {
      expect(screen.getByTestId('is-authenticated').textContent).toBe('true');
      expect(screen.getByTestId('user-email').textContent).toBe('test@example.com');
    });

    expect(mockLocalStorage.setItem).toHaveBeenCalledWith('hrms_token', 'token123');
    expect(mockLocalStorage.setItem).toHaveBeenCalledWith('hrms_refresh_token', 'refresh123');
    expect(mockLocalStorage.setItem).toHaveBeenCalledWith('hrms_user', JSON.stringify(mockUser));
  });

  it('logout clears state, token, user, and refreshToken in localStorage', async () => {
    const mockUser = {
      id: 'usr_1',
      email: 'test@example.com',
      role: 'HR_ADMIN',
      tenantId: 't1',
    };

    (authApi.getProfile as jest.Mock).mockResolvedValue({
      data: mockUser,
    });

    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('is-loading').textContent).toBe('false');
    });

    await act(async () => {
      screen.getByText('Set Session').click();
    });

    await waitFor(() => {
      expect(screen.getByTestId('is-authenticated').textContent).toBe('true');
    });

    act(() => {
      screen.getByText('Logout').click();
    });

    expect(screen.getByTestId('is-authenticated').textContent).toBe('false');
    expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('hrms_token');
    expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('hrms_user');
    expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('hrms_refresh_token');
    expect(redirectToUrl).toHaveBeenCalledWith('/login');
  });

  it('restores auth state from localStorage on initAuth', async () => {
    const mockUser = { id: '1', email: 'stored@test.com', role: 'MANAGER', tenantId: 't1' };
    mockLocalStorage.getItem.mockImplementation((key: string) => {
      if (key === 'hrms_token') return 'stored-token';
      if (key === 'hrms_user') return JSON.stringify(mockUser);
      return null;
    });
    (authApi.getProfile as jest.Mock).mockResolvedValue({ data: mockUser });

    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('is-loading').textContent).toBe('false');
    });

    expect(screen.getByTestId('is-authenticated').textContent).toBe('true');
    expect(screen.getByTestId('user-email').textContent).toBe('stored@test.com');
    expect(authApi.getProfile).toHaveBeenCalled();
  });

  it('clears storage and resets user if getProfile fails during initAuth', async () => {
    mockLocalStorage.getItem.mockImplementation((key: string) => {
      if (key === 'hrms_token') return 'invalid-token';
      if (key === 'hrms_user') return JSON.stringify({ email: 'stale@test.com' });
      return null;
    });
    (authApi.getProfile as jest.Mock).mockRejectedValue(new Error('Unauthorized'));

    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('is-loading').textContent).toBe('false');
    });

    expect(screen.getByTestId('is-authenticated').textContent).toBe('false');
    expect(screen.getByTestId('user-email').textContent).toBe('none');
    expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('hrms_token');
    expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('hrms_user');
    expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('hrms_refresh_token');
  });

  it('correctly calculates isAdmin and isManager from permissions', async () => {
    const adminUser = {
      id: 'usr_admin',
      email: 'admin@test.com',
      role: 'EMPLOYEE',
      permissions: ['admin:read'],
      tenantId: 't1',
    };

    mockLocalStorage.getItem.mockImplementation((key: string) => {
      if (key === 'hrms_token') return 'stored-token';
      if (key === 'hrms_user') return JSON.stringify(adminUser);
      return null;
    });
    (authApi.getProfile as jest.Mock).mockResolvedValue({ data: adminUser });

    const { unmount } = render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('is-loading').textContent).toBe('false');
    });

    expect(screen.getByTestId('is-admin').textContent).toBe('true');
    expect(screen.getByTestId('is-manager').textContent).toBe('true');
    expect(screen.getByTestId('is-super-admin').textContent).toBe('false');

    unmount();

    const managerUser = {
      id: 'usr_mgr',
      email: 'mgr@test.com',
      role: 'EMPLOYEE',
      permissions: ['leave_request:approve'],
      tenantId: 't1',
    };

    (authApi.getProfile as jest.Mock).mockResolvedValue({ data: managerUser });
    mockLocalStorage.getItem.mockImplementation((key: string) => {
      if (key === 'hrms_token') return 'stored-token';
      if (key === 'hrms_user') return JSON.stringify(managerUser);
      return null;
    });

    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('is-loading').textContent).toBe('false');
    });

    expect(screen.getByTestId('is-admin').textContent).toBe('false');
    expect(screen.getByTestId('is-manager').textContent).toBe('true');
    expect(screen.getByTestId('is-super-admin').textContent).toBe('false');
  });

  it('throws error when useAuth is used outside provider', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation();
    expect(() => render(<TestComponent />)).toThrow('useAuth must be used within an AuthProvider');
    spy.mockRestore();
  });
});