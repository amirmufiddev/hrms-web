import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AssignPositionModal } from './AssignPositionModal';
import { employeesApi } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  employeesApi: {
    getAll: jest.fn(),
    update: jest.fn(),
  },
}));

jest.mock('lucide-react', () =>
  new Proxy(
    {},
    {
      get: (_t, prop) => (prop === '__esModule' ? true : () => <span />),
    },
  ),
);

jest.mock('@/components/ui', () => ({
  Modal: ({ children, isOpen, title }: any) =>
    isOpen ? (
      <div role="dialog">
        <h2>{title}</h2>
        {children}
      </div>
    ) : null,
  ModalFooter: ({ children }: any) => <div>{children}</div>,
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
  Input: ({ label, ...props }: any) => (
    <label>
      {label}
      <input aria-label={label || 'search'} {...props} />
    </label>
  ),
}));

const assigned = [{ id: 'emp-1', name: 'Alice Smith', employeeCode: 'E001' }];

describe('AssignPositionModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('unassigns an employee with designationId null', async () => {
    (employeesApi.update as jest.Mock).mockResolvedValue({});
    const onAssigned = jest.fn();
    render(
      <AssignPositionModal
        isOpen
        onClose={jest.fn()}
        positionId="desig-ceo"
        positionTitle="Chief Executive Officer"
        positionCode="CEO"
        assigned={assigned}
        onAssigned={onAssigned}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /unassign alice smith/i }));
    await waitFor(() => {
      expect(employeesApi.update).toHaveBeenCalledWith('emp-1', { designationId: null });
      expect(onAssigned).toHaveBeenCalled();
    });
  });

  it('assigns a searched employee', async () => {
    (employeesApi.getAll as jest.Mock).mockResolvedValue({
      data: {
        data: [
          {
            id: 'emp-2',
            firstName: 'Bob',
            lastName: 'Jones',
            employeeCode: 'E002',
            status: 'ACTIVE',
          },
        ],
      },
    });
    (employeesApi.update as jest.Mock).mockResolvedValue({});
    const onAssigned = jest.fn();
    render(
      <AssignPositionModal
        isOpen
        onClose={jest.fn()}
        positionId="desig-ceo"
        positionTitle="Chief Executive Officer"
        assigned={[]}
        onAssigned={onAssigned}
      />,
    );
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Bob' } });
    await waitFor(() => expect(screen.getByText(/Bob Jones/)).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /assign bob jones/i }));
    await waitFor(() => {
      expect(employeesApi.update).toHaveBeenCalledWith('emp-2', { designationId: 'desig-ceo' });
      expect(onAssigned).toHaveBeenCalled();
    });
  });

  it('shows error and does not call onAssigned when update fails', async () => {
    (employeesApi.update as jest.Mock).mockRejectedValue(new Error('Nope'));
    const onAssigned = jest.fn();
    render(
      <AssignPositionModal
        isOpen
        onClose={jest.fn()}
        positionId="desig-ceo"
        positionTitle="CEO"
        assigned={assigned}
        onAssigned={onAssigned}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /unassign alice smith/i }));
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(onAssigned).not.toHaveBeenCalled();
  });
});
