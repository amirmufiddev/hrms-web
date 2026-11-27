import { validateEmployeeEditStep } from './validate-employee-step';

describe('validateEmployeeEditStep', () => {
  const importedWorker = {
    firstName: 'Muhamad',
    lastName: 'Rival Zildan',
    email: null,
    phone: null,
    ktpNumber: '',
    employeeCode: '900261',
    employmentType: 'DAILY_WORKER',
    joinDate: '2026-08-26',
    payType: 'MONTHLY',
    hourlyRate: '',
    monthlySalary: '',
  };

  it('accepts an imported worker with empty email, phone, and designation', () => {
    expect(validateEmployeeEditStep(1, importedWorker, '900261')).toEqual({});
    expect(validateEmployeeEditStep(2, importedWorker, '900261')).toEqual({});
    expect(validateEmployeeEditStep(3, importedWorker, '900261')).toEqual({});
  });

  it('rejects an email that is present but invalid', () => {
    expect(
      validateEmployeeEditStep(1, { ...importedWorker, email: 'bukan-email' }, '900261'),
    ).toEqual({ email: 'Invalid email format' });
  });
});
