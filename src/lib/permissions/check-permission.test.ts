import { checkPermission } from './check-permission';

describe('checkPermission', () => {
  it('matches exact permission', () => {
    expect(checkPermission(['leave:read', 'leave:approve'], 'leave:read')).toBe(true);
    expect(checkPermission(['leave:read'], 'leave:approve')).toBe(false);
  });

  it('supports any mode (default)', () => {
    expect(
      checkPermission(['leave:read'], ['leave:read', 'leave:approve'], 'any'),
    ).toBe(true);
  });

  it('supports all mode', () => {
    expect(
      checkPermission(['leave:read', 'leave:approve'], ['leave:read', 'leave:approve'], 'all'),
    ).toBe(true);
    expect(
      checkPermission(['leave:read'], ['leave:read', 'leave:approve'], 'all'),
    ).toBe(false);
  });

  it('matches module wildcard', () => {
    expect(checkPermission(['leave:*'], 'leave:approve')).toBe(true);
    expect(checkPermission(['leave:*'], 'expenses:approve')).toBe(false);
  });

  it('matches global wildcard', () => {
    expect(checkPermission(['*:*'], 'admin:manage')).toBe(true);
    expect(checkPermission(['*'], 'admin:manage')).toBe(true);
  });
});
