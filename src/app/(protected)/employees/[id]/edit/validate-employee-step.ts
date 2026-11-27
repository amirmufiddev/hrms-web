import { isValidEmployeeCode, KTP_NUMBER_REGEX } from '@/lib/employee-code';

export type EmployeeEditValidationInput = {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  ktpNumber?: string | null;
  employeeCode?: string | null;
  employmentType?: string | null;
  joinDate?: string | null;
  payType?: string | null;
  hourlyRate?: string | null;
  monthlySalary?: string | null;
};

function text(value?: string | null): string {
  return value?.trim() ?? '';
}

export function validateEmployeeEditStep(
  step: number,
  formData: EmployeeEditValidationInput,
  initialEmployeeCode: string,
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (step === 1) {
    if (!text(formData.firstName)) errors.firstName = 'First name is required';
    if (!text(formData.lastName)) errors.lastName = 'Last name is required';
    const email = text(formData.email);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Invalid email format';
    }
    if (formData.ktpNumber && !KTP_NUMBER_REGEX.test(formData.ktpNumber)) {
      errors.ktpNumber = 'Nomor KTP harus 16 digit';
    }
  }

  if (step === 2) {
    const code = text(formData.employeeCode);
    if (!code) {
      errors.employeeCode = 'Employee code wajib diisi';
    } else if (code !== initialEmployeeCode && !isValidEmployeeCode(code)) {
      errors.employeeCode = 'Employee code harus angka, awalan 9, 6–10 digit';
    }
    if (!formData.employmentType) errors.employmentType = 'Employee type is required';
    if (!formData.joinDate) errors.joinDate = 'Join date is required';
  }

  return errors;
}
