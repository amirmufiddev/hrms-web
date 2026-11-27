'use client';

import { useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';

export function usePermission(
  required: string | string[],
  mode: 'all' | 'any' = 'any',
): boolean {
  const { user, hasPermission } = useAuth();

  return useMemo(
    () => hasPermission(required, mode),
    [user?.permissions, user?.role, required, mode, hasPermission],
  );
}
