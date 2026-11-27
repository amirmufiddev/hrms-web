'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Download, Upload } from 'lucide-react';
import { Button, FormError, Input, Modal, ModalFooter } from '@/components/ui';
import { employeesApi } from '@/lib/api';
import { downloadBlob } from '@/lib/download-blob';

const NIK_PREFIX_REGEX = /^[1-9]\d$/;
const PREFIX_ERROR = 'Prefix NIK harus 2 digit dari 10 sampai 99';

const IMPORT_DATA_COLUMNS = [
  'Nama depan',
  'Nama belakang',
  'NIK KTP',
  'NO TELPON',
  'JENIS KELAMIN',
  'NO REKENING',
  'NAMA BANK',
  'Departemen',
  'Jabatan',
  'Tipe kerja',
  'Email',
  'Tanggal bergabung',
] as const;

type ImportJobState = 'waiting' | 'active' | 'completed' | 'failed';

interface ImportRowError {
  row: number;
  message: string;
  cells?: string[];
}

interface ImportProgress {
  total: number;
  processed: number;
  created: number;
  failed: number;
  errors: ImportRowError[];
}

interface ImportStatus {
  jobId: string;
  state: ImportJobState;
  progress: ImportProgress;
  failedReason?: string;
}

export interface EmployeeImportDialogProps {
  open: boolean;
  jobId: string;
  onClose: () => void;
  onCompleted: () => void;
}

function cellAt(error: ImportRowError, index: number): string {
  return error.cells?.[index] ?? '';
}

