'use client';

import type { ReactNode } from 'react';
import { usePermission } from '@/hooks/use-permission';

export interface CanProps {
  permission: string | string[];
  mode?: 'all' | 'any';
  children: ReactNode;
  fallback?: ReactNode;
}

export function Can({
  permission,
  mode = 'any',
  children,
  fallback = null,
}: CanProps) {
  const allowed = usePermission(permission, mode);
  return allowed ? <>{children}</> : <>{fallback}</>;
}
