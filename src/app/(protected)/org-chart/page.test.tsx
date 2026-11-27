import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import OrgChartPage from './page';
import { designationsApi } from '@/lib/api';
import toast from 'react-hot-toast';

// Mock lucide-react icons
jest.mock('lucide-react', () => new Proxy({}, {
  get: (_target, prop) => {
    if (prop === '__esModule') return true;
    return (props: any) => <span data-testid={`icon-${String(prop)}`} {...props} />;
  },
}));

// Mock OrgChartFlow component
jest.mock('@/components/org-chart/OrgChartFlow', () => ({
  OrgChartFlow: ({ data, className }: any) => (
    <div data-testid="mock-org-chart-flow" className={className}>
      <span>OrgChartFlow rendered with {data?.length || 0} items</span>
    </div>
  ),
}));

jest.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', email: 'admin@test.com', role: 'HR_ADMIN', tenantId: 't1' },
    isAuthenticated: true,
    isLoading: false,
    isAdmin: true,
    isManager: true,
    isSuperAdmin: false,
    hasRole: jest.fn().mockReturnValue(true),
    hasPermission: jest.fn().mockReturnValue(true),
    logout: jest.fn(),
  }),
}));

const mockDesignationsTree = [
  {
    id: 'pos-1',
    name: 'Chief Executive Officer',
    code: 'CEO',
    level: 'COMPANY',
    parentId: null,
    department: null,
    employees: [
      { id: 'emp-1', firstName: 'Alice', lastName: 'CEO', employeeCode: 'EMP001' },
    ],
    children: [
      {
        id: 'pos-2',
        name: 'Head of Division',
        code: 'HOD',
        level: 'DIVISION',
        parentId: 'pos-1',
        department: { name: 'Technology' },
        employees: [
          { id: 'emp-2', firstName: 'Bob', lastName: 'CTO', employeeCode: 'EMP002' },
        ],
        children: [
          {
            id: 'pos-3',
            name: 'Software Engineer',
            code: 'SWE',
            level: 'DEPARTMENT',
            parentId: 'pos-2',
            department: { name: 'Software Engineering' },
            employees: [
              { id: 'emp-3', firstName: 'Charlie', lastName: 'Dev', employeeCode: 'EMP003' },
            ],
            children: [],
          },
        ],
      },
    ],
  },
];

jest.mock('@/lib/api', () => ({
  designationsApi: {
    getTree: jest.fn().mockImplementation(() => Promise.resolve({ data: mockDesignationsTree })),
    syncFromSso: jest.fn().mockResolvedValue({
      data: { departments: 1, positions: 3 },
    }),
  },
}));

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: {
    error: jest.fn(),
    success: jest.fn(),
  },
}));

describe('Org Chart Page', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders page header and default Interactive Tree from SSO position tree', async () => {
    render(<OrgChartPage />);

    await waitFor(() => {
      expect(screen.getByTestId('org-chart-flow-wrapper')).toBeInTheDocument();
    });

    expect(screen.getByText('Organization Chart')).toBeInTheDocument();
    expect(screen.getByText(/3 positions · 3 employees · 1 top-level/i)).toBeInTheDocument();
    expect(screen.getByTestId('mock-org-chart-flow')).toBeInTheDocument();
    expect(screen.getByText(/OrgChartFlow rendered with 1 items/i)).toBeInTheDocument();
  });

  it('toggles between Interactive Tree and List Hierarchy view', async () => {
    render(<OrgChartPage />);

    await waitFor(() => {
      expect(screen.getByTestId('org-chart-flow-wrapper')).toBeInTheDocument();
    });

    const listBtn = screen.getByTestId('view-mode-list-btn');
    fireEvent.click(listBtn);

    expect(screen.queryByTestId('org-chart-flow-wrapper')).not.toBeInTheDocument();
    expect(screen.getByTestId('org-chart-list-wrapper')).toBeInTheDocument();

    expect(screen.getByText('Alice CEO')).toBeInTheDocument();
    expect(screen.getByText('Bob CTO')).toBeInTheDocument();
    expect(screen.getByText('Charlie Dev')).toBeInTheDocument();

    const flowBtn = screen.getByTestId('view-mode-flow-btn');
    fireEvent.click(flowBtn);

    expect(screen.getByTestId('org-chart-flow-wrapper')).toBeInTheDocument();
    expect(screen.queryByTestId('org-chart-list-wrapper')).not.toBeInTheDocument();
  });

  it('supports search and expand/collapse in List Hierarchy view', async () => {
    render(<OrgChartPage />);

    await waitFor(() => {
      expect(screen.getByTestId('org-chart-flow-wrapper')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('view-mode-list-btn'));

    const searchInput = screen.getByPlaceholderText('Search by name, code, designation, or department...');
    fireEvent.change(searchInput, { target: { value: 'Charlie' } });

    expect(screen.getByText('Charlie Dev')).toBeInTheDocument();

    const collapseBtn = screen.getByRole('button', { name: /^collapse$/i });
    fireEvent.click(collapseBtn);

    const expandBtn = screen.getByRole('button', { name: /^expand all$/i });
    fireEvent.click(expandBtn);
  });

  it('refreshes data when Refresh button is clicked', async () => {
    render(<OrgChartPage />);

    await waitFor(() => {
      expect(screen.getByTestId('org-chart-flow-wrapper')).toBeInTheDocument();
    });

    const refreshBtn = screen.getByRole('button', { name: /refresh/i });
    expect(refreshBtn).not.toBeDisabled();
    fireEvent.click(refreshBtn);

    await waitFor(() => {
      expect(designationsApi.getTree).toHaveBeenCalledTimes(2);
    });
  });

  it('syncs departments and positions from SSO', async () => {
    render(<OrgChartPage />);

    await waitFor(() => {
      expect(screen.getByTestId('sync-from-sso-btn')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('sync-from-sso-btn'));

    await waitFor(() => {
      expect(designationsApi.syncFromSso).toHaveBeenCalled();
      expect(toast.success).toHaveBeenCalledWith(
        'Synced from SSO: 3 positions, 1 departments',
      );
    });
  });

  it('handles empty state properly', async () => {
    (designationsApi.getTree as jest.Mock).mockResolvedValueOnce({ data: [] });

    render(<OrgChartPage />);

    await waitFor(() => {
      expect(screen.getByTestId('org-chart-empty')).toBeInTheDocument();
    });

    expect(screen.getByText('No Organization Structure Found')).toBeInTheDocument();
  });
});
