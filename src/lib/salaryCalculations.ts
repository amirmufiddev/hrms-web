import { SalaryComponent, SalaryBreakdown } from '@/types';

/**
 * Calculates salary breakdown from base pay and components
 * @param basePay - Monthly base pay amount
 * @param components - Array of salary components from structure
 * @returns Breakdown with earnings, deductions, gross, net
 */
export function calculateSalaryBreakdown(
  basePay: number,
  components: SalaryComponent[]
): SalaryBreakdown {
  const earnings: Array<{ name: string; amount: number }> = [
    { name: 'Base Pay', amount: basePay },
  ];

  const deductions: Array<{ name: string; amount: number }> = [];

  components.forEach((comp) => {
    const amount =
      comp.calcType === 'fixed'
        ? comp.value
        : Math.round((basePay * comp.value) / 100);

    if (comp.type === 'earning') {
      earnings.push({ name: comp.name, amount });
    } else {
      deductions.push({ name: comp.name, amount });
    }
  });

  const grossPay = earnings.reduce((sum, e) => sum + e.amount, 0);
  const totalDeductions = deductions.reduce((sum, d) => sum + d.amount, 0);
  const netPay = grossPay - totalDeductions;

  return { basePay, earnings, deductions, grossPay, totalDeductions, netPay };
}

/**
 * Formats a number as dynamic currency string (Defaults to IDR - Indonesian Rupiah)
 * @param amount - Amount to format
 * @param currency - ISO 4217 Currency Code (e.g., 'IDR', 'USD', 'INR')
 * @returns Formatted currency string (e.g., "Rp 10.000.000", "$ 5,000", "₹ 10,000")
 */
export function formatCurrency(amount: number | string, currency: string = 'IDR'): string {
  const num = typeof amount === 'string' ? parseFloat(amount) || 0 : Number(amount) || 0;
  const curr = (currency || 'IDR').toUpperCase();

  if (curr === 'IDR') {
    return `Rp ${Math.round(num).toLocaleString('id-ID')}`;
  }
  if (curr === 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2,
    }).format(num);
  }
  if (curr === 'INR') {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(num);
  }

  return `${curr} ${num.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

/**
 * Formats a date string in locale format
 * @param dateStr - ISO date string
 * @returns Formatted date (e.g., "15 Jan 2026")
 */
export function formatSalaryDate(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) {
    return '-';
  }
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** Salary row label: structure name or daily rate label */
export function salaryStructureLabel(record: {
  payBasis?: string | null;
  salaryStructure?: { name?: string } | null;
}): string {
  if (record.payBasis === 'DAILY') {
    return 'Tarif harian';
  }
  return record.salaryStructure?.name || '-';
}

/** Effective start: explicit date, else assignment date for daily rows */
export function formatSalaryEffectiveFrom(record: {
  payBasis?: string | null;
  effectiveFrom?: string | null;
  createdAt?: string;
}): string {
  if (record.effectiveFrom) {
    return formatSalaryDate(record.effectiveFrom);
  }
  if (record.payBasis === 'DAILY' && record.createdAt) {
    return formatSalaryDate(record.createdAt);
  }
  return '-';
}

/** Effective end: only active open-ended rows show Present */
export function formatSalaryEffectiveTo(record: {
  effectiveTo?: string | null;
  isActive: boolean;
  updatedAt?: string;
}): string {
  if (record.effectiveTo) {
    return formatSalaryDate(record.effectiveTo);
  }
  if (record.isActive) {
    return 'Present';
  }
  if (record.updatedAt) {
    return formatSalaryDate(record.updatedAt);
  }
  return '-';
}

/**
 * Calculates annual CTC from monthly breakdown
 * @param breakdown - Monthly salary breakdown
 * @returns Annual CTC
 */
export function calculateAnnualCTC(breakdown: SalaryBreakdown): number {
  return breakdown.grossPay * 12;
}
