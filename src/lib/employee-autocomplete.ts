import { employeesApi } from '@/lib/api';
import type { AutocompleteSelectAsyncLoadParams, AutocompleteSelectAsyncLoadResult } from '@/components/ui/AutocompleteSelect';
import type { Employee } from '@/types';

const DEFAULT_PAGE_SIZE = 20;

export async function loadEmployeeAutocompleteOptions(
  params: AutocompleteSelectAsyncLoadParams,
  extra?: Record<string, unknown>,
): Promise<AutocompleteSelectAsyncLoadResult> {
  const limit = DEFAULT_PAGE_SIZE;
  const response = await employeesApi.getAll({
    page: params.page,
    limit,
    ...(params.search ? { search: params.search } : {}),
    ...extra,
  });

  const employees: Employee[] = response.data?.data || [];
  const meta = response.data?.meta;
  const totalPages = meta?.totalPages ?? (employees.length < limit ? params.page : params.page + 1);

  return {
    options: employees.map((emp) => ({
      value: emp.id,
      label: `${emp.firstName} ${emp.lastName} (${emp.employeeCode})`,
    })),
    hasMore: params.page < totalPages,
  };
}

export const employeeAutocompleteAsyncLoad = {
  debounceMs: 300,
  load: (params: AutocompleteSelectAsyncLoadParams) => loadEmployeeAutocompleteOptions(params),
};
