'use client';

import { SalaryStructure } from '@/types';
import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils';

interface SalaryStructureSelectorProps {
  structures: SalaryStructure[];
  selectedId: string;
  onChange: (structureId: string) => void;
  loading?: boolean;
  /** Satu kolom penuh (disarankan di modal) */
  singleColumn?: boolean;
  className?: string;
}

export function SalaryStructureSelector({
  structures,
  selectedId,
  onChange,
  loading,
  singleColumn,
  className,
}: SalaryStructureSelectorProps) {
  if (loading) {
    return (
      <div className={cn('flex items-center justify-center py-4', className)}>
        <Spinner size="sm" />
      </div>
    );
  }

  if (structures.length === 0) {
    return (
      <div className={cn('text-center py-4 text-warm-500 text-sm', className)}>
        <p>No salary structures available</p>
        <p className="text-xs mt-1">Create a salary structure first</p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'grid gap-3',
        singleColumn ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2',
        className,
      )}
    >
      {structures.map((structure) => {
        const earningCount = structure.components.filter((c) => c.type === 'earning').length;
        const deductionCount = structure.components.filter((c) => c.type === 'deduction').length;

        return (
        <button
          key={structure.id}
          type="button"
          onClick={() => onChange(structure.id)}
          className={cn(
            'w-full min-w-0 p-4 border-2 rounded-xl text-left transition-all',
            selectedId === structure.id
              ? 'border-primary-600 bg-primary-50 ring-2 ring-primary-200'
              : 'border-warm-200 hover:border-warm-300 hover:bg-warm-50'
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-warm-900 leading-snug">{structure.name}</p>
              {structure.description && (
                <p className="text-xs text-warm-500 mt-1.5 leading-relaxed break-words">
                  {structure.description}
                </p>
              )}
            </div>
            {selectedId === structure.id && (
              <div className="shrink-0">
                <div className="h-5 w-5 rounded-full bg-primary-600 flex items-center justify-center">
                  <svg
                    className="h-3 w-3 text-white"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              </div>
            )}
          </div>
          <div className="mt-3 pt-3 border-t border-warm-200/80 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-white/90 px-2.5 py-1 text-xs text-warm-600 ring-1 ring-warm-200">
              <span className="font-semibold tabular-nums text-warm-800">
                {structure.components.length}
              </span>
              komponen
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50/90 px-2.5 py-1 text-xs text-emerald-800 ring-1 ring-emerald-100">
              <span className="font-semibold tabular-nums">{earningCount}</span>
              pendapatan
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md bg-red-50/90 px-2.5 py-1 text-xs text-red-800 ring-1 ring-red-100">
              <span className="font-semibold tabular-nums">{deductionCount}</span>
              potongan
            </span>
          </div>
        </button>
        );
      })}
    </div>
  );
}
