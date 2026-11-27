'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Search } from 'lucide-react';
import toast from 'react-hot-toast';

import { Select } from '@/components/ui';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Can } from '@/components/Can';
import { Spinner } from '@/components/ui/Spinner';
import { payrollApi } from '@/lib/api';
import { formatDailyPayrollPeriod, unwrapPayrollEntity } from '@/lib/payroll-response';
import { formatCurrency } from '@/lib/salaryCalculations';
import { PayrollRun } from '@/types';

export type DailyWorkerOption = {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  dailyRate: number;
  departmentId?: string | null;
  departmentName?: string | null;
};

function workerLabel(w: DailyWorkerOption): string {
  return `${w.firstName} ${w.lastName}`.trim();
}

const SEARCH_DEBOUNCE_MS = 350;

export default function NewDailyPayrollRunPage() {
  const router = useRouter();
  const [loadingWorkers, setLoadingWorkers] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [workers, setWorkers] = useState<DailyWorkerOption[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');

  const periodReady = Boolean(
    periodStart && periodEnd && periodEnd >= periodStart,
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!periodReady) return;
    payrollApi
      .listDailyWorkerDepartments()
      .then((res) => setDepartments(res.data || []))
      .catch(() => {
        toast.error('Gagal memuat daftar departemen');
      });
  }, [periodReady]);

  const loadWorkers = useCallback(async () => {
    if (!periodReady) {
      setWorkers([]);
      return;
    }

    setLoadingWorkers(true);
    try {
      const params: {
        search?: string;
        departmentId?: string;
        periodStart: string;
        periodEnd: string;
      } = {
        periodStart,
        periodEnd,
      };
      if (searchQuery) params.search = searchQuery;
      if (departmentFilter) params.departmentId = departmentFilter;
      const res = await payrollApi.listDailyWorkers(params);
      setWorkers(res.data || []);
    } catch {
      toast.error('Gagal memuat daftar daily worker');
      setWorkers([]);
    } finally {
      setLoadingWorkers(false);
    }
  }, [periodReady, periodStart, periodEnd, searchQuery, departmentFilter]);

  useEffect(() => {
    loadWorkers();
  }, [loadWorkers]);

  useEffect(() => {
    setSelectedIds((prev) => prev.filter((id) => workers.some((w) => w.id === id)));
  }, [workers]);

  useEffect(() => {
    if (!periodReady) {
      setWorkers([]);
      setSelectedIds([]);
    }
  }, [periodReady]);

  const visibleIds = useMemo(() => workers.map((w) => w.id), [workers]);

  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => [...new Set([...prev, ...visibleIds])]);
    }
  };

  const handleSubmit = async () => {
    if (!periodReady) {
      toast.error('Isi tanggal mulai dan selesai');
      return;
    }
    if (selectedIds.length === 0) {
      toast.error('Pilih minimal satu karyawan');
      return;
    }

    setSubmitting(true);
    try {
      const res = await payrollApi.createDailyRun({
        periodStart,
        periodEnd,
        employeeIds: selectedIds,
      });
      toast.success('Run harian dibuat');
      const created = unwrapPayrollEntity<PayrollRun>(res.data);
      const runId = created?.id;
      if (runId) {
        router.push(`/payroll/runs/${runId}`);
      } else {
        router.push('/payroll');
      }
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal membuat run harian';
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const hasActiveFilters = Boolean(searchQuery || departmentFilter);

  return (
    <div className="space-y-6 w-full">
      <div>
        <button
          type="button"
          onClick={() => router.push('/payroll')}
          className="flex items-center gap-1 text-sm text-warm-500 hover:text-warm-700 mb-3"
        >
          <ArrowLeft className="w-4 h-4" /> Kembali ke Payroll
        </button>
        <h1 className="text-xl sm:text-2xl font-bold text-warm-900">Run payroll harian</h1>
        <p className="text-warm-600 mt-1 text-sm">
          Tentukan periode payroll dulu, lalu pilih karyawan yang belum dibayar di rentang tersebut.
        </p>
      </div>

      <div className="flex flex-col-reverse lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem] gap-6 items-start w-full">
        {/* Kiri (desktop): daftar karyawan setelah periode diisi */}
        <Card className="min-h-[24rem] flex flex-col">
          <CardContent className="py-5 flex flex-col flex-1 min-h-0">
            {!periodReady ? (
              <div className="flex flex-1 items-center justify-center py-20 px-6 text-center">
                <p className="text-sm text-warm-500 max-w-md">
                  Isi <span className="font-medium text-warm-700">tanggal mulai</span> dan{' '}
                  <span className="font-medium text-warm-700">tanggal selesai</span> di panel
                  periode untuk menampilkan karyawan yang masih bisa diproses.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-end gap-3 mb-4">
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-warm-700 mb-1">
                      Cari karyawan
                    </label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-warm-400" />
                      <Input
                        className="pl-9"
                        placeholder="Nama, kode, atau departemen…"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="sm:w-52">
                    <label className="block text-sm font-medium text-warm-700 mb-1">
                      Departemen
                    </label>
                    <Select
                      value={departmentFilter}
                      onChange={(e) => setDepartmentFilter(e.target.value)}
                      className="w-full px-3 py-2 border border-warm-300 rounded-lg text-sm"
                    >
                      <option value="">Semua departemen</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <p className="text-sm text-warm-600">
                    {selectedIds.length} dipilih · {workers.length} tersedia
                    {hasActiveFilters ? ' (filter aktif)' : ''}
                  </p>
                  {workers.length > 0 && (
                    <Button type="button" variant="secondary" size="sm" onClick={toggleAllVisible}>
                      {allVisibleSelected ? 'Batalkan pilihan filter' : 'Pilih semua hasil'}
                    </Button>
                  )}
                </div>

                <div className="flex-1 min-h-0">
                  {loadingWorkers ? (
                    <div className="flex justify-center py-16">
                      <Spinner />
                    </div>
                  ) : workers.length === 0 ? (
                    <p className="text-sm text-warm-500 py-16 text-center">
                      {hasActiveFilters
                        ? 'Tidak ada karyawan cocok dengan pencarian atau filter.'
                        : 'Tidak ada karyawan dengan hari absensi belum dibayar di periode ini, atau belum ada tarif harian aktif.'}
                    </p>
                  ) : (
                    <div className="border border-warm-200 rounded-lg overflow-hidden max-h-[min(32rem,calc(100vh-16rem))] overflow-y-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-warm-50 border-b border-warm-200 sticky top-0 z-10">
                          <tr>
                            <th className="w-10 px-3 py-2" />
                            <th className="text-left px-3 py-2 font-medium text-warm-600">
                              Karyawan
                            </th>
                            <th className="text-left px-3 py-2 font-medium text-warm-600 hidden md:table-cell">
                              Departemen
                            </th>
                            <th className="text-right px-3 py-2 font-medium text-warm-600">
                              Tarif/hari
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-warm-100">
                          {workers.map((w) => (
                            <tr key={w.id} className="hover:bg-warm-50">
                              <td className="px-3 py-2 align-middle">
                                <input
                                  type="checkbox"
                                  checked={selectedIds.includes(w.id)}
                                  onChange={() => toggleOne(w.id)}
                                  aria-label={`Pilih ${workerLabel(w)}`}
                                />
                              </td>
                              <td className="px-3 py-2">
                                <p className="font-medium text-warm-900">{workerLabel(w)}</p>
                                <p className="text-xs text-warm-500">{w.employeeCode}</p>
                              </td>
                              <td className="px-3 py-2 text-warm-600 hidden md:table-cell">
                                {w.departmentName || '—'}
                              </td>
                              <td className="px-3 py-2 text-right font-medium text-warm-900 whitespace-nowrap">
                                {formatCurrency(w.dailyRate)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Kanan: periode & aksi (isi dulu) */}
        <Card className="lg:sticky lg:top-6">
          <CardContent className="py-5 space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-warm-900 mb-4">Periode payroll</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-warm-700 mb-1">
                    Tanggal mulai
                  </label>
                  <Input
                    type="date"
                    value={periodStart}
                    onChange={(e) => setPeriodStart(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-warm-700 mb-1">
                    Tanggal selesai
                  </label>
                  <Input
                    type="date"
                    value={periodEnd}
                    min={periodStart}
                    onChange={(e) => setPeriodEnd(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-lg bg-warm-50 border border-warm-200 px-4 py-3 text-sm text-warm-700">
              <p>
                <span className="font-medium text-warm-900">{selectedIds.length}</span> karyawan
                dipilih
              </p>
              {periodReady && (
                <p className="mt-1 text-warm-600">
                  Periode: {formatDailyPayrollPeriod(periodStart, periodEnd)}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <Can permission="payroll:process">
                <Button
                  onClick={handleSubmit}
                  loading={submitting}
                  className="w-full"
                  disabled={!periodReady || selectedIds.length === 0}
                >
                  Simpan draft
                </Button>
              </Can>
              <Button variant="secondary" onClick={() => router.push('/payroll')} className="w-full">
                Batal
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
