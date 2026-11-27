'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  getStatusBadgeVariant,
  Table,
  TableBody,
  TableCell,
  TableEmptyState,
  TableHead,
  TableHeader,
  TableLoadingState,
  TableRow,
} from '@/components/ui';
import { ArrowLeft, ChevronLeft, ChevronRight, MapPin, User } from 'lucide-react';
import { attendanceApi, employeesApi } from '@/lib/api';
import {
  formatDateForApi,
  formatMinutesToHoursMinutes,
  formatTime,
  getDaysInMonth,
  getEndOfMonth,
  getMonthYear,
  getStartOfMonth,
} from '@/lib/date-utils';
import { EMPLOYEE_TYPE_OPTIONS } from '@/lib/employee-type-options';
import { AttendanceRecord, Employee } from '@/types';

function parseMonthFromSearch(fromParam: string | null): Date {
  if (fromParam && /^\d{4}-\d{2}-\d{2}$/.test(fromParam)) {
    const [y, m] = fromParam.split('-').map(Number);
    return new Date(y, m - 1, 1);
  }
  return new Date(new Date().getFullYear(), new Date().getMonth(), 1);
}

export default function EmployeeAttendanceDetailPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const employeeId = params.employeeId as string;

  const [currentMonth, setCurrentMonth] = useState(() =>
    parseMonthFromSearch(searchParams.get('from')),
  );
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const period = useMemo(() => {
    const start = getStartOfMonth(currentMonth);
    const end = getEndOfMonth(currentMonth);
    return {
      from: formatDateForApi(start),
      to: formatDateForApi(end),
    };
  }, [currentMonth]);

  const matrixBackHref = `/attendance/matrix?from=${period.from}&to=${period.to}`;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [empRes, attRes] = await Promise.all([
        employeesApi.getById(employeeId),
        attendanceApi.getEmployeeAttendance(employeeId, period.from, period.to),
      ]);
      const empBody = empRes.data?.data ?? empRes.data;
      const attBody = attRes.data?.data ?? attRes.data;
      setEmployee(empBody as Employee);
      setRecords(Array.isArray(attBody) ? attBody : []);
    } catch {
      setEmployee(null);
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [employeeId, period.from, period.to]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const calendarData = useMemo(() => {
    const daysInMonth = getDaysInMonth(currentMonth);
    const rows: Array<{
      date: Date;
      dateStr: string;
      record?: AttendanceRecord;
      isWeekend: boolean;
      isToday: boolean;
    }> = [];

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
      const dateStr = formatDateForApi(date);
      const record = records.find((r) => r.date.split('T')[0] === dateStr);
      rows.push({
        date,
        dateStr,
        record,
        isWeekend: date.getDay() === 0 || date.getDay() === 6,
        isToday: date.toDateString() === new Date().toDateString(),
      });
    }
    return rows;
  }, [currentMonth, records]);

  const employmentLabel =
    EMPLOYEE_TYPE_OPTIONS.find((o) => o.value === employee?.employmentType)?.label ??
    employee?.employmentType;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Link
            href={matrixBackHref}
            className="inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to matrix
          </Link>
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-warm-900 sm:text-2xl">
                {employee
                  ? `${employee.firstName} ${employee.lastName}`
                  : 'Attendance detail'}
              </h1>
              <p className="text-sm text-warm-500">
                {employee?.employeeCode ?? '—'}
                {employee?.department?.name ? ` · ${employee.department.name}` : ''}
                {employmentLabel ? ` · ${employmentLabel}` : ''}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))
            }
            className="rounded-md p-2 hover:bg-warm-100"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="min-w-[160px] text-center font-semibold text-warm-900">
            {getMonthYear(currentMonth)}
          </div>
          <button
            type="button"
            onClick={() =>
              setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))
            }
            className="rounded-md p-2 hover:bg-warm-100"
            aria-label="Next month"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setCurrentMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}
          >
            This month
          </Button>
        </div>
      </div>

      <Card padding="none">
        <CardHeader className="border-b p-4">
          <CardTitle>Attendance Records</CardTitle>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden sm:table-cell">Clock In</TableHead>
              <TableHead className="hidden sm:table-cell">Clock Out</TableHead>
              <TableHead>Worked</TableHead>
              <TableHead className="hidden lg:table-cell">OT (Calc)</TableHead>
              <TableHead className="hidden lg:table-cell">OT (Approved)</TableHead>
              <TableHead className="hidden lg:table-cell">Location</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableLoadingState colSpan={8} />
            ) : calendarData.length === 0 ? (
              <TableEmptyState message="No attendance records found" colSpan={8} />
            ) : (
              calendarData.map(({ date, dateStr, record, isWeekend, isToday }) => (
                <TableRow
                  key={dateStr}
                  className={isToday ? 'bg-primary-50' : isWeekend ? 'bg-warm-50' : ''}
                >
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className={isToday ? 'font-bold text-primary-600' : ''}>
                        {date.toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                      {isToday && <Badge variant="info">Today</Badge>}
                    </div>
                  </TableCell>
                  <TableCell>
                    {record ? (
                      <Badge variant={getStatusBadgeVariant(record.status)}>{record.status}</Badge>
                    ) : (
                      <span className="text-warm-400">-</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap sm:table-cell">
                    {record?.clockInTime ? formatTime(record.clockInTime) : '-'}
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap sm:table-cell">
                    {record?.clockOutTime ? formatTime(record.clockOutTime) : '-'}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {record?.workedMinutes
                      ? formatMinutesToHoursMinutes(record.workedMinutes)
                      : '-'}
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap lg:table-cell">
                    {record?.otMinutesCalculated ? (
                      <span className="text-orange-600">
                        {formatMinutesToHoursMinutes(record.otMinutesCalculated)}
                      </span>
                    ) : (
                      '-'
                    )}
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap lg:table-cell">
                    {record?.otMinutesApproved != null ? (
                      <span className="text-emerald-600">
                        {formatMinutesToHoursMinutes(record.otMinutesApproved)}
                      </span>
                    ) : (
                      '-'
                    )}
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap lg:table-cell">
                    {(record?.clockInLatitude != null && record?.clockInLongitude != null) ||
                    (record?.clockOutLatitude != null && record?.clockOutLongitude != null) ? (
                      <div className="flex flex-col gap-0.5">
                        {record?.clockInLatitude != null && record?.clockInLongitude != null && (
                          <a
                            href={`https://www.google.com/maps?q=${record.clockInLatitude},${record.clockInLongitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-0.5 text-xs text-primary-600 hover:underline"
                          >
                            <MapPin className="h-3 w-3" />
                            In
                          </a>
                        )}
                        {record?.clockOutLatitude != null && record?.clockOutLongitude != null && (
                          <a
                            href={`https://www.google.com/maps?q=${record.clockOutLatitude},${record.clockOutLongitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-0.5 text-xs text-primary-600 hover:underline"
                          >
                            <MapPin className="h-3 w-3" />
                            Out
                          </a>
                        )}
                      </div>
                    ) : (
                      '-'
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {employee && (
        <Card>
          <CardContent className="p-4 text-sm text-warm-600">
            <Link href={`/employees/${employee.id}/edit`} className="text-primary-600 hover:underline">
              Open employee profile
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
