/**
 * Masking & parsing for phone (ID) and amount (Rupiah-style: . ribuan, , desimal).
 * State/form disarankan simpan nilai canonical:
 * - phone: +628123456789
 * - amount: "1234567.89" (titik desimal, tanpa pemisah ribuan)
 */

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

/** Canonical phone for API/storage (+62...) */
export function normalizePhoneStorage(value: string): string {
  let d = digitsOnly(value);
  if (!d) return '';
  if (d.startsWith('62')) return `+${d}`;
  if (d.startsWith('0')) return `+62${d.slice(1)}`;
  return `+62${d}`;
}

/** Tampilan: +62 812-3456-7890 */
export function formatPhoneDisplay(value: string): string {
  const stored = normalizePhoneStorage(value);
  let d = digitsOnly(stored);
  if (d.startsWith('62')) d = d.slice(2);
  d = d.slice(0, 13);
  if (!d) return '';

  let out = '+62 ';
  out += d.slice(0, 3);
  if (d.length > 3) out += `-${d.slice(3, 7)}`;
  if (d.length > 7) out += `-${d.slice(7, 11)}`;
  if (d.length > 11) out += d.slice(11);
  return out.trim();
}

/** Parse input tampilan → canonical storage */
export function parsePhoneInput(display: string): string {
  return normalizePhoneStorage(display);
}

/** Canonical amount string (dot decimal, no thousands) */
export function normalizeAmountStorage(value: string | number, maxDecimals = 2): string {
  if (value === '' || value === null || value === undefined) return '';
  if (typeof value === 'number') {
    if (Number.isNaN(value)) return '';
    if (maxDecimals === 0) return String(Math.trunc(value));
    const fixed = value.toFixed(maxDecimals);
    return fixed.replace(/\.?0+$/, '').replace(/\.$/, '');
  }
  const s = String(value).trim();
  if (!s) return '';
  // Nilai storage canonical: "1234567.89" (titik desimal, tanpa pemisah ribuan)
  if (/^\d+(\.\d+)?$/.test(s)) {
    if (maxDecimals === 0) return s.split('.')[0] ?? '';
    const [intPart, decPart = ''] = s.split('.');
    if (maxDecimals === 0 || !decPart) return intPart;
    return `${intPart}.${decPart.slice(0, maxDecimals)}`;
  }
  return parseAmountInput(s, maxDecimals);
}

/** Tampilan amount ID: 1.234.567,89 */
export function formatAmountDisplay(value: string | number, maxDecimals = 2): string {
  const storage = normalizeAmountStorage(value, maxDecimals);
  if (!storage) return '';
  const [intPart, decPart = ''] = storage.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (maxDecimals === 0 || !decPart) return grouped;
  return `${grouped},${decPart}`;
}

/** Parse dari input user (dengan titik ribuan) → storage */
export function parseAmountInput(display: string, maxDecimals = 2): string {
  if (!display.trim()) return '';
  const commaIdx = display.lastIndexOf(',');
  if (commaIdx >= 0) {
    const intRaw = display.slice(0, commaIdx).replace(/[^\d]/g, '');
    const decRaw = display.slice(commaIdx + 1).replace(/\D/g, '').slice(0, maxDecimals);
    if (maxDecimals === 0) return intRaw;
    return decRaw ? `${intRaw}.${decRaw}` : intRaw;
  }
  return display.replace(/[^\d]/g, '');
}

export function parseAmountToNumber(value: string | number): number {
  const storage = typeof value === 'number' ? String(value) : normalizeAmountStorage(value);
  if (!storage) return NaN;
  return Number.parseFloat(storage);
}

export type InputMaskType = 'phone' | 'amount';