export function EmployeeImportDialog({
  open,
  jobId: jobIdProp,
  onClose,
  onCompleted,
}: EmployeeImportDialogProps) {
  const [nikPrefix, setNikPrefix] = useState('');
  const [prefixError, setPrefixError] = useState<string | null>(null);
  const [activeJobId, setActiveJobId] = useState('');
  const [status, setStatus] = useState<ImportStatus | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [downloadingFailed, setDownloadingFailed] = useState(false);
  const completedNotifiedRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const effectiveJobId = activeJobId || jobIdProp;
  const showProgress = Boolean(effectiveJobId);

  useEffect(() => {
    if (!open) {
      setNikPrefix('');
      setPrefixError(null);
      setActiveJobId('');
      setStatus(null);
      setUploading(false);
      setUploadError(null);
      completedNotifiedRef.current = false;
    }
  }, [open]);

  useEffect(() => {
    if (!open || !effectiveJobId) return;

    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | undefined;

    const poll = async () => {
      try {
        const response = await employeesApi.getImportStatus(effectiveJobId);
        if (cancelled) return;
        const data = response.data as ImportStatus;
        setStatus(data);
        setUploadError(null);

        if (data.state === 'completed' || data.state === 'failed') {
          if (intervalId) clearInterval(intervalId);
          if (data.state === 'completed' && !completedNotifiedRef.current) {
            completedNotifiedRef.current = true;
            onCompleted();
          }
        }
      } catch {
        if (!cancelled) {
          setUploadError('Gagal memuat status impor');
        }
      }
    };

    void poll();
    intervalId = setInterval(() => {
      void poll();
    }, 1000);

    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
    };
  }, [open, effectiveJobId, onCompleted]);

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      const response = await employeesApi.downloadImportTemplate();
      downloadBlob(response.data as Blob, 'template-import-karyawan.xlsx');
    } catch {
      setUploadError('Gagal mengunduh template');
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleDownloadFailedRows = async () => {
    if (!effectiveJobId) return;
    setDownloadingFailed(true);
    try {
      const response = await employeesApi.downloadImportFailedRows(effectiveJobId);
      downloadBlob(response.data as Blob, `import-gagal-${effectiveJobId}.xlsx`);
    } catch {
      setUploadError('Gagal mengunduh baris gagal');
    } finally {
      setDownloadingFailed(false);
    }
  };

  const validateAndUpload = useCallback(
    async (file: File) => {
      if (!NIK_PREFIX_REGEX.test(nikPrefix)) {
        setPrefixError(PREFIX_ERROR);
        return;
      }
      setPrefixError(null);
      setUploadError(null);
      setUploading(true);
      try {
        const response = await employeesApi.enqueueImport(file, nikPrefix);
        setActiveJobId(response.data.jobId);
      } catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 409) {
          const body = error.response.data as { jobId?: string };
          if (body?.jobId) {
            setActiveJobId(body.jobId);
            return;
          }
        }
        setUploadError('Gagal mengunggah file impor');
      } finally {
        setUploading(false);
      }
    },
    [nikPrefix],
  );

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setUploadError('File harus berformat .xlsx');
      return;
    }
    void validateAndUpload(file);
  };

  const progress = status?.progress;
  const progressPercent =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.processed / progress.total) * 100))
      : 0;
  const failedRows = progress?.errors ?? [];
  const jobFinished =
    status?.state === 'completed' || status?.state === 'failed';

  return (
    <Modal isOpen={open} onClose={onClose} title="Impor karyawan" size="2xl">
      {showProgress ? (
        <div className="space-y-4">
          <div>
            <div className="flex justify-between text-sm text-warm-600 mb-1">
              <span>Progress</span>
              <span>
                {progress?.processed ?? 0} / {progress?.total ?? 0}
              </span>
            </div>
            <div className="h-2 bg-warm-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-primary-500 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span className="text-green-700 font-medium">{progress?.created ?? 0} berhasil</span>
            <span className="text-red-600 font-medium">{progress?.failed ?? 0} gagal</span>
            {jobFinished && failedRows.length > 0 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleDownloadFailedRows()}
                disabled={downloadingFailed}
              >
                <Download className="h-4 w-4 mr-2" />
                {downloadingFailed ? 'Mengunduh…' : 'Unduh baris gagal'}
              </Button>
            ) : null}
          </div>
          {uploadError ? <FormError message={uploadError} /> : null}
          {status?.state === 'failed' && status.failedReason ? (
            <p className="text-sm text-red-600">{status.failedReason}</p>
          ) : null}
          {failedRows.length > 0 ? (
            <div className="border border-warm-200 rounded-lg overflow-hidden">
              <div className="max-h-72 overflow-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-warm-50 sticky top-0 z-10">
                    <tr>
                      <th className="px-2 py-2 text-left font-medium text-warm-700 whitespace-nowrap">
                        Baris
                      </th>
                      {IMPORT_DATA_COLUMNS.map((col) => (
                        <th
                          key={col}
                          className="px-2 py-2 text-left font-medium text-warm-700 whitespace-nowrap"
                        >
                          {col}
                        </th>
                      ))}
                      <th className="px-2 py-2 text-left font-medium text-red-700 whitespace-nowrap min-w-[12rem]">
                        Alasan
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-warm-100">
                    {failedRows.map((err) => (
                      <tr key={`${err.row}-${err.message}`} className="hover:bg-warm-50/80">
                        <td className="px-2 py-2 text-warm-800 whitespace-nowrap">{err.row}</td>
                        {IMPORT_DATA_COLUMNS.map((col, index) => (
                          <td
                            key={`${err.row}-${col}`}
                            className="px-2 py-2 text-warm-700 max-w-[10rem] truncate"
                            title={cellAt(err, index)}
                          >
                            {cellAt(err, index)}
                          </td>
                        ))}
                        <td className="px-2 py-2 text-red-700 align-top">{err.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-warm-600">
            Unduh template, isi data karyawan, lalu unggah file Excel (.xlsx).
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleDownloadTemplate()}
            disabled={downloadingTemplate}
          >
            <Download className="h-4 w-4 mr-2" />
            Unduh template
          </Button>
          <div>
            <label className="block text-sm font-medium text-warm-700 mb-1">Prefix NIK (10–99)</label>
            <Input
              value={nikPrefix}
              onChange={(e) => {
                setNikPrefix(e.target.value);
                setPrefixError(null);
              }}
              placeholder="Contoh: 10"
              maxLength={2}
            />
            {prefixError ? <FormError message={prefixError} /> : null}
          </div>
          <div>
            <label className="block text-sm font-medium text-warm-700 mb-1">File Excel</label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="block w-full text-sm text-warm-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-warm-100 file:text-warm-800 hover:file:bg-warm-200"
              onChange={handleFileChange}
              disabled={uploading}
            />
          </div>
          {uploadError ? <FormError message={uploadError} /> : null}
        </div>
      )}
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Tutup
        </Button>
        {!showProgress ? (
          <Button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            <Upload className="h-4 w-4 mr-2" />
            {uploading ? 'Mengunggah…' : 'Pilih file'}
          </Button>
        ) : null}
      </ModalFooter>
    </Modal>
  );
}
