/**
 * Client-side permission check aligned with backend PermissionsGuard wildcard rules.
 * UI gating only — authorization is enforced server-side.
 */
export function checkPermission(
  userPermissions: string[],
  required: string | string[],
  mode: 'all' | 'any' = 'any',
): boolean {
  if (userPermissions.includes('*') || userPermissions.includes('*:*')) {
    return true;
  }

  const reqs = Array.isArray(required) ? required : [required];

  const matchOne = (requiredPerm: string) =>
    userPermissions.some((userPerm) => {
      if (userPerm === requiredPerm) return true;

      const [reqModule, reqAction] = requiredPerm.split(':');
      const [userModule, userAction] = userPerm.split(':');

      if (userModule === reqModule && userAction === '*') return true;
      if (userModule === '*' && userAction === '*') return true;

      return false;
    });

  return mode === 'all' ? reqs.every(matchOne) : reqs.some(matchOne);
}
