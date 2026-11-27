'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Button,
  Card,
  CardContent,
  Input,
  Select,
  TableLoadingState,
} from '@/components/ui';
import { ChevronLeft, ChevronRight, Download, Grid3x3 } from 'lucide-react';
import toast from 'react-hot-toast';
import { attendanceApi, departmentsApi } from '@/lib/api';
import { downloadBlob, filenameFromContentDisposition } from '@/lib/download-blob';
import {
  formatDateForApi,
  getDaysInMonth,
  getEndOfMonth,
  getMonthYear,
  getStartOfMonth,
} from '@/lib/date-utils';
import {
  ATTENDANCE_MATRIX_LEGEND,
  attendanceEmptyLegendClass,
  attendanceStatusLabel,
  attendanceStatusLegendClass,
  attendanceStatusMatrixCellClass,
  attendanceStatusShort,
} from '@/lib/attendance-matrix';
import { EMPLOYEE_TYPE_OPTIONS } from '@/lib/employee-type-options';
import { AttendanceStatus, Department } from '@/types';

interface MatrixEmployee {
  id: string;
  firstName: string;
  lastName: string;
  employeeCode: string;
  department?: { id: string; name: string } | null;
}

interface MatrixRow {
  employee: MatrixEmployee;
  cells: Record<string, AttendanceStatus | null>;
}

