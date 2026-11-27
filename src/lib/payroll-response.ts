import { PayrollRun } from '@/types';

/** Nest may return the entity directly or wrapped as { data: entity }. */
export function unwrapPayrollEntity<T>(axiosBody: unknown): T {
  if (!axiosBody || typeof axiosBody !== 'object') {
    return axiosBody as T;
  }
  const outer = axiosBody as Record<string, unknown>;
  if (
    outer.data &&
    typeof outer.data === 'object' &&
    !Array.isArray(outer.data) &&
    ('id' in (outer.data as object) || 'kind' in (outer.data as object))
  ) {
    return outer.data as T;
  }
  return axiosBody as T;
}

export function isDailyPayrollRun(run: PayrollRun): boolean {
  if (run.kind === 'DAILY') return true;
  return Boolean(run.periodStart && run.periodEnd && run.month == null && run.year == null);
}

const ID_DATE: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
};

function parseDateOnly(value: string | Date): Date {
  if (value instanceof Date) {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate(), 12, 0, 0);
  }
  const iso = String(value).slice(0, 10);
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

/** e.g. 1 – 7 Oktober 2026 (same month) */
export function formatDailyPayrollPeriod(
  periodStart: string | Date,
  periodEnd: string | Date,
  locale = 'id-ID',
): string {
  const start = parseDateOnly(periodStart);
  const end = parseDateOnly(periodEnd);

  if (start.getTime() > end.getTime()) {
    return formatDailyPayrollPeriod(periodEnd, periodStart, locale);
  }

  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate();
  if (sameDay) {
    return start.toLocaleDateString(locale, ID_DATE);
  }

  const sameMonth =
    start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth();
  if (sameMonth) {
    const monthYear = end.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    return `${start.getDate()} – ${end.getDate()} ${monthYear}`;
  }

  const sameYear = start.getFullYear() === end.getFullYear();
  if (sameYear) {
    const a = start.toLocaleDateString(locale, { day: 'numeric', month: 'long' });
    const b = end.toLocaleDateString(locale, ID_DATE);
    return `${a} – ${b}`;
  }

  return `${start.toLocaleDateString(locale, ID_DATE)} – ${end.toLocaleDateString(locale, ID_DATE)}`;
}

const MONTH_NAMES_EN = [
  '',
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatPayrollRunPeriodLabel(run: PayrollRun): string {
  if (isDailyPayrollRun(run) && run.periodStart && run.periodEnd) {
    return formatDailyPayrollPeriod(run.periodStart, run.periodEnd);
  }
  if (run.month && run.year) {
    return `${MONTH_NAMES_EN[run.month]} ${run.year}`;
  }
  return '—';
}

/** Daily worker runs only count attendance days (no monthly working-day denominator). */
export function formatPayslipDaysDisplay(
  presentDays: number,
  workingDays: number,
  isDailyRun: boolean,
): string {
  if (isDailyRun || workingDays === 0) {
    return String(presentDays);
  }
  return `${presentDays}/${workingDays}`;
}
