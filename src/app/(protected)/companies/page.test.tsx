import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import CompaniesPage from './page';
import { companiesApi } from '@/lib/api';

// Mock lucide-react icons
jest.mock('lucide-react', () => new Proxy({}, {
  get: (_target, prop) => {
    if (prop === '__esModule') return true;
    return (props: any) => <span data-testid={`icon-${String(prop)}`} {...props} />;
  },
}));

// Mock AuthContext - SUPER_ADMIN
jest.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', email: 'admin@test.com', role: 'SUPER_ADMIN', tenantId: 't1' },
    isAuthenticated: true,
    isLoading: false,
    isManager: false,
    isAdmin: true,
    isSuperAdmin: true,
    hasRole: jest.fn().mockReturnValue(true),
    hasPermission: jest.fn().mockReturnValue(true),
    login: jest.fn(),
    logout: jest.fn(),
  }),
}));

// Mock API modules
const mockCompanies = [
  {
    id: 'comp-1',
    name: 'Eiger Nature Adventure',
    code: 'EAL',
    legalName: 'PT Eigerindo Multi Produk',
    ssoCompanyId: 'sso-comp-1',
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    employeeCount: 42,
    activeEmployeeCount: 40,
    userCount: 5,
    departmentCount: 3,
    leaveTypeCount: 4,
    otRuleCount: 2,
    city: 'Bandung',
    state: 'Jawa Barat',
    country: 'Indonesia',
    officeLatitude: -6.914744,
    officeLongitude: 107.60981,
    officeRadiusMeters: 150,
    timezone: 'Asia/Jakarta',
    currency: 'IDR',
  },
];

jest.mock('@/lib/api', () => ({
  companiesApi: {
    getAll: jest.fn().mockImplementation(() => Promise.resolve({ data: mockCompanies })),
    getById: jest.fn().mockImplementation((id: string) => Promise.resolve({ data: mockCompanies[0] })),
    getStats: jest.fn().mockImplementation(() => Promise.resolve({
      data: { totalCompanies: 1, activeCompanies: 1, totalEmployees: 42, totalUsers: 5 },
    })),
    update: jest.fn().mockImplementation((id: string, data: any) => Promise.resolve({
      data: { ...mockCompanies[0], ...data },
    })),
    uploadLogo: jest.fn().mockImplementation(() => Promise.resolve({ data: { logoUrl: 'logo.png' } })),
    toggleStatus: jest.fn(),
    delete: jest.fn(),
  },
}));

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

describe('CompaniesPage (Read-Only Identity & Overlay)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders Companies heading and SSO info banner without Add Company button', async () => {
    render(<CompaniesPage />);
    await waitFor(() => {
      expect(screen.getByText('Companies')).toBeInTheDocument();
    });

    // Add Company button should NOT be present
    expect(screen.queryByText('Add Company')).not.toBeInTheDocument();

    // SSO sync info should be rendered
    expect(screen.getByText(/Company identities and lifecycle are managed centrally in SSO/i)).toBeInTheDocument();
  });

  it('renders company list with SSO badge and without Delete or Toggle status buttons', async () => {
    render(<CompaniesPage />);

    await waitFor(() => {
      expect(screen.getByText('Eiger Nature Adventure')).toBeInTheDocument();
    });

    expect(screen.getByText('EAL')).toBeInTheDocument();
    expect(screen.getByText('SSO Linked')).toBeInTheDocument();

    // Check actions: Only View Details exists; Delete & Deactivate should not exist
    expect(screen.getByTitle('View Details')).toBeInTheDocument();
    expect(screen.queryByTitle('Delete')).not.toBeInTheDocument();
    expect(screen.queryByTitle('Deactivate')).not.toBeInTheDocument();
    expect(screen.queryByTitle('Activate')).not.toBeInTheDocument();
  });

  it('opens View Details modal and shows SSO info in Overview tab with editable Geofencing', async () => {
    render(<CompaniesPage />);

    await waitFor(() => {
      expect(screen.getByText('Eiger Nature Adventure')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTitle('View Details'));

    await waitFor(() => {
      expect(screen.getByText('Company Details')).toBeInTheDocument();
    });

    // Overview tab content: Geofencing edit
    expect(screen.getByText('Geofencing Settings')).toBeInTheDocument();
    expect(screen.getByText(/sso-comp-1/i)).toBeInTheDocument();

    // Click edit geofencing
    const editGeoBtn = screen.getByRole('button', { name: /edit/i });
    fireEvent.click(editGeoBtn);

    const radiusInput = screen.getByPlaceholderText('200');
    fireEvent.change(radiusInput, { target: { value: '250' } });

    const saveGeoBtn = screen.getByRole('button', { name: /save/i });
    fireEvent.click(saveGeoBtn);

    await waitFor(() => {
      expect(companiesApi.update).toHaveBeenCalledWith('comp-1', expect.objectContaining({
        officeRadiusMeters: 250,
      }));
    });
  });

  it('shows Profile tab as Read-Only with SSO notice and allows editing HR Settings overlay', async () => {
    render(<CompaniesPage />);

    await waitFor(() => {
      expect(screen.getByText('Eiger Nature Adventure')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTitle('View Details'));

    await waitFor(() => {
      expect(screen.getByText('Company Details')).toBeInTheDocument();
    });

    // Switch to Profile tab
    fireEvent.click(screen.getByRole('button', { name: /profile/i }));

    expect(screen.getByText(/Company master identity is managed in SSO/i)).toBeInTheDocument();
    // Edit button should NOT be in Profile tab (identity is read-only)
    expect(screen.queryByRole('button', { name: /edit profile/i })).not.toBeInTheDocument();

    // Switch to HR Settings tab
    fireEvent.click(screen.getByRole('button', { name: /hr settings/i }));

    expect(screen.getByText('HR & Payroll Configuration')).toBeInTheDocument();
    const editHrBtn = screen.getByRole('button', { name: /edit/i });
    fireEvent.click(editHrBtn);

    const currencyInput = screen.getByPlaceholderText('IDR');
    fireEvent.change(currencyInput, { target: { value: 'USD' } });

    const saveHrBtn = screen.getByRole('button', { name: /save hr settings/i });
    fireEvent.click(saveHrBtn);

    await waitFor(() => {
      expect(companiesApi.update).toHaveBeenCalledWith('comp-1', expect.objectContaining({
        currency: 'USD',
      }));
    });
  });

  it('triggers logo upload on file select in Profile tab', async () => {
    render(<CompaniesPage />);

    await waitFor(() => {
      expect(screen.getByText('Eiger Nature Adventure')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTitle('View Details'));
    await waitFor(() => {
      expect(screen.getByText('Company Details')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /profile/i }));

    const file = new File(['dummy-content'], 'logo.png', { type: 'image/png' });
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).toBeInTheDocument();

    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(companiesApi.uploadLogo).toHaveBeenCalledWith('comp-1', expect.any(FormData));
    });
  });

  it('handles search input and status filter triggers', async () => {
    render(<CompaniesPage />);

    await waitFor(() => {
      expect(companiesApi.getAll).toHaveBeenCalledWith({});
    });

    const searchInput = screen.getByPlaceholderText('Search by company name or code...');
    fireEvent.change(searchInput, { target: { value: 'Eiger' } });

    await waitFor(() => {
      expect(companiesApi.getAll).toHaveBeenCalledWith(expect.objectContaining({ search: 'Eiger' }));
    }, { timeout: 1000 });
  });
});
