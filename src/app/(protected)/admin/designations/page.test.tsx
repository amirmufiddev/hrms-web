import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import DesignationsPage from './page';
import { designationsApi, departmentsApi } from '@/lib/api';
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
  OrgChartFlow: ({ designations, onEdit, onAddChild, className }: any) => (
    <div data-testid="mock-org-chart-flow" className={className}>
      <span>OrgChartFlow designations count: {designations?.length || 0}</span>
      <button
        onClick={() => onEdit?.('desig-2')}
        data-testid="mock-flow-edit-btn"
      >
        Flow Edit
      </button>
      <button
        onClick={() => onAddChild?.('desig-1')}
        data-testid="mock-flow-add-child-btn"
      >
        Flow Add Child
      </button>
    </div>
  ),
}));

const mockDepartments = [
  {
    id: 'dept-div-1',
    tenantId: 'tenant-1',
    name: 'Technology Division',
    code: 'TECH-DIV',
    classification: 'DIVISION',
    isActive: true,
  },
  {
    id: 'dept-dept-1',
    tenantId: 'tenant-1',
    name: 'Software Engineering Dept',
    code: 'SWE-DEPT',
    classification: 'DEPARTMENT',
    isActive: true,
  },
];

const mockDesignations = [
  {
    id: 'desig-1',
    tenantId: 'tenant-1',
    name: 'Chief Executive Officer',
    code: 'CEO',
    level: 'COMPANY',
    ssoPositionId: 'sso-pos-1',
    parentId: null,
    departmentId: null,
    isActive: true,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    _count: { employees: 1 },
  },
  {
    id: 'desig-2',
    tenantId: 'tenant-1',
    name: 'Software Engineer',
    code: 'SWE',
    level: 'DEPARTMENT',
    ssoPositionId: 'sso-pos-2',
    parentId: 'desig-1',
    departmentId: 'dept-dept-1',
    department: { id: 'dept-dept-1', name: 'Software Engineering Dept', code: 'SWE-DEPT', classification: 'DEPARTMENT' },
    parent: { id: 'desig-1', name: 'Chief Executive Officer' },
    isActive: true,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    _count: { employees: 5 },
  },
  {
    id: 'desig-3',
    tenantId: 'tenant-1',
    name: 'Legacy Role',
    code: 'LEG',
    level: 'COMPANY',
    ssoPositionId: null,
    isActive: false,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    _count: { employees: 0 },
  },
];

// Mock API modules
jest.mock('@/lib/api', () => ({
  designationsApi: {
    getAll: jest.fn().mockImplementation(() => Promise.resolve({ data: mockDesignations })),
    getTree: jest.fn().mockImplementation(() => Promise.resolve({ data: mockDesignations })),
    create: jest.fn().mockImplementation(() => Promise.resolve({ data: { id: 'desig-new' } })),
    update: jest.fn().mockImplementation(() => Promise.resolve({ data: { id: 'desig-1' } })),
    delete: jest.fn().mockImplementation(() => Promise.resolve({ data: { success: true } })),
  },
  departmentsApi: {
    getAll: jest.fn().mockImplementation(() => Promise.resolve({ data: mockDepartments })),
  },
}));

// Mock react-hot-toast
jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: {
    error: jest.fn(),
    success: jest.fn(),
  },
}));

