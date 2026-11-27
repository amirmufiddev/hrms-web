import { AttendanceStatus } from '@/types';
import { cn } from '@/lib/utils';

const STATUS_LABEL: Record<AttendanceStatus, string> = {
  [AttendanceStatus.PRESENT]: 'Present',
  [AttendanceStatus.ABSENT]: 'Absent',
  [AttendanceStatus.HALF_DAY]: 'Half day',
  [AttendanceStatus.LEAVE]: 'Leave',
  [AttendanceStatus.WFH]: 'WFH',
  [AttendanceStatus.HOLIDAY]: 'Holiday',
};

const STATUS_SHORT: Record<AttendanceStatus, string> = {
  [AttendanceStatus.PRESENT]: 'H',
  [AttendanceStatus.ABSENT]: 'A',
  [AttendanceStatus.HALF_DAY]: '½',
  [AttendanceStatus.LEAVE]: 'C',
  [AttendanceStatus.WFH]: 'W',
  [AttendanceStatus.HOLIDAY]: 'L',
};

/** Token `attendance.*` in tailwind.config.ts */
const STATUS_COLOR_CLASS: Record<AttendanceStatus, string> = {
  [AttendanceStatus.PRESENT]: 'bg-attendance-present text-white',
  [AttendanceStatus.ABSENT]: 'bg-attendance-absent text-white',
  [AttendanceStatus.HALF_DAY]: 'bg-attendance-half text-white',
  [AttendanceStatus.LEAVE]: 'bg-attendance-leave text-white',
  [AttendanceStatus.WFH]: 'bg-attendance-wfh text-white',
  [AttendanceStatus.HOLIDAY]: 'bg-attendance-holiday text-white',
};

export const ATTENDANCE_EMPTY_COLOR_CLASS = 'bg-attendance-empty text-attendance-empty-text';

const LEGEND_CHIP =
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ring-black/10';

const MATRIX_CELL_BASE =
  'inline-flex h-7 w-7 items-center justify-center rounded font-mono text-[11px] font-semibold ring-1 ring-inset';

export function attendanceStatusLabel(status: AttendanceStatus | null | undefined): string {
  if (!status) return '—';
  return STATUS_LABEL[status] ?? status;
}

export function attendanceStatusShort(status: AttendanceStatus | null | undefined): string {
  if (!status) return '·';
  return STATUS_SHORT[status] ?? status.slice(0, 1);
}

export function attendanceStatusColorClass(status: AttendanceStatus | null | undefined): string {
  if (!status) return ATTENDANCE_EMPTY_COLOR_CLASS;
  return STATUS_COLOR_CLASS[status] ?? 'bg-warm-300 text-warm-900';
}

export function attendanceStatusLegendClass(status: AttendanceStatus): string {
  return cn(LEGEND_CHIP, STATUS_COLOR_CLASS[status]);
}

export function attendanceEmptyLegendClass(): string {
  return cn(LEGEND_CHIP, ATTENDANCE_EMPTY_COLOR_CLASS, 'ring-warm-200');
}

export function attendanceStatusMatrixCellClass(status: AttendanceStatus | null | undefined): string {
  return cn(
    MATRIX_CELL_BASE,
    status ? 'ring-black/5' : 'ring-warm-200',
    attendanceStatusColorClass(status),
  );
}

export const ATTENDANCE_MATRIX_LEGEND: AttendanceStatus[] = [
  AttendanceStatus.PRESENT,
  AttendanceStatus.ABSENT,
  AttendanceStatus.HALF_DAY,
  AttendanceStatus.LEAVE,
  AttendanceStatus.WFH,
  AttendanceStatus.HOLIDAY,
];
