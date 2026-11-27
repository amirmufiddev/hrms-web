import React, { memo } from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { OrgNodeData } from './use-org-flow-layout';
import { cn } from '@/lib/utils';
import {
  Users,
  ChevronDown,
  ChevronUp,
  Edit2,
  PlusCircle,
  UserPlus,
  Building2,
  Layers,
  FolderTree,
} from 'lucide-react';

const levelBadgeStyles: Record<string, { label: string; bg: string; text: string; ring: string; icon: React.ReactNode }> = {
  COMPANY: {
    label: 'Company',
    bg: 'bg-primary-50',
    text: 'text-primary-700',
    ring: 'ring-primary-200',
    icon: <Building2 className="w-3 h-3 mr-1" />,
  },
  DIVISION: {
    label: 'Division',
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    ring: 'ring-amber-200',
    icon: <Layers className="w-3 h-3 mr-1" />,
  },
  DEPARTMENT: {
    label: 'Department',
    bg: 'bg-warm-100',
    text: 'text-warm-700',
    ring: 'ring-warm-300',
    icon: <FolderTree className="w-3 h-3 mr-1" />,
  },
};

export const PositionOrgNode = memo(function PositionOrgNode({
  data,
  selected,
}: NodeProps & { data: OrgNodeData }) {
  const {
    id,
    title,
    code,
    level = 'DEPARTMENT',
    departmentName,
    employeeCount = 0,
    employees = [],
    hasChildren,
    isCollapsed,
    childCount = 0,
    onEdit,
    onAddChild,
    onAssign,
    onToggleCollapse,
  } = data;

  const levelStyle = levelBadgeStyles[level] || levelBadgeStyles.DEPARTMENT;
  const hasEmployees = employeeCount > 0 || employees.length > 0;
  const primaryEmployee = employees[0];

  return (
    <div
      data-testid={`org-node-${id}`}
      data-filled={hasEmployees ? 'true' : 'false'}
      className={cn(
        'group relative w-[260px] rounded-xl border p-3.5 transition-all duration-200 shadow-soft select-none',
        selected
          ? 'border-primary-500 ring-2 ring-primary-500/20 shadow-elevated'
          : hasEmployees
            ? 'border-[#4CAF50]'
            : 'border-warm-200 hover:border-warm-300 hover:shadow-card',
        hasEmployees && !selected ? 'bg-[#E8F5E9]' : 'bg-white',
      )}
      style={hasEmployees && !selected ? { borderLeftWidth: 3, borderLeftColor: '#388E3C' } : undefined}
    >
      {/* React Flow Top Handle (Target) */}
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-warm-400 !border-2 !border-white transition-colors group-hover:!bg-primary-500"
      />

      {/* Header: Level Badge & Employee Count */}
      <div className="flex items-center justify-between gap-1 mb-2">
        <span
          className={cn(
            'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset',
            levelStyle.bg,
            levelStyle.text,
            levelStyle.ring,
          )}
        >
          {levelStyle.icon}
          {levelStyle.label}
        </span>

        <span
          className={cn(
            'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium',
            hasEmployees
              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200'
              : 'bg-warm-100 text-warm-500 ring-1 ring-inset ring-warm-200',
          )}
          title={`${employeeCount} employee(s)`}
        >
          <Users className="w-2.5 h-2.5" />
          <span>{employeeCount}</span>
        </span>
      </div>

      {/* Title & Position Info */}
      <div className="mb-2">
        <h4
          className="text-sm font-bold text-warm-900 truncate leading-snug"
          title={title}
        >
          {title}
        </h4>
        <p
          className="text-xs text-warm-500 truncate mt-0.5 flex items-center gap-1.5"
          title={`${code ? `${code} · ` : ''}${departmentName || 'No Department'}`}
        >
          {code && (
            <span className="font-mono font-medium text-warm-600 bg-warm-100 px-1 py-0.2 rounded text-[10px]">
              {code}
            </span>
          )}
          <span className="truncate">{departmentName || 'General / Unassigned'}</span>
        </p>
      </div>

      {/* Footer / Holder Avatar & Info */}
      <div className="pt-2 border-t border-warm-100 flex items-center justify-between min-h-[32px]">
        {hasEmployees ? (
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="flex -space-x-1.5 overflow-hidden flex-shrink-0">
              {employees.slice(0, 3).map((emp, i) => {
                const empName = (emp?.name || emp?.employeeCode || 'E').trim();
                const initial = empName.charAt(0).toUpperCase() || 'E';
                return (
                  <div
                    key={emp.id || i}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-primary-100 to-primary-200 border border-white text-primary-800 text-[10px] font-semibold"
                    title={emp.name || emp.employeeCode || 'Employee'}
                  >
                    {initial}
                  </div>
                );
              })}
              {employees.length > 3 && (
                <div className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-warm-200 border border-white text-warm-700 text-[9px] font-semibold">
                  +{employees.length - 3}
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-warm-800 truncate leading-none">
                {primaryEmployee ? (primaryEmployee.name || primaryEmployee.employeeCode || 'Assigned') : `${employeeCount} Assignee(s)`}
              </p>
              {employees.length > 1 && (
                <p className="text-[10px] text-warm-400 truncate mt-0.5">
                  +{employees.length - 1} more
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-warm-400 italic text-[11px]">
            <span className="w-2 h-2 rounded-full bg-warm-300" />
            <span>Vacant / No Employees</span>
          </div>
        )}

        {/* Action buttons on hover */}
        <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 transition-opacity">
          {onEdit && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit(id);
              }}
              aria-label={`Edit ${title}`}
              title="Edit Position"
              className="p-1 text-warm-400 hover:text-warm-700 hover:bg-warm-100 rounded transition-colors"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
          )}
          {onAddChild && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onAddChild(id);
              }}
              aria-label={`Add child to ${title}`}
              title="Add Child Position"
              className="p-1 text-primary-600 hover:text-primary-800 hover:bg-primary-50 rounded transition-colors"
            >
              <PlusCircle className="w-3.5 h-3.5" />
            </button>
          )}
          {onAssign && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onAssign(id);
              }}
              aria-label={`Assign ${title}`}
              title="Assign Employee"
              className="p-1 text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 rounded transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Expand/Collapse Toggle Button for subordinates */}
      {hasChildren && (
        <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-10">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse?.(id);
            }}
            aria-label={isCollapsed ? `Expand subordinates of ${title}` : `Collapse subordinates of ${title}`}
            className={cn(
              'flex items-center justify-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-semibold shadow-soft border transition-all cursor-pointer',
              isCollapsed
                ? 'bg-primary-600 text-white border-primary-700 hover:bg-primary-700 scale-105'
                : 'bg-white text-warm-600 border-warm-200 hover:bg-warm-100 hover:text-warm-900',
            )}
          >
            {isCollapsed ? (
              <>
                <ChevronDown className="w-2.5 h-2.5" />
                <span>{childCount}</span>
              </>
            ) : (
              <ChevronUp className="w-2.5 h-2.5" />
            )}
          </button>
        </div>
      )}

      {/* React Flow Bottom Handle (Source) */}
      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-3 !h-3 !bg-warm-400 !border-2 !border-white transition-colors group-hover:!bg-primary-500"
      />
    </div>
  );
});
