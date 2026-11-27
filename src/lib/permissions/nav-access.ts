import { checkPermission } from './check-permission';

export interface NavAccessItem {
  permissions?: string[];
}

export function canSeeNavItem(
  item: NavAccessItem,
  userPermissions: string[],
  isSuperAdmin: boolean,
): boolean {
  if (isSuperAdmin) return true;

  const hasPermReq = Boolean(item.permissions?.length);
  if (!hasPermReq) return true;

  return checkPermission(userPermissions, item.permissions!, 'any');
}
