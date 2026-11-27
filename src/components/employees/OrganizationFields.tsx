'use client';

import { Select } from '@/components/ui';
import type { Department, Designation } from '@/types';
import {
  applyOrgFieldChange,
  filterDepartments,
  filterDesignations,
  filterDivisions,
  formatOrgOptionLabel,
  type OrganizationValue,
} from './org-fields';

export type { OrganizationValue };

interface OrganizationFieldsProps {
  departments: Department[];
  designations: Designation[];
  value: OrganizationValue;
  onChange: (value: OrganizationValue) => void;
  companyName?: string | null;
  companyCode?: string | null;
  requiredDesignation?: boolean;
  designationError?: string;
}

export function OrganizationFields({
  departments,
  designations,
  value,
  onChange,
  companyName,
  companyCode,
  requiredDesignation = false,
  designationError,
}: OrganizationFieldsProps) {
  const companyLabel = companyName
    ? formatOrgOptionLabel({ name: companyName, code: companyCode })
    : '';

  const divisions = filterDivisions(departments);
  const departmentOptions = filterDepartments(departments, value.divisionId);
  const designationOptions = filterDesignations(
    designations,
    value.divisionId,
    value.departmentId,
    departments,
  );

  const handleChange = (field: keyof OrganizationValue, next: string) => {
    onChange(applyOrgFieldChange(value, field, next, departments, designations));
  };

  return (
    <div>
      <h4 className="text-sm font-medium text-warm-900">Organisasi</h4>
      <p className="text-xs text-warm-500 mt-0.5 mb-3">
        Perusahaan, division, department, dan jabatan (semua opsional).
      </p>
      <div className="flex flex-col gap-3">
        <Select
          label="Company"
          value="current"
          disabled
          options={[{ value: 'current', label: companyLabel || '—' }]}
        />
        <Select
          label="Division"
          value={value.divisionId}
          onChange={(e) => handleChange('divisionId', e.target.value)}
          options={[
            { value: '', label: 'Pilih division (opsional)' },
            ...divisions.map((d) => ({
              value: d.id,
              label: formatOrgOptionLabel(d),
            })),
          ]}
        />
        <Select
          label="Department"
          value={value.departmentId}
          onChange={(e) => handleChange('departmentId', e.target.value)}
          options={[
            { value: '', label: 'Pilih department (opsional)' },
            ...departmentOptions.map((d) => ({
              value: d.id,
              label: formatOrgOptionLabel(d),
            })),
          ]}
        />
        <Select
          label="Jabatan (Position)"
          value={value.designationId}
          onChange={(e) => handleChange('designationId', e.target.value)}
          error={designationError}
          options={[
            {
              value: '',
              label: requiredDesignation ? 'Pilih jabatan' : 'Pilih jabatan (opsional)',
            },
            ...designationOptions.map((d) => ({
              value: d.id,
              label: formatOrgOptionLabel(d),
            })),
          ]}
        />
      </div>
    </div>
  );
}
