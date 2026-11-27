import {
  applyOrgFieldChange,
  filterDepartments,
  filterDesignations,
  filterDivisions,
  formatOrgOptionLabel,
  resolveOrgSelection,
  toPersistedDepartmentId,
} from './org-fields';
import type { Department, Designation } from '@/types';

const division: Department = {
  id: 'div-ict',
  tenantId: 't1',
  name: 'Information & Communication of Technology Division',
  code: 'ICT',
  classification: 'DIVISION',
  isActive: true,
};

const department: Department = {
  id: 'dept-de',
  tenantId: 't1',
  name: 'Digital Ecosystem',
  code: 'ICT01',
  classification: 'DEPARTMENT',
  parentId: 'div-ict',
  isActive: true,
};

const otherDept: Department = {
  id: 'dept-other',
  tenantId: 't1',
  name: 'Finance Ops',
  code: 'FIN01',
  classification: 'DEPARTMENT',
  parentId: 'div-fin',
  isActive: true,
};

const departments = [division, department, otherDept];

const companyPosition: Designation = {
  id: 'pos-ceo',
  tenantId: 't1',
  name: 'CEO',
  code: 'CEO',
  isActive: true,
  createdAt: '',
  updatedAt: '',
};

const divisionPosition: Designation = {
  id: 'pos-gm',
  tenantId: 't1',
  name: 'Head of ICT',
  code: 'ICT00',
  departmentId: 'div-ict',
  department: division,
  isActive: true,
  createdAt: '',
  updatedAt: '',
};

const deptPosition: Designation = {
  id: 'pos-be',
  tenantId: 't1',
  name: 'Senior Backend Engineer',
  code: 'ICT010102',
  departmentId: 'dept-de',
  department: department,
  isActive: true,
  createdAt: '',
  updatedAt: '',
};

const designations = [companyPosition, divisionPosition, deptPosition];

describe('formatOrgOptionLabel', () => {
  it('menyertakan kode di dalam kurung', () => {
    expect(formatOrgOptionLabel(department)).toBe('Digital Ecosystem (ICT01)');
  });

  it('mengembalikan nama saja jika tidak ada kode', () => {
    expect(formatOrgOptionLabel({ name: 'CEO', code: null })).toBe('CEO');
  });
});

describe('filterDivisions / filterDepartments / filterDesignations', () => {
  it('hanya mengembalikan classification DIVISION', () => {
    expect(filterDivisions(departments).map((d) => d.id)).toEqual(['div-ict']);
  });

  it('filter department anak dari division terpilih', () => {
    expect(filterDepartments(departments, 'div-ict').map((d) => d.id)).toEqual(['dept-de']);
  });

  it('tanpa division menampilkan semua DEPARTMENT', () => {
    expect(filterDepartments(departments, '').map((d) => d.id)).toEqual([
      'dept-de',
      'dept-other',
    ]);
  });

  it('filter jabatan ketat ke department jika department terpilih', () => {
    expect(
      filterDesignations(designations, 'div-ict', 'dept-de', departments).map((d) => d.id),
    ).toEqual(['pos-be']);
  });

  it('jika hanya division, tampilkan jabatan di division dan turunannya', () => {
    expect(
      filterDesignations(designations, 'div-ict', '', departments).map((d) => d.id),
    ).toEqual(['pos-gm', 'pos-be']);
  });

  it('tanpa filter org, tampilkan semua jabatan', () => {
    expect(filterDesignations(designations, '', '', departments).map((d) => d.id)).toEqual([
      'pos-ceo',
      'pos-gm',
      'pos-be',
    ]);
  });
});

describe('applyOrgFieldChange', () => {
  const current = {
    divisionId: 'div-ict',
    departmentId: 'dept-de',
    designationId: 'pos-be',
  };

  it('ganti division mengosongkan department dan jabatan', () => {
    expect(applyOrgFieldChange(current, 'divisionId', 'div-fin', departments, designations)).toEqual({
      divisionId: 'div-fin',
      departmentId: '',
      designationId: '',
    });
  });

  it('ganti department mengosongkan jabatan', () => {
    expect(applyOrgFieldChange(current, 'departmentId', 'dept-other', departments, designations)).toEqual({
      divisionId: 'div-ict',
      departmentId: 'dept-other',
      designationId: '',
    });
  });

  it('pilih jabatan department mengisi division + department dari posisi', () => {
    expect(
      applyOrgFieldChange(
        { divisionId: '', departmentId: '', designationId: '' },
        'designationId',
        'pos-be',
        departments,
        designations,
      ),
    ).toEqual({
      divisionId: 'div-ict',
      departmentId: 'dept-de',
      designationId: 'pos-be',
    });
  });

  it('pilih jabatan division mengisi division dan mengosongkan department', () => {
    expect(
      applyOrgFieldChange(
        { divisionId: '', departmentId: 'dept-de', designationId: '' },
        'designationId',
        'pos-gm',
        departments,
        designations,
      ),
    ).toEqual({
      divisionId: 'div-ict',
      departmentId: '',
      designationId: 'pos-gm',
    });
  });

  it('pilih jabatan company-level mengosongkan division dan department', () => {
    expect(
      applyOrgFieldChange(current, 'designationId', 'pos-ceo', departments, designations),
    ).toEqual({
      divisionId: '',
      departmentId: '',
      designationId: 'pos-ceo',
    });
  });
});

describe('resolveOrgSelection / toPersistedDepartmentId', () => {
  it('department persisted dengan classification DEPARTMENT di-resolve ke parent division', () => {
    expect(
      resolveOrgSelection({
        departmentId: 'dept-de',
        designationId: 'pos-be',
        department,
        departments,
      }),
    ).toEqual({
      divisionId: 'div-ict',
      departmentId: 'dept-de',
      designationId: 'pos-be',
    });
  });

  it('department persisted yang DIVISION tampil sebagai division saja', () => {
    expect(
      resolveOrgSelection({
        departmentId: 'div-ict',
        designationId: 'pos-gm',
        department: division,
        departments,
      }),
    ).toEqual({
      divisionId: 'div-ict',
      departmentId: '',
      designationId: 'pos-gm',
    });
  });

  it('persist departmentId DEPARTMENT jika terpilih, selain itu division', () => {
    expect(toPersistedDepartmentId('div-ict', 'dept-de')).toBe('dept-de');
    expect(toPersistedDepartmentId('div-ict', '')).toBe('div-ict');
    expect(toPersistedDepartmentId('', '')).toBe('');
  });
});
