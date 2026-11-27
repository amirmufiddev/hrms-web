import React from 'react';
import {
  LayoutDashboard,
  Clock,
  ClipboardEdit,
  Calendar,
  CalendarPlus,
  Receipt,
  Wallet,
  FileText,
  UserCircle,
  Bell,
  ClipboardList,
  Users,
  Network,
  LogOut,
  Star,
  Target,
  ClipboardCheck,
  GitPullRequest,
  FileSpreadsheet,
  Building2,
  Settings,
  Briefcase,
  MapPin,
  CalendarDays,
  Timer,
  CalendarClock,
  CalendarCheck,
  Megaphone,
  Tags,
  FileWarning,
  Shield,
  Circle,
  LucideProps,
} from 'lucide-react';
import { RupiahSign } from '@/components/ui/RupiahSign';

export interface DynamicIconProps extends Omit<LucideProps, 'name'> {
  name?: string | null;
}

const ICON_MAP: Record<string, React.ComponentType<any>> = {
  LayoutDashboard,
  Clock,
  ClipboardEdit,
  Calendar,
  CalendarPlus,
  Receipt,
  Wallet,
  FileText,
  UserCircle,
  Bell,
  ClipboardList,
  Users,
  Network,
  LogOut,
  RupiahSign,
  Star,
  Target,
  ClipboardCheck,
  GitPullRequest,
  FileSpreadsheet,
  Building2,
  Settings,
  Briefcase,
  MapPin,
  CalendarDays,
  Timer,
  CalendarClock,
  CalendarCheck,
  Megaphone,
  Tags,
  FileWarning,
  Shield,
  Circle,
};

export function DynamicIcon({ name, className, ...props }: DynamicIconProps) {
  if (!name) {
    return <Circle className={className} {...props} />;
  }

  const IconComponent = ICON_MAP[name];

  if (!IconComponent) {
    return <Circle className={className} {...props} />;
  }

  return <IconComponent className={className} {...props} />;
}
