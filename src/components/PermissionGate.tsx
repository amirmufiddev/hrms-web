'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import { getRouteAccessRule } from '@/lib/permissions/route-permissions';

interface PermissionGateProps {
  children: React.ReactNode;
}

export function PermissionGate({ children }: PermissionGateProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, hasPermission, isSuperAdmin } = useAuth();

  useEffect(() => {
    if (!user) return;

    const rule = getRouteAccessRule(pathname);
    if (!rule) return;

    if (isSuperAdmin) return;

    const hasPermReq = Boolean(rule.permissions?.length);
    if (!hasPermReq) return;

    const allowed = hasPermission(rule.permissions!, 'any');

    if (!allowed) {
      toast.error('You do not have permission to access this page.');
      router.replace('/dashboard');
    }
  }, [pathname, user, hasPermission, isSuperAdmin, router]);

  return <>{children}</>;
}
