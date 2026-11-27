export interface RouteAccessRule {
  pattern: RegExp;
  permissions?: string[];
}

/**
 * First matching rule wins. Routes not listed are auth-only (no permission gate).
 */
export const ROUTE_ACCESS_RULES: RouteAccessRule[] = [
  { pattern: /^\/employees\/new$/, permissions: ['employees:create'] },
  { pattern: /^\/employees\/[^/]+\/edit$/, permissions: ['employees:update'] },
  { pattern: /^\/employees(\/|$)/, permissions: ['employees:read'] },
  { pattern: /^\/org-chart(\/|$)/, permissions: ['employees:read', 'positions:read'] },
  { pattern: /^\/onboarding\/my-tasks(\/|$)/ },
  { pattern: /^\/onboarding(\/|$)/, permissions: ['onboarding:read'] },
  { pattern: /^\/exit-management(\/|$)/, permissions: ['exit:read'] },
  { pattern: /^\/attendance\/matrix(\/|$)/, permissions: ['attendance:read'] },
  { pattern: /^\/attendance\/employees(\/|$)/, permissions: ['attendance:read'] },
  { pattern: /^\/payroll\/structures(\/|$)/, permissions: ['payroll:manage'] },
  { pattern: /^\/payroll(\/|$)/, permissions: ['payroll:read'] },
  { pattern: /^\/performance\/cycles(\/|$)/, permissions: ['performance:manage'] },
  { pattern: /^\/performance\/team(\/|$)/, permissions: ['performance:read'] },
  {
    pattern: /^\/approvals(\/|$)/,
    permissions: [
      'leave_request:approve',
      'expense_claim:approve',
      'comp_off_request:approve',
      'attendance_regularization:approve',
      'overtime_request:approve',
      'attendance:approve',
      'leave:approve',
      'expenses:approve',
    ],
  },
  { pattern: /^\/reports(\/|$)/, permissions: ['reports:read'] },
  {
    pattern: /^\/companies(\/|$)/,
    permissions: ['companies:read', 'companies:update', 'admin:read', 'admin:manage'],
  },
  { pattern: /^\/admin(\/|$)/, permissions: ['admin:read'] },
];

export function getRouteAccessRule(pathname: string): RouteAccessRule | undefined {
  return ROUTE_ACCESS_RULES.find((rule) => rule.pattern.test(pathname));
}
