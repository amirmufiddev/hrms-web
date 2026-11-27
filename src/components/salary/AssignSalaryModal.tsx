'use client';

import { useState, useEffect } from 'react';
import { Modal, ModalFooter } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input, MaskedInput } from '@/components/ui/Input';
import { FormRow, FormGrid, FormError } from '@/components/ui/FormRow';
import { RupiahSign } from '@/components/ui/RupiahSign';
import { SalaryStructureSelector } from './SalaryStructureSelector';
import { SalaryComponentsPreview } from './SalaryComponentsPreview';
import { SalaryStructure, EmploymentType } from '@/types';
import { payrollApi } from '@/lib/api';
import { parseAmountToNumber } from '@/lib/input-mask';
import { formatCurrency } from '@/lib/salaryCalculations';
import { CalendarRange, UserCircle } from 'lucide-react';
import toast from 'react-hot-toast';

interface AssignSalaryFormData {
  salaryStructureId: string;
  basePay: string;
  effectiveFrom: string;
  effectiveTo: string;
}

interface AssignSalaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  employeeId: string;
  employeeName: string;
  employmentType?: EmploymentType;
  onSuccess: () => void;
  className?: string;
}

const emptyFormData: AssignSalaryFormData = {
  salaryStructureId: '',
  basePay: '',
  effectiveFrom: new Date().toISOString().split('T')[0],
  effectiveTo: '',
};

