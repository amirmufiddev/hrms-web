import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import MyProfilePage from './page';
import { selfServiceApi, documentsApi } from '@/lib/api';

// Mock lucide-react icons
jest.mock('lucide-react', () =>
  new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === '__esModule') return true;
        return (props: any) => <span data-testid={`icon-${String(prop)}`} {...props} />;
      },
    },
  ),
);

// Mock AuthContext
jest.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', email: 'employee@test.com', role: 'EMPLOYEE', tenantId: 't1', employeeId: 'emp1' },
    isAuthenticated: true,
    isLoading: false,
    isManager: false,
    isAdmin: false,
    isSuperAdmin: false,
    hasRole: jest.fn().mockReturnValue(false),
    hasPermission: jest.fn().mockReturnValue(false),
    login: jest.fn(),
    logout: jest.fn(),
  }),
}));

// Mock API modules
jest.mock('@/lib/api', () => ({
  api: {
    defaults: { headers: { common: {} } },
    interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
  },
  selfServiceApi: {
    getProfile: jest.fn().mockResolvedValue({
      data: {
        id: 'emp1',
        employeeCode: 'EMP001',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@test.com',
        phone: '1234567890',
        employmentType: 'PERMANENT',
        payType: 'MONTHLY',
        designation: 'Developer',
        joinDate: '2024-01-01',
        status: 'ACTIVE',
        department: { name: 'Engineering', code: 'ENG' },
        manager: { firstName: 'Jane', lastName: 'Smith', employeeCode: 'EMP000' },
        shiftAssignments: [
          { shift: { name: 'Morning', code: 'MORN', startTime: '09:00', endTime: '18:00' } },
        ],
      },
    }),
    getMyChangeRequests: jest.fn().mockResolvedValue({
      data: [
        {
          id: 'cr1',
          fieldName: 'phone',
          oldValue: '1234567890',
          newValue: '0987654321',
          reason: 'Number changed',
          status: 'PENDING',
          createdAt: '2024-02-01T10:00:00.000Z',
        },
      ],
    }),
    createChangeRequest: jest.fn().mockResolvedValue({ data: { id: 'cr2' } }),
  },
  documentsApi: {
    getByEmployee: jest.fn().mockResolvedValue({
      data: [
        {
          id: 'doc1',
          name: 'Passport',
          category: 'IDENTITY',
          isVerified: true,
          upload: { fileName: 'passport.pdf', mimeType: 'application/pdf', size: 1024 * 1024, key: 'k1' },
          createdAt: '2024-01-15T00:00:00.000Z',
        },
      ],
    }),
    upload: jest.fn().mockResolvedValue({ data: { success: true } }),
    download: jest.fn().mockResolvedValue({ data: new Blob() }),
  },
}));

// Mock @/lib/utils
jest.mock('@/lib/utils', () => ({
  cn: (...args: any[]) => args.filter(Boolean).join(' '),
  formatDesignationLabel: (value: unknown) =>
    typeof value === 'string' ? value : (value as { name?: string })?.name ?? '—',
}));

// Mock @/types
jest.mock('@/types', () => ({
  DocumentCategory: { OTHER: 'OTHER', IDENTITY: 'IDENTITY', EDUCATION: 'EDUCATION' },
  ChangeRequestStatus: { PENDING: 'PENDING', APPROVED: 'APPROVED', REJECTED: 'REJECTED' },
}));

describe('MyProfilePage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the My Profile heading after loading profile data', async () => {
    render(<MyProfilePage />);
    await waitFor(() => {
      expect(screen.getByText('My Profile')).toBeInTheDocument();
      expect(screen.getByText('John Doe')).toBeInTheDocument();
      expect(screen.getByText('EMP001')).toBeInTheDocument();
      expect(screen.getByText('Engineering')).toBeInTheDocument();
    });
  });

  it('navigates to Documents tab and renders document list', async () => {
    render(<MyProfilePage />);
    await waitFor(() => {
      expect(screen.getByText('Documents')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Documents'));

    await waitFor(() => {
      expect(documentsApi.getByEmployee).toHaveBeenCalledWith('emp1');
      expect(screen.getByText('Passport')).toBeInTheDocument();
      expect(screen.getByText('passport.pdf')).toBeInTheDocument();
    });
  });

  it('navigates to Change Requests tab and renders requests history', async () => {
    render(<MyProfilePage />);
    await waitFor(() => {
      expect(screen.getByText('Change Requests')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Change Requests'));

    await waitFor(() => {
      expect(selfServiceApi.getMyChangeRequests).toHaveBeenCalled();
      expect(screen.getByText(/Number changed/i)).toBeInTheDocument();
    });
  });

  it('opens change request modal with only allowed fields (phone, designation) and excludes identity fields (email, firstName, lastName)', async () => {
    render(<MyProfilePage />);
    await waitFor(() => {
      expect(screen.getByText('Request Profile Change')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Request Profile Change'));

    expect(screen.getByRole('heading', { name: 'Request Profile Change' })).toBeInTheDocument();

    // Check options in Field to Change dropdown
    const select = screen.getByRole('combobox');
    fireEvent.click(select);
    const options = screen
      .getAllByRole('option')
      .map((opt) => opt.getAttribute('data-value'))
      .filter(Boolean);

    expect(options).toContain('phone');
    expect(options).toContain('designation');
    expect(options).not.toContain('email');
    expect(options).not.toContain('firstName');
    expect(options).not.toContain('lastName');
  });

  it('submits a valid change request successfully', async () => {
    render(<MyProfilePage />);
    await waitFor(() => {
      expect(screen.getByText('Request Profile Change')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Request Profile Change'));

    const newValueInput = screen.getByPlaceholderText('+62 812-3456-7890');
    const reasonInput = screen.getByPlaceholderText('Why do you need this change?');

    fireEvent.change(newValueInput, { target: { value: '081234567890' } });
    fireEvent.change(reasonInput, { target: { value: 'Ganti nomor WhatsApp' } });

    const submitBtn = screen.getByRole('button', { name: 'Submit Request' });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(selfServiceApi.createChangeRequest).toHaveBeenCalledWith({
        fieldName: 'phone',
        newValue: '+6281234567890',
        reason: 'Ganti nomor WhatsApp',
      });
    });
  });
});
