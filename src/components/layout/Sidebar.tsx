'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Clock,
  Users,
  Calendar,
  ClipboardCheck,
  Settings,
  X,
  ChevronDown,
  ChevronRight,
  Building2,
  CalendarDays,
  Timer,
  UserCircle,
  FileText,
  GitPullRequest,
  Bell,
  Megaphone,
  FileSpreadsheet,
  Receipt,
  Wallet,
  Tags,
  ClipboardList,
  ClipboardEdit,
  Shield,
  Target,
  Star,
  CalendarClock,
  CalendarCheck,
  CalendarPlus,
  FileWarning,
  Briefcase,
  MapPin,
  Network,
  LogOut,
  Grid3x3,
} from 'lucide-react';
import { RupiahSign } from '@/components/ui/RupiahSign';
import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { API_URL, api } from '@/lib/api';
import { canSeeNavItem } from '@/lib/permissions/nav-access';

interface NavItem {
  name: string;
  href?: string;
  icon: React.ReactNode;
  permissions?: string[];
  children?: NavItem[];
}

interface NavSection {
  label?: string;
  items: NavItem[];
}

const staticSections: NavSection[] = [
  {
    items: [
      {
        name: 'Dashboard',
        href: '/dashboard',
        icon: <LayoutDashboard className="h-[18px] w-[18px]" />,
      },
    ],
  },
  {
    label: 'MY WORKSPACE',
    items: [
      {
        name: 'Attendance',
        icon: <Clock className="h-[18px] w-[18px]" />,
        children: [
          { name: 'My Attendance', href: '/attendance', icon: <Clock className="h-4 w-4" /> },
          { name: 'Regularization', href: '/attendance/regularization', icon: <ClipboardEdit className="h-4 w-4" /> },
          {
            name: 'Attendance Matrix',
            href: '/attendance/matrix',
            icon: <Grid3x3 className="h-4 w-4" />,
            permissions: ['attendance:read'],
          },
        ],
      },
      { name: 'Leave', href: '/leave', icon: <Calendar className="h-[18px] w-[18px]" /> },
      { name: 'Comp-Off', href: '/leave/comp-off', icon: <CalendarPlus className="h-[18px] w-[18px]" /> },
      { name: 'My Payslips', href: '/my-payslips', icon: <Receipt className="h-[18px] w-[18px]" /> },
      { name: 'Expenses', href: '/expenses', icon: <Wallet className="h-[18px] w-[18px]" /> },
      { name: 'My Letters', href: '/my-letters', icon: <FileText className="h-[18px] w-[18px]" /> },
      { name: 'My Profile', href: '/my-profile', icon: <UserCircle className="h-[18px] w-[18px]" /> },
      { name: 'Notifications', href: '/notifications', icon: <Bell className="h-[18px] w-[18px]" /> },
      { name: 'My Onboarding', href: '/onboarding/my-tasks', icon: <ClipboardList className="h-[18px] w-[18px]" /> },
    ],
  },
  {
    label: 'PEOPLE & ORG',
    items: [
      { name: 'Employees', href: '/employees', icon: <Users className="h-[18px] w-[18px]" />, permissions: ['employees:read'] },
      {
        name: 'Attendance Matrix',
        href: '/attendance/matrix',
        icon: <Grid3x3 className="h-[18px] w-[18px]" />,
        permissions: ['attendance:read'],
      },
      { name: 'Org Chart', href: '/org-chart', icon: <Network className="h-[18px] w-[18px]" />, permissions: ['employees:read', 'positions:read'] },
      { name: 'Onboarding', href: '/onboarding', icon: <ClipboardList className="h-[18px] w-[18px]" />, permissions: ['onboarding:read'] },
      { name: 'Exit Management', href: '/exit-management', icon: <LogOut className="h-[18px] w-[18px]" />, permissions: ['exit:read'] },
    ],
  },
  {
    label: 'FINANCE',
    items: [
      {
        name: 'Payroll',
        icon: <RupiahSign className="h-[18px] w-[18px]" />,
        permissions: ['payroll:read'],
        children: [
          { name: 'Payroll Runs', href: '/payroll', icon: <RupiahSign className="h-4 w-4" /> },
          { name: 'Employee Payslips', href: '/payroll/payslips', icon: <Receipt className="h-4 w-4" /> },
        ],
      },
    ],
  },
  {
    label: 'PERFORMANCE',
    items: [
      {
        name: 'Performance',
        icon: <Target className="h-[18px] w-[18px]" />,
        children: [
          { name: 'My Reviews', href: '/performance', icon: <Star className="h-4 w-4" /> },
          { name: 'Team Reviews', href: '/performance/team', icon: <Users className="h-4 w-4" />, permissions: ['performance:read'] },
          { name: 'Review Cycles', href: '/performance/cycles', icon: <Target className="h-4 w-4" />, permissions: ['performance:manage'] },
        ],
      },
    ],
  },
  {
    label: 'APPROVALS',
    items: [
      {
        name: 'Approvals',
        icon: <ClipboardCheck className="h-[18px] w-[18px]" />,
        permissions: [
          'leave_request:approve',
          'expense_claim:approve',
          'comp_off_request:approve',
          'attendance_regularization:approve',
          'overtime_request:approve',
          'attendance:approve',
          'leave:approve',
          'expenses:approve',
          'admin:manage',
        ],
        children: [
          { name: 'OT Approvals', href: '/approvals/ot', icon: <Clock className="h-4 w-4" />, permissions: ['overtime_request:approve', 'attendance:approve'] },
          { name: 'Leave Approvals', href: '/approvals/leave', icon: <Calendar className="h-4 w-4" />, permissions: ['leave_request:approve', 'leave:approve'] },
          { name: 'Change Requests', href: '/approvals/change-requests', icon: <GitPullRequest className="h-4 w-4" />, permissions: ['admin:manage', 'employees:update'] },
          { name: 'Expense Claims', href: '/approvals/expenses', icon: <Wallet className="h-4 w-4" />, permissions: ['expense_claim:approve', 'expenses:approve'] },
          { name: 'Comp-Off', href: '/approvals/comp-off', icon: <CalendarPlus className="h-4 w-4" />, permissions: ['comp_off_request:approve', 'leave:approve'] },
          { name: 'Regularization', href: '/approvals/regularization', icon: <ClipboardEdit className="h-4 w-4" />, permissions: ['attendance_regularization:approve', 'attendance:approve'] },
        ],
      },
    ],
  },
  {
    label: 'REPORTS',
    items: [
      { name: 'Reports', href: '/reports', icon: <FileSpreadsheet className="h-[18px] w-[18px]" />, permissions: ['reports:read'] },
      { name: 'Companies', href: '/companies', icon: <Building2 className="h-[18px] w-[18px]" />, permissions: ['companies:read', 'admin:read'] },
    ],
  },
  {
    label: 'ADMINISTRATION',
    items: [
      {
        name: 'Admin',
        icon: <Settings className="h-[18px] w-[18px]" />,
        permissions: ['admin:read'],
        children: [
          { name: 'Departments', href: '/admin/departments', icon: <Building2 className="h-4 w-4" />, permissions: ['admin:read'] },
          { name: 'Designations', href: '/admin/designations', icon: <Briefcase className="h-4 w-4" />, permissions: ['admin:read'] },
          { name: 'Branches', href: '/admin/branches', icon: <MapPin className="h-4 w-4" />, permissions: ['admin:read'] },
          { name: 'OT Rules', href: '/admin/ot-rules', icon: <Clock className="h-4 w-4" />, permissions: ['admin:read'] },
          { name: 'Holidays', href: '/admin/holidays', icon: <CalendarDays className="h-4 w-4" />, permissions: ['admin:read'] },
          { name: 'Shifts', href: '/admin/shifts', icon: <Timer className="h-4 w-4" />, permissions: ['admin:read'] },
          { name: 'Leave Types', href: '/admin/leave-types', icon: <FileText className="h-4 w-4" />, permissions: ['admin:read'] },
          { name: 'Leave Balances', href: '/admin/leave-balances', icon: <Calendar className="h-4 w-4" />, permissions: ['admin:read'] },
          { name: 'Accrual Rules', href: '/admin/accrual-rules', icon: <CalendarClock className="h-4 w-4" />, permissions: ['admin:read'] },
          { name: 'Accrual History', href: '/admin/accrual-history', icon: <CalendarCheck className="h-4 w-4" />, permissions: ['admin:read'] },
          { name: 'Announcements', href: '/admin/announcements', icon: <Megaphone className="h-4 w-4" />, permissions: ['admin:read'] },
          { name: 'Expense Categories', href: '/admin/expense-categories', icon: <Tags className="h-4 w-4" />, permissions: ['admin:read'] },
          { name: 'Onboarding Templates', href: '/admin/onboarding-templates', icon: <ClipboardList className="h-4 w-4" />, permissions: ['admin:read'] },
          { name: 'Document Expiry', href: '/admin/document-expiry', icon: <FileWarning className="h-4 w-4" />, permissions: ['admin:read'] },
          { name: 'Letters', href: '/admin/letters', icon: <FileText className="h-4 w-4" />, permissions: ['admin:read'] },
          { name: 'Audit Logs', href: '/admin/audit', icon: <Shield className="h-4 w-4" />, permissions: ['admin:read'] },
        ],
      },
    ],
  },
];

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { user, isSuperAdmin } = useAuth();
  const userPermissions = user?.permissions ?? [];
  const [expandedItems, setExpandedItems] = useState<string[]>(['Attendance']);
  const [tenantLogoUrl, setTenantLogoUrl] = useState<string | null>(null);
  const [tenantName, setTenantName] = useState<string | null>(null);

  const canSeeItem = (item: NavItem) =>
    canSeeNavItem(item, userPermissions, isSuperAdmin);

  // Fetch tenant info
  useEffect(() => {
    if (!user) return;
    const base = API_URL;
    api.get('/tenant-info')
      .then((r) => {
        const logo = r.data.logoUrl;
        if (logo) {
          const finalUrl = logo.startsWith('http://') || logo.startsWith('https://')
            ? logo
            : `${base}/companies/${r.data.id}/logo`;
          setTenantLogoUrl(finalUrl);
        } else {
          setTenantLogoUrl(null);
        }
        setTenantName(r.data.name ?? null);
      })
      .catch(() => { /* fallback to static logo */ });
  }, [user]);

  const sections = staticSections;

  const toggleExpand = (name: string) => {
    setExpandedItems(prev =>
      prev.includes(name)
        ? prev.filter(item => item !== name)
        : [...prev, name]
    );
  };

  const isActive = (href?: string) => {
    if (!href) return false;
    return pathname === href || pathname.startsWith(href + '/');
  };

  const filterItems = (items: NavItem[]): NavItem[] =>
    items.filter(item => {
      if (!canSeeItem(item)) return false;
      if (item.children) {
        return item.children.some(child => canSeeItem(child));
      }
      return true;
    });

  const renderNavItem = (item: NavItem, isChild = false) => {
    const hasChildren = item.children && item.children.length > 0;
    const isExpanded = expandedItems.includes(item.name);
    const active = isActive(item.href);

    const filteredChildren = item.children?.filter(child => canSeeItem(child));

    if (hasChildren) {
      return (
        <div key={item.name}>
          <button
            onClick={() => toggleExpand(item.name)}
            className={cn(
              'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 sm:py-2 text-sm sm:text-[13px] font-medium transition-all duration-150',
              'text-warm-600 hover:bg-warm-100 hover:text-warm-900'
            )}
          >
            <div className="flex items-center gap-3">
              <span className="text-warm-400">{item.icon}</span>
              {item.name}
            </div>
            {isExpanded ? (
              <ChevronDown className="h-3.5 w-3.5 text-warm-400" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-warm-400" />
            )}
          </button>
          {isExpanded && filteredChildren && (
            <div className="ml-3 mt-0.5 space-y-0.5 border-l-2 border-warm-200 pl-3">
              {filteredChildren.map(child => renderNavItem(child, true))}
            </div>
          )}
        </div>
      );
    }

    return (
      <Link
        key={item.name}
        href={item.href || '#'}
        onClick={() => {
          if (window.innerWidth < 1024) {
            onClose();
          }
        }}
        className={cn(
          'flex items-center gap-3 rounded-lg px-3 py-2.5 sm:py-2 text-sm sm:text-[13px] font-medium transition-all duration-150',
          active
            ? 'bg-primary-50 text-primary-700 shadow-soft'
            : 'text-warm-600 hover:bg-warm-100 hover:text-warm-900',
          isChild && 'text-sm sm:text-[13px] py-2 sm:py-1.5'
        )}
      >
        <span className={cn(
          active ? 'text-primary-500' : 'text-warm-400'
        )}>
          {item.icon}
        </span>
        {item.name}
        {active && (
          <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary-500" />
        )}
      </Link>
    );
  };

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-warm-900/30 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col bg-white border-r border-warm-200',
          'transition-transform duration-300 ease-out lg:static lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Logo */}
        <div className="flex h-16 items-center justify-between border-b border-warm-200 px-4">
          <Link href="/dashboard" className="flex items-center gap-2 min-w-0">
            {tenantLogoUrl ? (
              <img
                src={tenantLogoUrl}
                alt={tenantName ?? 'Company'}
                className="h-12 w-auto object-contain max-w-[180px]"
                onError={() => setTenantLogoUrl(null)}
              />
            ) : (
              <img
                src="/logo.png"
                alt="HRMS"
                className="h-12 w-auto object-contain max-w-[180px]"
              />
            )}
          </Link>
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-warm-400 hover:text-warm-600 hover:bg-warm-100 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:py-4">
          {sections.map((section, sectionIdx) => {
            const visibleItems = filterItems(section.items);
            if (visibleItems.length === 0) return null;

            return (
              <div key={section.label ?? `section-${sectionIdx}`}>
                {section.label && (
                  <p className="mt-5 mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-warm-400">
                    {section.label}
                  </p>
                )}
                <div className="space-y-0.5">
                  {visibleItems.map(item => renderNavItem(item))}
                </div>
              </div>
            );
          })}
        </nav>

        {/* User info */}
        <div className="border-t border-warm-200 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-primary-100 to-accent-100 ring-2 ring-white shadow-soft">
              <span className="text-primary-700 font-semibold text-sm">
                {user?.email?.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-warm-800 truncate">{user?.email}</p>
              <p className="text-xs text-warm-400 font-medium">{user?.role?.replace('_', ' ')}</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
