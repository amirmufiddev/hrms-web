import type { Department, Designation } from '@/types';

export interface OrganizationValue {
  divisionId: string;
  departmentId: string;
  designationId: string;
}

export function formatOrgOptionLabel(entity: { name: string; code?: string | null }): string {
  return entity.code ? `${entity.name} (${entity.code})` : entity.name;
}

export function isDivision(dept: Department): boolean {
  return dept.classification === 'DIVISION';
}

export function isDepartmentUnit(dept: Department): boolean {
  return dept.classification === 'DEPARTMENT' || (!dept.classification && Boolean(dept.parentId));
}

export function filterDivisions(departments: Department[]): Department[] {
  return departments.filter(isDivision);
}

export function filterDepartments(departments: Department[], divisionId: string): Department[] {
  const units = departments.filter(isDepartmentUnit);
  if (!divisionId) return units;
  return units.filter((d) => d.parentId === divisionId);
}

export function collectDescendantIds(departments: Department[], rootId: string): Set<string> {
  const ids = new Set<string>([rootId]);
  let added = true;
  while (added) {
    added = false;
    for (const dept of departments) {
      if (dept.parentId && ids.has(dept.parentId) && !ids.has(dept.id)) {
        ids.add(dept.id);
        added = true;
      }
    }
  }
  return ids;
}

export function filterDesignations(
  designations: Designation[],
  divisionId: string,
  departmentId: string,
  departments: Department[],
): Designation[] {
  if (departmentId) {
    return designations.filter((d) => d.departmentId === departmentId);
  }
  if (divisionId) {
    const scope = collectDescendantIds(departments, divisionId);
    return designations.filter((d) => Boolean(d.departmentId) && scope.has(d.departmentId as string));
  }
  return designations;
}

export function orgFromDesignation(
  designation: Designation,
  departments: Department[],
): Pick<OrganizationValue, 'divisionId' | 'departmentId'> {
  const dept =
    designation.department ??
    departments.find((d) => d.id === designation.departmentId) ??
    null;

  if (!dept) {
    return { divisionId: '', departmentId: '' };
  }
  if (isDivision(dept)) {
    return { divisionId: dept.id, departmentId: '' };
  }
  return {
    departmentId: dept.id,
    divisionId: dept.parentId ?? '',
  };
}

export function applyOrgFieldChange(
  current: OrganizationValue,
  field: keyof OrganizationValue,
  nextValue: string,
  departments: Department[],
  designations: Designation[],
): OrganizationValue {
  if (field === 'divisionId') {
    return { divisionId: nextValue, departmentId: '', designationId: '' };
  }
  if (field === 'departmentId') {
    return { ...current, departmentId: nextValue, designationId: '' };
  }

  const designation = designations.find((d) => d.id === nextValue);
  if (!nextValue || !designation) {
    return { ...current, designationId: nextValue };
  }

  return {
    ...orgFromDesignation(designation, departments),
    designationId: nextValue,
  };
}

export function resolveOrgSelection(params: {
  departmentId?: string | null;
  designationId?: string | null;
  department?: Department | null;
  designation?: Designation | null;
  departments: Department[];
}): OrganizationValue {
  const designationId = params.designationId ?? '';
  const dept =
    params.department ??
    params.departments.find((d) => d.id === params.departmentId) ??
    params.designation?.department ??
    params.departments.find((d) => d.id === params.designation?.departmentId) ??
    null;

  if (!dept) {
    return { divisionId: '', departmentId: '', designationId };
  }
  if (isDivision(dept)) {
    return { divisionId: dept.id, departmentId: '', designationId };
  }
  return {
    divisionId: dept.parentId ?? '',
    departmentId: dept.id,
    designationId,
  };
}

export function toPersistedDepartmentId(divisionId: string, departmentId: string): string {
  return departmentId || divisionId || '';
}
