import { EmploymentType } from '@/types';

export const EMPLOYEE_TYPE_OPTIONS = [
  { value: EmploymentType.PERMANENT, label: 'Permanent' },
  { value: EmploymentType.CONTRACT, label: 'Contract' },
  { value: EmploymentType.TEMPORARY, label: 'Temporary' },
  { value: EmploymentType.INTERN, label: 'Intern' },
  { value: EmploymentType.DAILY_WORKER, label: 'Daily Worker' },
];
