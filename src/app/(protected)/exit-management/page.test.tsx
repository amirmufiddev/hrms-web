import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import ExitManagementPage from './page';

// Mock lucide-react icons
jest.mock('lucide-react', () => new Proxy({}, {
  get: (_target, prop) => {
    if (prop === '__esModule') return true;
    return (props: any) => <span data-testid={`icon-${String(prop)}`} {...props} />;
  },
}));

// Mock AuthContext
jest.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', email: 'admin@test.com', role: 'HR_ADMIN', tenantId: 't1' },
    isAuthenticated: true,
    isLoading: false,
    isManager: true,
    isAdmin: true,
    isSuperAdmin: false,
    hasRole: jest.fn().mockReturnValue(true),
    hasPermission: jest.fn().mockReturnValue(true),
    login: jest.fn(),
    logout: jest.fn(),
  }),
}));

// Mock API modules
jest.mock('@/lib/api', () => ({
  api: { defaults: { headers: { common: {} } }, interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } } },
  exitApi: {
    getAll: jest.fn().mockResolvedValue({ data: [] }),
    getById: jest.fn(),
    initiate: jest.fn(),
    moveToNoticePeriod: jest.fn(),
    moveToClearance: jest.fn(),
    complete: jest.fn(),
    cancel: jest.fn(),
  },
  employeesApi: {
    getAll: jest.fn().mockResolvedValue({ data: { data: [] } }),
  },
}));

// Mock @/lib/utils
jest.mock('@/lib/utils', () => ({
  cn: (...args: any[]) => args.filter(Boolean).join(' '),
}));

// Mock @/types
jest.mock('@/types', () => ({
  SeparationType: {
    RESIGNATION: 'RESIGNATION',
    TERMINATION: 'TERMINATION',
    RETIREMENT: 'RETIREMENT',
    END_OF_CONTRACT: 'END_OF_CONTRACT',
    MUTUAL_SEPARATION: 'MUTUAL_SEPARATION',
    ABSCONDING: 'ABSCONDING',
  },
  SeparationStatus: {
    INITIATED: 'INITIATED',
    NOTICE_PERIOD: 'NOTICE_PERIOD',
    CLEARANCE_PENDING: 'CLEARANCE_PENDING',
    COMPLETED: 'COMPLETED',
    CANCELLED: 'CANCELLED',
  },
}));

describe('ExitManagementPage', () => {
  it('renders the Exit Management heading and actions', async () => {
    render(<ExitManagementPage />);
    await waitFor(() => {
      expect(screen.getByText('Exit Management')).toBeInTheDocument();
      expect(screen.getByText('Initiate Separation')).toBeInTheDocument();
    });
  });

  it('renders empty state when no separations exist', async () => {
    render(<ExitManagementPage />);
    await waitFor(() => {
      expect(screen.getByText('No Separations Found')).toBeInTheDocument();
    });
  });
});
