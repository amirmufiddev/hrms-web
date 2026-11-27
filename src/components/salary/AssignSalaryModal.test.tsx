import React from 'react';
import { render, screen } from '@testing-library/react';
import { AssignSalaryModal } from './AssignSalaryModal';
import { EmploymentType } from '@/types';

jest.mock('@/lib/api', () => ({
  payrollApi: {
    getStructures: jest.fn().mockResolvedValue({ data: [] }),
    assignSalary: jest.fn(),
  },
}));

jest.mock('react-hot-toast', () => ({ success: jest.fn(), error: jest.fn() }));

describe('AssignSalaryModal', () => {
  it('hides structure and dates for a daily worker', () => {
    render(
      <AssignSalaryModal
        isOpen
        onClose={() => undefined}
        employeeId="emp-1"
        employeeName="Novita Sari"
        employmentType={EmploymentType.DAILY_WORKER}
        onSuccess={() => undefined}
      />,
    );

    expect(screen.getByText('Gaji pokok harian')).toBeInTheDocument();
    expect(screen.queryByText('Struktur gaji')).not.toBeInTheDocument();
    expect(screen.queryByText('Berlaku dari')).not.toBeInTheDocument();
  });

  it('keeps the monthly assignment form for a permanent employee', () => {
    render(
      <AssignSalaryModal
        isOpen
        onClose={() => undefined}
        employeeId="emp-1"
        employeeName="Novita Sari"
        employmentType={EmploymentType.PERMANENT}
        onSuccess={() => undefined}
      />,
    );

    expect(screen.getByText('Gaji pokok bulanan')).toBeInTheDocument();
    expect(screen.getByText('Struktur gaji')).toBeInTheDocument();
  });
});
