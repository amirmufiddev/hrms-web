import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import DepartmentsAdminPage from './page';
import { departmentsApi } from '@/lib/api';
import toast from 'react-hot-toast';

// Mock lucide-react icons
jest.mock('lucide-react', () => new Proxy({}, {
  get: (_target, prop) => {
    if (prop === '__esModule') return true;
    return (props: any) => <span data-testid={`icon-${String(prop)}`} {...props} />;
  },
}));

// Mock departments API
const mockDepartments = [
  {
    id: 'dept-1',
    tenantId: 'tenant-1',
    name: 'Engineering',
    code: 'ENG',
    classification: 'DIVISION',
    ssoDepartmentId: 'sso-dept-1',
    description: 'Engineering and Tech team',
    isActive: true,
    _count: { employees: 12 },
  },
  {
    id: 'dept-2',
    tenantId: 'tenant-1',
    name: 'Human Resources',
    code: 'HR',
    classification: 'DEPARTMENT',
    ssoDepartmentId: null,
    parentId: 'dept-1',
    parent: { id: 'dept-1', name: 'Engineering', code: 'ENG' },
    description: 'People Operations',
    isActive: true,
    _count: { employees: 4 },
  },
];

jest.mock('@/lib/api', () => ({
  departmentsApi: {
    getAll: jest.fn().mockImplementation(() => Promise.resolve({ data: mockDepartments })),
    create: jest.fn().mockImplementation(() => Promise.resolve({ data: { id: 'dept-3' } })),
    update: jest.fn().mockImplementation(() => Promise.resolve({ data: { id: 'dept-1' } })),
    delete: jest.fn().mockImplementation(() => Promise.resolve({ data: { success: true } })),
  },
}));

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