interface MatrixResponse {
  period: { from: string; to: string };
  days: string[];
  rows: MatrixRow[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export default function AttendanceMatrixPage() {
  const searchParams = useSearchParams();
  const initialFrom = searchParams.get('from');
  const [currentMonth, setCurrentMonth] = useState(() => {
    if (initialFrom && /^\d{4}-\d{2}-\d{2}$/.test(initialFrom)) {
      const [y, m] = initialFrom.split('-').map(Number);
      return new Date(y, m - 1, 1);
    }
    return new Date();
  });
  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentId, setDepartmentId] = useState('');
  const [employmentType, setEmploymentType] = useState('');
  const [search, setSearch] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [matrix, setMatrix] = useState<MatrixResponse | null>(null);

  const limit = 50;

  const period = useMemo(() => {
    const start = getStartOfMonth(currentMonth);
    const end = getEndOfMonth(currentMonth);
    return {
      from: formatDateForApi(start),
      to: formatDateForApi(end),
    };
  }, [currentMonth]);

  useEffect(() => {
    const t = setTimeout(() => setSearchDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [departmentId, employmentType, searchDebounced, period.from, period.to]);

  useEffect(() => {
    departmentsApi
      .getAll()
      .then((res) => setDepartments(res.data?.data ?? res.data ?? []))
      .catch(() => setDepartments([]));
  }, []);

  const loadMatrix = useCallback(async () => {
    setLoading(true);
    try {
      const res = await attendanceApi.getMatrix({
        from: period.from,
        to: period.to,
        page,
        limit,
        ...(departmentId && { departmentId }),
        ...(employmentType && { employmentType }),
        ...(searchDebounced && { search: searchDebounced }),
      });
      const body = (res.data?.data ?? res.data) as MatrixResponse;
      setMatrix(body);
    } catch {
      setMatrix(null);
    } finally {
      setLoading(false);
    }
  }, [departmentId, employmentType, limit, page, period.from, period.to, searchDebounced]);

  useEffect(() => {
    void loadMatrix();
  }, [loadMatrix]);

  const goToPreviousMonth = () => {
    setCurrentMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
  };

  const goToCurrentMonth = () => setCurrentMonth(new Date());

  const downloadMatrixExcel = async () => {
    try {
      setExporting(true);
      const response = await attendanceApi.exportReport({
        from: period.from,
        to: period.to,
        format: 'xlsx',
        ...(departmentId && { departmentId }),
        ...(employmentType && { employmentType }),
        ...(searchDebounced && { search: searchDebounced }),
      });
      const filename = filenameFromContentDisposition(
        response.headers['content-disposition'],
        `attendance_report_${period.from}_to_${period.to}.xlsx`,
      );
      downloadBlob(response.data, filename);
      toast.success('Excel report downloaded');
    } catch {
      toast.error('Failed to download Excel report');
    } finally {
      setExporting(false);
    }
  };

  const totalPages = matrix?.pagination.totalPages ?? 0;
  const days = matrix?.days ?? [];
  const rows = matrix?.rows ?? [];

  const dayHeaderLabel = (iso: string) => {
    const dayNum = Number(iso.slice(8, 10));
    const date = new Date(`${iso}T12:00:00`);
    const dow = date.toLocaleDateString('en-US', { weekday: 'narrow' });
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    return { dayNum, dow, weekend };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-warm-900 sm:text-2xl">
            <Grid3x3 className="h-6 w-6 text-primary-600" />
            Attendance Matrix
          </h1>
          <p className="text-warm-500">
            Daily attendance status for all employees ({getDaysInMonth(currentMonth)} days)
          </p>
        </div>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-1 flex-wrap items-end gap-3">
            <div className="min-w-[200px] flex-1">
              <label className="mb-1 block text-xs font-medium text-warm-600">Search employee</label>
              <Input
                placeholder="Name or code…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="min-w-[180px]">
              <Select
                label="Department"
                placeholder="All departments"
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                options={departments.map((d) => ({ value: d.id, label: d.name }))}
              />
            </div>
            <div className="min-w-[180px]">
              <Select
                label="Employee type"
                placeholder="All types"
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value)}
                options={EMPLOYEE_TYPE_OPTIONS.map((o) => ({
                  value: o.value,
                  label: o.label,
                }))}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goToPreviousMonth}
              className="rounded-md p-2 hover:bg-warm-100"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="min-w-[160px] text-center text-lg font-semibold text-warm-900">
              {getMonthYear(currentMonth)}
            </div>
            <button
              type="button"
              onClick={goToNextMonth}
              className="rounded-md p-2 hover:bg-warm-100"
              aria-label="Next month"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <Button variant="secondary" size="sm" onClick={goToCurrentMonth}>
              This month
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={exporting}
              onClick={() => void downloadMatrixExcel()}
            >
              <Download className="mr-2 h-4 w-4" />
              Excel
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        {ATTENDANCE_MATRIX_LEGEND.map((status) => (
          <span key={status} className={attendanceStatusLegendClass(status)}>
            <span className="font-mono">{attendanceStatusShort(status)}</span>
            {attendanceStatusLabel(status)}
          </span>
        ))}
        <span className={attendanceEmptyLegendClass()}>
          <span className="font-mono">·</span> No data
        </span>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          {loading ? (
            <table className="min-w-full border-collapse text-xs">
              <tbody>
                <TableLoadingState colSpan={Math.max(days.length + 1, 8)} />
              </tbody>
            </table>
          ) : (
            <table className="min-w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-warm-200 bg-warm-50">
                  <th className="sticky left-0 z-20 min-w-[220px] border-r border-warm-200 bg-warm-50 px-3 py-2 text-left font-semibold text-warm-700">
                    Employee
                  </th>
                  {days.map((day) => {
                    const { dayNum, dow, weekend } = dayHeaderLabel(day);
                    return (
                      <th
                        key={day}
                        className={`min-w-[2rem] px-0.5 py-2 text-center font-medium ${
                          weekend ? 'text-warm-400' : 'text-warm-600'
                        }`}
                        title={day}
                      >
                        <div>{dayNum}</div>
                        <div className="text-[10px] uppercase">{dow}</div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={days.length + 1}
                      className="px-4 py-10 text-center text-sm text-warm-500"
                    >
                      No employees match these filters
                    </td>
                  </tr>
                ) : (
                  rows.map(({ employee, cells }) => (
                    <tr key={employee.id} className="border-b border-warm-100 hover:bg-warm-50/80">
                      <td className="sticky left-0 z-10 border-r border-warm-200 bg-white px-3 py-2">
                        <Link
                          href={`/attendance/employees/${employee.id}?from=${period.from}&to=${period.to}`}
                          className="block font-medium text-warm-900 hover:text-primary-600 hover:underline"
                        >
                          {employee.firstName} {employee.lastName}
                        </Link>
                        <div className="text-[11px] text-warm-500">
                          {employee.employeeCode}
                          {employee.department?.name ? ` · ${employee.department.name}` : ''}
                        </div>
                      </td>
                      {days.map((day) => {
                        const status = cells[day] ?? null;
                        return (
                          <td key={day} className="p-0.5 text-center">
                            <span
                              title={`${day}: ${attendanceStatusLabel(status)}`}
                              className={attendanceStatusMatrixCellClass(status)}
                            >
                              {attendanceStatusShort(status)}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {totalPages > 1 && matrix && (
        <div className="flex items-center justify-between text-sm text-warm-600">
          <span>
            Page {matrix.pagination.page} of {totalPages} · {matrix.pagination.total} employees
          </span>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