export function AssignSalaryModal({
  isOpen,
  onClose,
  employeeId,
  employeeName,
  employmentType = EmploymentType.PERMANENT,
  onSuccess,
  className,
}: AssignSalaryModalProps) {
  const isDailyWorker = employmentType === EmploymentType.DAILY_WORKER;
  const [structures, setStructures] = useState<SalaryStructure[]>([]);
  const [loadingStructures, setLoadingStructures] = useState(false);
  const [formData, setFormData] = useState<AssignSalaryFormData>(emptyFormData);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const selectedStructure = structures.find((s) => s.id === formData.salaryStructureId);
  const basePayNumber = parseAmountToNumber(formData.basePay);
  const showPreview = selectedStructure && formData.basePay && basePayNumber > 0;

  useEffect(() => {
    if (isOpen) {
      if (!isDailyWorker) {
        loadStructures();
      }
      setFormData(emptyFormData);
      setValidationErrors({});
      setFormError('');
    }
  }, [isOpen, isDailyWorker]);

  const loadStructures = async () => {
    setLoadingStructures(true);
    try {
      const response = await payrollApi.getStructures();
      setStructures(response.data.filter((s: SalaryStructure) => s.isActive));
    } catch (error) {
      toast.error('Gagal memuat struktur gaji');
      console.error(error);
    } finally {
      setLoadingStructures(false);
    }
  };

  const handleInputChange = (field: keyof AssignSalaryFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (validationErrors[field]) {
      setValidationErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
    setFormError('');
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (isDailyWorker) {
      if (!formData.basePay || basePayNumber <= 0) {
        errors.basePay = 'Tarif harian harus lebih dari 0';
      }
      setValidationErrors(errors);
      return Object.keys(errors).length === 0;
    }

    if (!formData.salaryStructureId) {
      errors.salaryStructureId = 'Pilih struktur gaji';
    }

    if (!formData.basePay || basePayNumber <= 0) {
      errors.basePay = 'Gaji pokok harus lebih dari 0';
    }

    if (!formData.effectiveFrom) {
      errors.effectiveFrom = 'Tanggal mulai wajib diisi';
    }

    if (formData.effectiveTo && formData.effectiveFrom) {
      if (formData.effectiveTo <= formData.effectiveFrom) {
        errors.effectiveTo = 'Tanggal akhir harus setelah tanggal mulai';
      }
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setSubmitting(true);
    setFormError('');

    try {
      if (isDailyWorker) {
        await payrollApi.assignSalary(employeeId, {
          payBasis: 'DAILY',
          basePay: basePayNumber,
        });
      } else {
        await payrollApi.assignSalary(employeeId, {
          payBasis: 'MONTH',
          salaryStructureId: formData.salaryStructureId,
          basePay: basePayNumber,
          effectiveFrom: formData.effectiveFrom,
          effectiveTo: formData.effectiveTo || undefined,
        });
      }

      toast.success('Gaji berhasil ditetapkan');
      onSuccess();
      onClose();
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal menetapkan gaji';
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Tetapkan Gaji" size="lg" className={className}>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="flex items-center gap-3 rounded-xl border border-primary-100 bg-gradient-to-r from-primary-50 to-warm-50 px-4 py-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-primary-100">
            <UserCircle className="h-6 w-6 text-primary-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-warm-500">Karyawan</p>
            <p className="truncate text-base font-semibold text-warm-900">{employeeName}</p>
          </div>
        </div>

        <section className="space-y-2">
          <div className="flex items-center gap-2">
            <RupiahSign className="h-4 w-4 text-primary-600" />
            <h3 className="text-sm font-semibold text-warm-900">
              {isDailyWorker ? 'Tarif harian' : 'Struktur & gaji pokok'}
            </h3>
          </div>

          {!isDailyWorker && (
            <FormRow label="Struktur gaji" required error={validationErrors.salaryStructureId}>
              <SalaryStructureSelector
                structures={structures}
                selectedId={formData.salaryStructureId}
                onChange={(id) => handleInputChange('salaryStructureId', id)}
                loading={loadingStructures}
                singleColumn
                className="max-h-[min(280px,40vh)] overflow-y-auto pr-1"
              />
            </FormRow>
          )}

          <FormRow
            label={isDailyWorker ? 'Gaji pokok harian' : 'Gaji pokok bulanan'}
            required
            error={validationErrors.basePay}
          >
            <MaskedInput
              mask="amount"
              amountDecimals={0}
              leadingAddon="Rp"
              value={formData.basePay}
              onChange={(e) => handleInputChange('basePay', e.target.value)}
              placeholder="0"
              error={validationErrors.basePay}
              aria-describedby="base-pay-hint"
            />
            <p id="base-pay-hint" className="mt-1.5 text-xs text-warm-500">
              {showPreview && !isDailyWorker ? (
                <>
                  Setara{' '}
                  <span className="font-medium text-warm-700">
                    {formatCurrency(basePayNumber)}
                  </span>{' '}
                  per bulan
                </>
              ) : isDailyWorker ? (
                'Tarif per hari kerja, dibayar sesuai periode run yang dipilih.'
              ) : (
                'Gunakan pemisah ribuan otomatis, contoh: 5.000.000'
              )}
            </p>
          </FormRow>
        </section>

        {!isDailyWorker && (
        <section className="space-y-2 border-t border-warm-100 pt-4">
          <div className="flex items-center gap-2">
            <CalendarRange className="h-4 w-4 text-primary-600" />
            <h3 className="text-sm font-semibold text-warm-900">Masa berlaku</h3>
          </div>

          <FormGrid cols={2}>
            <FormRow label="Berlaku dari" required error={validationErrors.effectiveFrom}>
              <Input
                type="date"
                value={formData.effectiveFrom}
                onChange={(e) => handleInputChange('effectiveFrom', e.target.value)}
              />
            </FormRow>
            <FormRow label="Berlaku sampai" error={validationErrors.effectiveTo}>
              <Input
                type="date"
                value={formData.effectiveTo}
                onChange={(e) => handleInputChange('effectiveTo', e.target.value)}
                min={formData.effectiveFrom}
              />
            </FormRow>
          </FormGrid>

          <p className="text-xs text-warm-500">
            Kosongkan tanggal akhir jika penugasan gaji berlaku tanpa batas.
          </p>
        </section>
        )}

        {showPreview && !isDailyWorker && (
          <section className="rounded-xl border border-warm-200 bg-warm-50/80 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-warm-900">Pratinjau take-home</h4>
              <span className="text-xs text-warm-500">{selectedStructure.name}</span>
            </div>
            <SalaryComponentsPreview
              basePay={basePayNumber}
              components={selectedStructure.components}
            />
          </section>
        )}

        {formError && <FormError message={formError} />}

        <ModalFooter>
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Batal
          </Button>
          <Button type="submit" loading={submitting}>
            Simpan gaji
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
