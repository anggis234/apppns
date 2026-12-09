import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, ShieldCheck, UserCheck, UserX } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { useAuthStore } from '@/shared/store/useAuthStore';
import { Badge } from '@/shared/components/Badge';
import { Button } from '@/shared/components/Button';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { ErrorState } from '@/shared/components/ErrorState';
import { Pagination } from '@/shared/components/Pagination';
import { formatDateTime } from '@/shared/utils/formatters';

export function AdminUsersPage() {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);

  const [page, setPage] = useState(1);
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-users', page, roleFilter, statusFilter, search],
    queryFn: () =>
      adminApi.listUsers({
        page,
        limit: 20,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        search: search.trim() || undefined,
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) =>
      adminApi.updateUserStatus(id, is_active),
    onSuccess: () => {
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-users-count'] });
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Gagal mengubah status user.');
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-extrabold text-slate-900">Manajemen User</h1>
            {data && (
              <Badge variant="blue">{data.total_items.toLocaleString('id-ID')} Terdaftar</Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Pantau pengguna terdaftar dan aktifkan atau nonaktifkan akses akun
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama atau email..."
              className="w-56 rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
          >
            <option value="">Semua Role</option>
            <option value="participant">Participant</option>
            <option value="admin">Admin</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
          >
            <option value="">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </select>
        </div>
      </div>

      {actionError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      )}

      {isLoading && <LoadingSpinner label="Memuat data user..." />}
      {isError && <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />}

      {data && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Nama</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Kapan Join</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                      Tidak ada user yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  data.items.map((u) => {
                    const isSelf = currentUser?.id === u.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-bold text-slate-900">
                          <div className="flex items-center gap-2">
                            <span>{u.full_name}</span>
                            {isSelf && <Badge variant="slate">Anda</Badge>}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{u.email}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-500">
                          {formatDateTime(u.created_at)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={u.role === 'admin' ? 'purple' : 'blue'}>
                            {u.role === 'admin' ? (
                              <span className="inline-flex items-center gap-1">
                                <ShieldCheck className="h-3 w-3" /> admin
                              </span>
                            ) : (
                              'participant'
                            )}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={u.is_active ? 'green' : 'red'}>
                            {u.is_active ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {u.is_active ? (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={isSelf || statusMutation.isPending}
                              onClick={() => statusMutation.mutate({ id: u.id, is_active: false })}
                              leftIcon={<UserX className="h-3.5 w-3.5 text-red-600" />}
                            >
                              Nonaktifkan
                            </Button>
                          ) : (
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={statusMutation.isPending}
                              onClick={() => statusMutation.mutate({ id: u.id, is_active: true })}
                              leftIcon={<UserCheck className="h-3.5 w-3.5" />}
                            >
                              Aktifkan
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 px-4 pb-4">
            <Pagination
              page={data.page}
              totalPages={data.total_pages}
              totalItems={data.total_items}
              itemLabel="user"
              onPageChange={setPage}
            />
          </div>
        </div>
      )}
    </div>
  );
}
