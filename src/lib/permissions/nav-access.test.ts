import { canSeeNavItem } from './nav-access';

describe('canSeeNavItem', () => {
  it('allows items without permission requirements', () => {
    expect(canSeeNavItem({}, [], false)).toBe(true);
  });

  it('allows super admin for any item', () => {
    expect(
      canSeeNavItem(
        { permissions: ['admin:manage'] },
        [],
        true,
      ),
    ).toBe(true);
  });

  it('allows by permission when required permission is present', () => {
    expect(
      canSeeNavItem(
        { permissions: ['employees:read'] },
        ['employees:read'],
        false,
      ),
    ).toBe(true);
  });

  it('denies when required permission is missing', () => {
    expect(
      canSeeNavItem(
        { permissions: ['employees:read'] },
        ['payroll:read'],
        false,
      ),
    ).toBe(false);
  });

  it('allows when any of the required permissions match', () => {
    expect(
      canSeeNavItem(
        { permissions: ['employees:read', 'positions:read'] },
        ['positions:read'],
        false,
      ),
    ).toBe(true);
  });

  it('allows matching wildcard permissions', () => {
    expect(
      canSeeNavItem(
        { permissions: ['leave:approve'] },
        ['leave:*'],
        false,
      ),
    ).toBe(true);
  });
});
