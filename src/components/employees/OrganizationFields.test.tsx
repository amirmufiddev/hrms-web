import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { OrganizationFields } from './OrganizationFields';
import type { Department, Designation } from '@/types';

const departments: Department[] = [
  {
    id: 'div-ict',
    tenantId: 't1',
    name: 'ICT Division',
    code: 'ICT',
    classification: 'DIVISION',
    isActive: true,
  },
  {
    id: 'dept-de',
    tenantId: 't1',
    name: 'Digital Ecosystem',
    code: 'ICT01',
    classification: 'DEPARTMENT',
    parentId: 'div-ict',
    isActive: true,
  },
];

const designations: Designation[] = [
  {
    id: 'pos-be',
    tenantId: 't1',
    name: 'Senior Backend Engineer',
    code: 'ICT010102',
    departmentId: 'dept-de',
    department: departments[1],
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
];

describe('OrganizationFields', () => {
  it('menampilkan Company, Division, Department, dan Jabatan seperti SSO', () => {
    render(
      <OrganizationFields
        companyName="PT Nusantara Teknologi (NTK)"
        companyCode="NTK"
        departments={departments}
        designations={designations}
        value={{ divisionId: '', departmentId: '', designationId: '' }}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByText('Organisasi')).toBeInTheDocument();
    expect(screen.getByText(/Perusahaan, division, department, dan jabatan/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Company')).toBeInTheDocument();
    expect(screen.getByLabelText('Division')).toBeInTheDocument();
    expect(screen.getByLabelText('Department')).toBeInTheDocument();
    expect(screen.getByLabelText('Jabatan (Position)')).toBeInTheDocument();
    expect(
      screen.getByDisplayValue('PT Nusantara Teknologi (NTK) (NTK)'),
    ).toBeDisabled();
  });

  it('memilih jabatan mengisi division dan department via onChange', () => {
    const onChange = jest.fn();
    render(
      <OrganizationFields
        companyName="NTK"
        departments={departments}
        designations={designations}
        value={{ divisionId: '', departmentId: '', designationId: '' }}
        onChange={onChange}
      />,
    );

    fireEvent.change(screen.getByLabelText('Jabatan (Position)'), {
      target: { value: 'pos-be' },
    });

    expect(onChange).toHaveBeenCalledWith({
      divisionId: 'div-ict',
      departmentId: 'dept-de',
      designationId: 'pos-be',
    });
  });

  it('ganti division mengosongkan department dan jabatan', () => {
    const onChange = jest.fn();
    render(
      <OrganizationFields
        companyName="EEN"
        departments={departments}
        designations={designations}
        value={{ divisionId: 'div-ict', departmentId: 'dept-de', designationId: 'pos-be' }}
        onChange={onChange}
      />,
    );

    fireEvent.change(screen.getByLabelText('Division'), {
      target: { value: '' },
    });

    expect(onChange).toHaveBeenCalledWith({
      divisionId: '',
      departmentId: '',
      designationId: '',
    });
  });
});
