import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import type { EnrollmentStatus } from '@/types/api';
import { Badge } from '@/shared/components/Badge';
import { Button } from '@/shared/components/Button';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { ErrorState } from '@/shared/components/ErrorState';
import { formatDateTime } from '@/shared/utils/formatters';

export function AdminEnrollmentsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-enrollments', page, statusFilter],
    queryFn: () =>
      adminApi.listEnrollments({
        page,
        limit: 20,
        status: statusFilter || undefined,
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: EnrollmentStatus }) =>
      adminApi.updateEnrollmentStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-enrollments'] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Data Pendaftar Paket</h1>
          <p className="text-sm text-slate-500">Pantau dan kelola status akses peserta</p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium"
        >
          <option value="">Semua Status</option>
          <option value="active">Active</option>
          <option value="expired">Expired</option>
          <option value="revoked">Revoked</option>
        </select>
      </div>

      {isLoading && <LoadingSpinner />}
      {isError && <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />}

      {data && (
        <>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Peserta</th>
                    <th className="px-4 py-3">Paket</th>
                    <th className="px-4 py-3">Riwayat Nilai & Pembahasan</th>
                    <th className="px-4 py-3">Tanggal Daftar</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Ubah Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((item) => {
                    const completedAttempts = (item.exam_attempts || []).filter(
                      (a) => a.status === 'completed'
                    );
                    return (
                    <tr key={item.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">
                          {item.user?.full_name || `User #${item.user_id}`}
                        </p>
                        <p className="text-xs text-slate-500">{item.user?.email}</p>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-700">
                        {item.package?.title || `Paket #${item.package_id}`}
                      </td>
                      <td className="px-4 py-3">
                        {completedAttempts.length === 0 ? (
                          <span className="text-xs text-slate-400">Belum selesai</span>
                        ) : (
                          <div className="flex flex-col gap-1.5">
                            {completedAttempts.map((att, idx) => (
                              <div key={att.id} className="flex items-center gap-2 text-xs">
                                <span className="font-semibold text-slate-700">
                                  #{completedAttempts.length - idx}:{' '}
                                  <strong className="text-blue-700">{att.total_score}</strong>
                                </span>
                                <Link
                                  to={`/admin/ujian/${att.id}/hasil`}
                                  className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-0.5 font-semibold text-blue-700 hover:bg-blue-100"
                                >
                                  <Eye className="h-3 w-3" /> Lihat Salah
                                </Link>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatDateTime(item.enrolled_at)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            item.status === 'active'
                              ? 'green'
                              : item.status === 'expired'
                                ? 'amber'
                                : 'red'
                          }
                        >
                          {item.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <select
                          value={item.status}
                          onChange={(e) =>
                            statusMutation.mutate({
                              id: item.id,
                              status: e.target.value as EnrollmentStatus,
                            })
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold"
                        >
                          <option value="active">active</option>
                          <option value="expired">expired</option>
                          <option value="revoked">revoked</option>
                        </select>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {data.total_pages > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Halaman {data.page} dari {data.total_pages} ({data.total_items} pendaftar)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

