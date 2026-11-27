import React from 'react';
import { render, screen } from '@testing-library/react';
import { PermissionGate } from './PermissionGate';
import toast from 'react-hot-toast';

const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockPathname = '/dashboard';

jest.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
  }),
}));

jest.mock('react-hot-toast', () => ({
  error: jest.fn(),
}));

let mockUser: { email: string; permissions: string[] } | null = {
  email: 'test@example.com',
  permissions: [],
};
let mockIsSuperAdmin = false;

jest.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: mockUser,
    hasPermission: (req: string | string[]) => {
      const perms = mockUser?.permissions ?? [];
      const reqs = Array.isArray(req) ? req : [req];
      return reqs.some(r => perms.includes(r));
    },
    isSuperAdmin: mockIsSuperAdmin,
  }),
}));

describe('PermissionGate', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPathname = '/dashboard';
    mockUser = { email: 'test@example.com', permissions: [] };
    mockIsSuperAdmin = false;
  });

  it('renders children when route has no restriction', () => {
    mockPathname = '/dashboard';
    render(
      <PermissionGate>
        <div>Content</div>
      </PermissionGate>,
    );
    expect(screen.getByText('Content')).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('allows access when user is super admin', () => {
    mockPathname = '/companies';
    mockIsSuperAdmin = true;
    render(
      <PermissionGate>
        <div>Companies Content</div>
      </PermissionGate>,
    );
    expect(screen.getByText('Companies Content')).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('allows access when user has matching permission', () => {
    mockPathname = '/companies';
    mockUser = {
      email: 'admin@example.com',
      permissions: ['companies:read'],
    };
    render(
      <PermissionGate>
        <div>Companies Content</div>
      </PermissionGate>,
    );
    expect(screen.getByText('Companies Content')).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('redirects to dashboard when user lacks permission', () => {
    mockPathname = '/companies';
    mockUser = {
      email: 'user@example.com',
      permissions: ['leave:read'],
    };
    render(
      <PermissionGate>
        <div>Companies Content</div>
      </PermissionGate>,
    );
    expect(toast.error).toHaveBeenCalledWith('You do not have permission to access this page.');
    expect(mockReplace).toHaveBeenCalledWith('/dashboard');
  });

  it('allows access to approvals when user has any approval permission', () => {
    mockPathname = '/approvals/leave';
    mockUser = {
      email: 'manager@example.com',
      permissions: ['leave_request:approve'],
    };
    render(
      <PermissionGate>
        <div>Approvals Content</div>
      </PermissionGate>,
    );
    expect(screen.getByText('Approvals Content')).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