describe('DepartmentsAdminPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders department list with SSO sync badges, info banner, and action buttons', async () => {
    render(<DepartmentsAdminPage />);

    // Check heading and SSO info banner
    expect(screen.getByText('Departments')).toBeInTheDocument();
    expect(screen.getByText(/Department structure is managed and synchronized from SSO/i)).toBeInTheDocument();

    // Wait for department items in table to load
    await waitFor(() => {
      expect(screen.getAllByText('Engineering').length).toBeGreaterThan(0);
    });

    expect(screen.getByText('ENG')).toBeInTheDocument();
    expect(screen.getByText('Human Resources')).toBeInTheDocument();
    expect(screen.getByText('HR')).toBeInTheDocument();

    // Check SSO Sync badges/status
    expect(screen.getByText('SSO Linked')).toBeInTheDocument();
    expect(screen.getByText('Local Only')).toBeInTheDocument();

    // Check Add Department button
    expect(screen.getByRole('button', { name: /add department/i })).toBeInTheDocument();

    // Check Edit and Delete action buttons
    const editButtons = screen.getAllByRole('button', { name: /edit department/i });
    expect(editButtons.length).toBe(2);

    const deleteButtons = screen.getAllByRole('button', { name: /delete department/i });
    expect(deleteButtons.length).toBe(2);
  });

  it('refreshes department data when Sync / Refresh button is clicked', async () => {
    render(<DepartmentsAdminPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Engineering').length).toBeGreaterThan(0);
      expect(departmentsApi.getAll).toHaveBeenCalledTimes(1);
    });

    const refreshButton = screen.getByRole('button', { name: /sync \/ refresh/i });
    expect(refreshButton).toBeInTheDocument();
    expect(refreshButton).not.toBeDisabled();

    fireEvent.click(refreshButton);

    await waitFor(() => {
      expect(departmentsApi.getAll).toHaveBeenCalledTimes(2);
    });
  });

  it('filters departments when searching', async () => {
    render(<DepartmentsAdminPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Engineering').length).toBeGreaterThan(0);
    });

    const searchInput = screen.getByPlaceholderText(/search departments/i);
    fireEvent.change(searchInput, { target: { value: 'human' } });

    expect(screen.queryByText('ENG')).not.toBeInTheDocument();
    expect(screen.getByText('Human Resources')).toBeInTheDocument();
  });

  it('opens Add Department modal and creates department successfully', async () => {
    render(<DepartmentsAdminPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Engineering').length).toBeGreaterThan(0);
    });

    // Click Add Department
    const addButton = screen.getByRole('button', { name: /add department/i });
    fireEvent.click(addButton);

    // Modal should be visible
    expect(screen.getByRole('heading', { name: /add department/i })).toBeInTheDocument();

    // Fill inputs
    const nameInput = screen.getByPlaceholderText(/e\.g\., Human Resources/i);
    const codeInput = screen.getByPlaceholderText(/e\.g\., HR/i);
    const descInput = screen.getByPlaceholderText(/optional description/i);

    fireEvent.change(nameInput, { target: { value: 'Finance' } });
    fireEvent.change(codeInput, { target: { value: 'FIN' } });
    fireEvent.change(descInput, { target: { value: 'Finance & Accounting' } });

    // Submit Create
    const createButton = screen.getByRole('button', { name: /^create$/i });
    fireEvent.click(createButton);

    await waitFor(() => {
      expect(departmentsApi.create).toHaveBeenCalledWith({
        name: 'Finance',
        code: 'FIN',
        classification: 'DEPARTMENT',
        parentId: undefined,
        description: 'Finance & Accounting',
      });
      expect(toast.success).toHaveBeenCalledWith('Department created successfully');
    });
  });

  it('opens Edit Department modal with pre-filled data and updates successfully', async () => {
    render(<DepartmentsAdminPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Engineering').length).toBeGreaterThan(0);
    });

    // Click Edit on the second department (Human Resources)
    const editButtons = screen.getAllByRole('button', { name: /edit department/i });
    fireEvent.click(editButtons[1]);

    // Modal should be visible with title Edit Department
    expect(screen.getByRole('heading', { name: /edit department/i })).toBeInTheDocument();

    const nameInput = screen.getByPlaceholderText(/e\.g\., Human Resources/i) as HTMLInputElement;
    const codeInput = screen.getByPlaceholderText(/e\.g\., HR/i) as HTMLInputElement;
    const descInput = screen.getByPlaceholderText(/optional description/i) as HTMLInputElement;

    expect(nameInput.value).toBe('Human Resources');
    expect(codeInput.value).toBe('HR');
    expect(descInput.value).toBe('People Operations');

    // Change name
    fireEvent.change(nameInput, { target: { value: 'People Operations' } });

    // Submit Update
    const updateButton = screen.getByRole('button', { name: /^update$/i });
    fireEvent.click(updateButton);

    await waitFor(() => {
      expect(departmentsApi.update).toHaveBeenCalledWith('dept-2', {
        name: 'People Operations',
        code: 'HR',
        classification: 'DEPARTMENT',
        parentId: 'dept-1',
        description: 'People Operations',
      });
      expect(toast.success).toHaveBeenCalledWith('Department updated successfully');
    });
  });

  it('opens Delete confirmation modal and deletes department successfully', async () => {
    render(<DepartmentsAdminPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Engineering').length).toBeGreaterThan(0);
    });

    // Click Delete on the first department
    const deleteButtons = screen.getAllByRole('button', { name: /delete department/i });
    fireEvent.click(deleteButtons[0]);

    // Modal should be visible with heading Delete Department and prompt
    expect(screen.getByRole('heading', { name: /delete department/i })).toBeInTheDocument();
    expect(screen.getByText(/Are you sure you want to delete/i)).toBeInTheDocument();

    // Confirm Delete
    const confirmDeleteBtn = screen.getByRole('button', { name: /^delete$/i });
    fireEvent.click(confirmDeleteBtn);

    await waitFor(() => {
      expect(departmentsApi.delete).toHaveBeenCalledWith('dept-1');
      expect(toast.success).toHaveBeenCalledWith('Department deleted successfully');
    });
  });
});
