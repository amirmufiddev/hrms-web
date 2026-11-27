'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, UserRole } from '@/types';
import { authApi } from '@/lib/api';
import { redirectToUrl } from '@/lib/redirect';
import { checkPermission } from '@/lib/permissions/check-permission';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<User>;
  setSession: (token: string, refreshToken?: string) => Promise<User>;
  refreshProfile: () => Promise<User>;
  logout: () => void;
  hasRole: (...roles: UserRole[]) => boolean;
  hasPermission: (required: string | string[], mode?: 'all' | 'any') => boolean;
  isManager: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize auth state from localStorage
  useEffect(() => {
    const initAuth = async () => {
      try {
        const storedToken = localStorage.getItem('hrms_token');
        const storedUser = localStorage.getItem('hrms_user');

        if (storedToken) {
          setToken(storedToken);
          if (storedUser) {
            try {
              setUser(JSON.parse(storedUser));
            } catch {
              // Ignore JSON parse error and let getProfile handle it
            }
          }

          // Verify token with backend & get fresh profile
          try {
            const response = await authApi.getProfile();
            setUser(response.data);
            localStorage.setItem('hrms_user', JSON.stringify(response.data));
          } catch {
            // Token invalid or profile fetch failed, clear auth state
            localStorage.removeItem('hrms_token');
            localStorage.removeItem('hrms_user');
            localStorage.removeItem('hrms_refresh_token');
            setToken(null);
            setUser(null);
          }
        }
      } catch (error) {
        console.error('Auth initialization error:', error);
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, []);

  const setSession = useCallback(async (accessToken: string, refreshToken?: string): Promise<User> => {
    // Save token immediately so axios request interceptor can use it
    localStorage.setItem('hrms_token', accessToken);
    if (refreshToken) {
      localStorage.setItem('hrms_refresh_token', refreshToken);
    }

    try {
      const response = await authApi.getProfile();
      const userData = response.data;

      setToken(accessToken);
      setUser(userData);
      localStorage.setItem('hrms_user', JSON.stringify(userData));

      return userData;
    } catch (error) {
      localStorage.removeItem('hrms_token');
      localStorage.removeItem('hrms_user');
      localStorage.removeItem('hrms_refresh_token');
      setToken(null);
      setUser(null);
      throw error;
    }
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const response = await authApi.login({ email, password });
    return setSession(response.data.accessToken);
  }, [setSession]);

  const refreshProfile = useCallback(async (): Promise<User> => {
    const response = await authApi.getProfile();
    const userData = response.data;
    setUser(userData);
    localStorage.setItem('hrms_user', JSON.stringify(userData));
    return userData;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('hrms_token');
    localStorage.removeItem('hrms_user');
    localStorage.removeItem('hrms_refresh_token');
    redirectToUrl('/login');
  }, []);

  const hasRole = useCallback((...roles: UserRole[]) => {
    if (!user) return false;
    return roles.includes(user.role);
  }, [user]);

  const hasPermission = useCallback(
    (required: string | string[], mode: 'all' | 'any' = 'any') => {
      if (!user) return false;
      if (user.role === UserRole.SUPER_ADMIN) return true;
      return checkPermission(user.permissions ?? [], required, mode);
    },
    [user],
  );

  const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;

  const isAdmin = isSuperAdmin || hasPermission('admin:read');

  const isManager = isSuperAdmin || isAdmin || hasPermission([
    'leave_request:approve',
    'expense_claim:approve',
    'comp_off_request:approve',
    'attendance_regularization:approve',
    'overtime_request:approve',
    'attendance:approve',
    'leave:approve',
    'expenses:approve',
  ], 'any');

  const value: AuthContextType = {
    user,
    token,
    isAuthenticated: !!token && !!user,
    isLoading,
    login,
    setSession,
    refreshProfile,
    logout,
    hasRole,
    hasPermission,
    isManager,
    isAdmin,
    isSuperAdmin,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
