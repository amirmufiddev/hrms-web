import { User, Company, Department, UserRole } from '@/types';

describe('SSO Types Definition', () => {
  it('should allow sso fields on User, Company, and Department', () => {
    const user: User = {
      id: 'usr_1',
      ssoUserId: 'sso_usr_1',
      email: 'employee@example.com',
      role: UserRole.EMPLOYEE,
      tenantId: 'ten_1',
      ssoCompanyId: 'sso_comp_1',
      company: {
        id: 'ten_1',
        name: 'ACME Corp',
        code: 'ACME',
      },
    };
    expect(user.ssoUserId).toBe('sso_usr_1');
    expect(user.ssoCompanyId).toBe('sso_comp_1');
    expect(user.company?.name).toBe('ACME Corp');

    const company: Partial<Company> = {
      id: 'comp_1',
      ssoCompanyId: 'sso_comp_1',
      name: 'ACME Corp',
      code: 'ACME',
    };
    expect(company.ssoCompanyId).toBe('sso_comp_1');

    const department: Partial<Department> = {
      id: 'dept_1',
      ssoDepartmentId: 'sso_dept_1',
      name: 'Engineering',
      code: 'ENG',
    };
    expect(department.ssoDepartmentId).toBe('sso_dept_1');
  });
});
