/** Kode pegawai HRMS: angka, awalan 9, panjang 6–10 digit. */
export const EMPLOYEE_CODE_REGEX = /^9\d{5,9}$/;

export function isValidEmployeeCode(value: string): boolean {
  return EMPLOYEE_CODE_REGEX.test(value.trim());
}

export function employeeCodeHint(): string {
  return 'Angka saja, diawali 9, 6–10 digit (contoh: 900001). Kosongkan saat create untuk generate otomatis.';
}

/** Nomor KTP Indonesia: 16 digit. */
export const KTP_NUMBER_REGEX = /^\d{16}$/;

export function normalizeKtpInput(value: string): string {
  return value.replace(/\D/g, '').slice(0, 16);
}