describe('Designations Admin Page', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders designations list with level badges, SSO badges, code, department, and action buttons', async () => {
    render(<DesignationsPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Chief Executive Officer').length).toBeGreaterThan(0);
      expect(screen.getByText('Software Engineer')).toBeInTheDocument();
      expect(screen.getByText('Legacy Role')).toBeInTheDocument();
    });

    // Check banner & indicators
    expect(screen.getByText('Master Managed in SSO')).toBeInTheDocument();
    expect(
      screen.getByText(/Master Jabatan & Posisi dikelola dan disinkronkan dari SSO/i),
    ).toBeInTheDocument();

    // Check SSO Linked badges
    expect(screen.getAllByText('SSO Linked').length).toBe(2);
    expect(screen.getByText('Local Only')).toBeInTheDocument();

    // Check code & department display
    expect(screen.getByText('SWE')).toBeInTheDocument();
    expect(screen.getByText('Software Engineering Dept')).toBeInTheDocument();

    // Check Level badges in table
    expect(screen.getAllByText('COMPANY').length).toBeGreaterThan(0);
    expect(screen.getAllByText('DEPARTMENT').length).toBeGreaterThan(0);

    // Verify Add Designation button is present
    expect(screen.getByRole('button', { name: /add designation/i })).toBeInTheDocument();

    // Verify Edit and Delete action buttons are present
    const editButtons = screen.getAllByRole('button', { name: /edit designation/i });
    expect(editButtons.length).toBe(3);

    const deleteButtons = screen.getAllByRole('button', { name: /delete designation/i });
    expect(deleteButtons.length).toBe(3);
  });

  it('toggles between Table View and Org Tree View (React Flow)', async () => {
    render(<DesignationsPage />);

    await waitFor(() => {
      expect(screen.getByTestId('designations-table-view')).toBeInTheDocument();
    });

    // Toggle to Org Tree View
    const treeBtn = screen.getByTestId('view-mode-tree-btn');
    fireEvent.click(treeBtn);

    expect(screen.queryByTestId('designations-table-view')).not.toBeInTheDocument();
    expect(screen.getByTestId('designations-tree-view')).toBeInTheDocument();
    expect(screen.getByTestId('mock-org-chart-flow')).toBeInTheDocument();
    expect(screen.getByText(/OrgChartFlow designations count: 3/i)).toBeInTheDocument();

    // Test onEdit callback from tree view node
    fireEvent.click(screen.getByTestId('mock-flow-edit-btn'));
    expect(screen.getByRole('heading', { name: /edit designation/i })).toBeInTheDocument();
    const nameInput = screen.getByPlaceholderText(/e\.g\., Software Engineer/i) as HTMLInputElement;
    expect(nameInput.value).toBe('Software Engineer');

    // Close modal
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));

    // Test onAddChild callback from tree view node
    fireEvent.click(screen.getByTestId('mock-flow-add-child-btn'));
    expect(screen.getByRole('heading', { name: /add designation/i })).toBeInTheDocument();
    const parentSelect = screen.getByLabelText(/reports to/i);
    expect(parentSelect).toHaveAttribute('data-value', 'desig-1');

    // Close modal
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));

    // Toggle back to Table View
    const tableBtn = screen.getByTestId('view-mode-table-btn');
    fireEvent.click(tableBtn);

    expect(screen.getByTestId('designations-table-view')).toBeInTheDocument();
    expect(screen.queryByTestId('designations-tree-view')).not.toBeInTheDocument();
  });

  it('filters designations by search input', async () => {
    render(<DesignationsPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Chief Executive Officer').length).toBeGreaterThan(0);
    });

    const searchInput = screen.getByPlaceholderText(
      'Search designations by name, code, or department...',
    );
    fireEvent.change(searchInput, { target: { value: 'Software' } });

    expect(screen.getByText('Software Engineer')).toBeInTheDocument();
    expect(screen.queryByText('Legacy Role')).not.toBeInTheDocument();
  });

  it('refreshes data when Sync / Refresh button is clicked', async () => {
    render(<DesignationsPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Chief Executive Officer').length).toBeGreaterThan(0);
    });

    const refreshBtn = screen.getByRole('button', { name: /sync \/ refresh/i });
    fireEvent.click(refreshBtn);

    await waitFor(() => {
      expect(designationsApi.getAll).toHaveBeenCalledTimes(2);
      expect(departmentsApi.getAll).toHaveBeenCalledTimes(2);
    });
  });

  it('opens Add modal, performs auto-deduction of level when selecting department, and creates designation', async () => {
    render(<DesignationsPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Chief Executive Officer').length).toBeGreaterThan(0);
    });

    // Click Add Designation button
    const addBtn = screen.getByRole('button', { name: /add designation/i });
    fireEvent.click(addBtn);

    // Modal title
    expect(screen.getByRole('heading', { name: /add designation/i })).toBeInTheDocument();

    const nameInput = screen.getByPlaceholderText(/e\.g\., Software Engineer/i);
    const codeInput = screen.getByPlaceholderText(/e\.g\., SWE/i);
    const descInput = screen.getByPlaceholderText(/optional description/i);
    const departmentSelect = screen.getByLabelText(/department/i);
    const levelSelect = screen.getByLabelText(/level/i);

    // Initial level when no department is selected should be COMPANY
    expect(levelSelect).toHaveAttribute('data-value', 'COMPANY');

    // Fill form
    fireEvent.change(nameInput, { target: { value: 'Engineering VP' } });
    fireEvent.change(codeInput, { target: { value: 'VP-ENG' } });
    fireEvent.change(descInput, { target: { value: 'Head of Engineering' } });

    // Select DIVISION department -> Level should auto-deduce to DIVISION
    fireEvent.change(departmentSelect, { target: { value: 'dept-div-1' } });
    expect(levelSelect).toHaveAttribute('data-value', 'DIVISION');

    // Select DEPARTMENT department -> Level should auto-deduce to DEPARTMENT
    fireEvent.change(departmentSelect, { target: { value: 'dept-dept-1' } });
    expect(levelSelect).toHaveAttribute('data-value', 'DEPARTMENT');

    // Deselect department -> Level should auto-deduce back to COMPANY
    fireEvent.change(departmentSelect, { target: { value: '' } });
    expect(levelSelect).toHaveAttribute('data-value', 'COMPANY');

    // Select division department again and submit
    fireEvent.change(departmentSelect, { target: { value: 'dept-div-1' } });
    expect(levelSelect).toHaveAttribute('data-value', 'DIVISION');

    const createBtn = screen.getByRole('button', { name: /^create$/i });
    fireEvent.click(createBtn);

    await waitFor(() => {
      expect(designationsApi.create).toHaveBeenCalledWith({
        name: 'Engineering VP',
        code: 'VP-ENG',
        departmentId: 'dept-div-1',
        parentId: undefined,
        level: 'DIVISION',
        description: 'Head of Engineering',
      });
      expect(toast.success).toHaveBeenCalledWith('Designation created successfully');
    });
  });

  it('opens Edit modal with pre-filled data and updates designation', async () => {
    render(<DesignationsPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Chief Executive Officer').length).toBeGreaterThan(0);
    });

    const editButtons = screen.getAllByRole('button', { name: /edit designation/i });
    fireEvent.click(editButtons[1]); // Click Edit on Software Engineer

    expect(screen.getByRole('heading', { name: /edit designation/i })).toBeInTheDocument();

    const nameInput = screen.getByPlaceholderText(/e\.g\., Software Engineer/i) as HTMLInputElement;
    const codeInput = screen.getByPlaceholderText(/e\.g\., SWE/i) as HTMLInputElement;
    const levelSelect = screen.getByLabelText(/level/i);

    expect(nameInput.value).toBe('Software Engineer');
    expect(codeInput.value).toBe('SWE');
    expect(levelSelect).toHaveAttribute('data-value', 'DEPARTMENT');

    // Modify fields
    fireEvent.change(nameInput, { target: { value: 'Senior Software Engineer' } });
    fireEvent.change(codeInput, { target: { value: 'SR-SWE' } });

    const updateBtn = screen.getByRole('button', { name: /^update$/i });
    fireEvent.click(updateBtn);

    await waitFor(() => {
      expect(designationsApi.update).toHaveBeenCalledWith('desig-2', {
        name: 'Senior Software Engineer',
        code: 'SR-SWE',
        departmentId: 'dept-dept-1',
        parentId: 'desig-1',
        level: 'DEPARTMENT',
        description: undefined,
      });
      expect(toast.success).toHaveBeenCalledWith('Designation updated successfully');
    });
  });

  it('opens Delete confirmation modal and deletes designation', async () => {
    render(<DesignationsPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Chief Executive Officer').length).toBeGreaterThan(0);
    });

    const deleteButtons = screen.getAllByRole('button', { name: /delete designation/i });
    fireEvent.click(deleteButtons[0]); // Chief Executive Officer

    expect(screen.getByRole('heading', { name: /delete designation/i })).toBeInTheDocument();
    expect(screen.getByText(/Are you sure you want to delete/i)).toBeInTheDocument();

    const confirmDeleteBtn = screen.getByRole('button', { name: /^delete$/i });
    fireEvent.click(confirmDeleteBtn);

    await waitFor(() => {
      expect(designationsApi.delete).toHaveBeenCalledWith('desig-1');
      expect(toast.success).toHaveBeenCalledWith('Designation deleted successfully');
    });
  });
});
