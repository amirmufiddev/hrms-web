import { render, screen } from '@testing-library/react';
import { employeesApi } from '@/lib/api';
import { EmployeeImportDialog } from './EmployeeImportDialog';

jest.mock('@/lib/api', () => ({
  employeesApi: {
    getImportStatus: jest.fn(),
  },
}));

const getImportStatus = employeesApi.getImportStatus as jest.Mock;

const activeStatus = {
  data: {
    jobId: 'job-1',
    state: 'active',
    progress: {
      total: 10,
      processed: 4,
      created: 3,
      failed: 1,
      errors: [
        {
          row: 5,
          message: 'Departemen tidak ditemukan',
          cells: [
            'Budi',
            'Santoso',
            '',
            '',
            '',
            '',
            '',
            'Unknown',
            'DAILY_WORKER',
            '',
            '',
            '2026-01-01',
          ],
        },
      ],
    },
  },
};

describe('EmployeeImportDialog', () => {
  beforeEach(() => {
    getImportStatus.mockResolvedValue(activeStatus);
  });

  it('shows progress counts from the job status', async () => {
    render(
      <EmployeeImportDialog open jobId="job-1" onClose={jest.fn()} onCompleted={jest.fn()} />,
    );

    expect(await screen.findByText('3 berhasil')).toBeInTheDocument();
    expect(screen.getByText('1 gagal')).toBeInTheDocument();
    expect(screen.getByText('Departemen tidak ditemukan')).toBeInTheDocument();
    expect(screen.getByText('Budi')).toBeInTheDocument();
    expect(screen.getByText('Unknown')).toBeInTheDocument();
    for (const header of [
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
    ]) {
      expect(screen.getByRole('columnheader', { name: header })).toBeInTheDocument();
    }
  });

  it('shows the job failure reason', async () => {
    getImportStatus.mockResolvedValue({
      data: {
        jobId: 'job-1',
        state: 'failed',
        failedReason: 'Header sheet Data tidak sesuai template',
        progress: { total: 0, processed: 0, created: 0, failed: 0, errors: [] },
      },
    });

    render(
      <EmployeeImportDialog open jobId="job-1" onClose={jest.fn()} onCompleted={jest.fn()} />,
    );

    expect(
      await screen.findByText('Header sheet Data tidak sesuai template'),
    ).toBeInTheDocument();
  });

  it('shows a poll error while progress is open', async () => {
    getImportStatus.mockRejectedValue(new Error('network'));

    render(
      <EmployeeImportDialog open jobId="job-1" onClose={jest.fn()} onCompleted={jest.fn()} />,
    );

    expect(await screen.findByText('Gagal memuat status impor')).toBeInTheDocument();
  });
});
