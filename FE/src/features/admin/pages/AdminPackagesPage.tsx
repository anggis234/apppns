import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, FileQuestion, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import type { PackageStatus, PackageType, ScoringType, TryoutPackage } from '@/types/api';
import { Button } from '@/shared/components/Button';
import { Badge } from '@/shared/components/Badge';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { ErrorState } from '@/shared/components/ErrorState';
import { Pagination } from '@/shared/components/Pagination';
import { formatRupiah } from '@/shared/utils/formatters';

export function AdminPackagesPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<TryoutPackage | null>(null);
  const [categoryId, setCategoryId] = useState<number>(0);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [packageType, setPackageType] = useState<PackageType>('single');
  const [scoringType, setScoringType] = useState<ScoringType>('skd_cpns');
  const [totalQuestions, setTotalQuestions] = useState(100);
  const [durationMinutes, setDurationMinutes] = useState(100);
  const [isRetakeAllowed, setIsRetakeAllowed] = useState(true);
  const [isFree, setIsFree] = useState(true);
  const [originalPrice, setOriginalPrice] = useState(0);
  const [status, setStatus] = useState<PackageStatus>('published');
  const [formError, setFormError] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ['admin-categories'],
    queryFn: adminApi.listCategories,
  });

  const packagesQuery = useQuery({
    queryKey: ['admin-packages', page],
    queryFn: () => adminApi.listPackages({ page, limit: 20 }),
  });

  const resetForm = () => {
    setShowForm(false);
    setEditing(null);
    setTitle('');
    setDescription('');
    setPackageType('single');
    setScoringType('skd_cpns');
    setTotalQuestions(100);
    setDurationMinutes(100);
    setIsRetakeAllowed(true);
    setIsFree(true);
    setOriginalPrice(0);
    setStatus('published');
    setFormError(null);
  };

  const openCreate = () => {
    resetForm();
    setCategoryId(categoriesQuery.data?.[0]?.id || 1);
    setShowForm(true);
  };

  const openEdit = (pkg: TryoutPackage) => {
    setEditing(pkg);
    setCategoryId(pkg.category_id);
    setTitle(pkg.title);
    setDescription(pkg.description || '');
    setPackageType(pkg.package_type);
    setScoringType(pkg.scoring_type);
    setTotalQuestions(pkg.total_questions);
    setDurationMinutes(pkg.duration_minutes);
    setIsRetakeAllowed(pkg.is_retake_allowed);
    setIsFree(pkg.is_free);
    setOriginalPrice(pkg.original_price);
    setStatus(pkg.status);
    setShowForm(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        category_id: Number(categoryId),
        title,
        description,
        package_type: packageType,
        scoring_type: scoringType,
        total_questions: Number(totalQuestions),
        duration_minutes: Number(durationMinutes),
        is_retake_allowed: isRetakeAllowed,
        is_free: isFree,
        original_price: isFree ? 0 : Number(originalPrice),
        status,
      };
      return editing
        ? adminApi.updatePackage(editing.id, payload)
        : adminApi.createPackage(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-packages'] });
      resetForm();
    },
    onError: (err: Error) => setFormError(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.deletePackage(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-packages'] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Paket Tryout & Bank Soal</h1>
          <p className="text-sm text-slate-500">Buat paket tryout dan kelola daftar soalnya</p>
        </div>
        <Button onClick={openCreate} leftIcon={<Plus className="h-4 w-4" />}>
          Buat Paket Baru
        </Button>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
        >
          <h2 className="text-lg font-bold text-slate-900">
            {editing ? `Edit Paket: ${editing.title}` : 'Tambah Paket Tryout'}
          </h2>
          {formError && (
            <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{formError}</div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Kategori *</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {categoriesQuery.data?.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Judul Paket *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="TO SKD CPNS 2026 - Part 1"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Deskripsi</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Penilaian</label>
              <select
                value={scoringType}
                onChange={(e) => setScoringType(e.target.value as ScoringType)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="skd_cpns">SKD CPNS</option>
                <option value="irt_snbt">IRT SNBT</option>
                <option value="standard">Standar</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Jumlah Soal</label>
              <input
                type="number"
                min={1}
                value={totalQuestions}
                onChange={(e) => setTotalQuestions(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Durasi (Menit)</label>
              <input
                type="number"
                min={1}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PackageStatus)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-2 text-sm">
            <label className="inline-flex items-center gap-2 font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isFree}
                onChange={(e) => setIsFree(e.target.checked)}
                className="rounded"
              />
              Paket Gratis
            </label>
            <label className="inline-flex items-center gap-2 font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isRetakeAllowed}
                onChange={(e) => setIsRetakeAllowed(e.target.checked)}
                className="rounded"
              />
              Izinkan Kerjakan Ulang
            </label>
            {!isFree && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">Harga (Rp):</span>
                <input
                  type="number"
                  min={0}
                  value={originalPrice}
                  onChange={(e) => setOriginalPrice(Number(e.target.value))}
                  className="w-36 rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={resetForm}>
              Batal
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending}>
              {editing ? 'Simpan Perubahan' : 'Buat Paket'}
            </Button>
          </div>
        </form>
      )}

      {packagesQuery.isLoading && <LoadingSpinner />}
      {packagesQuery.isError && (
        <ErrorState
          message={(packagesQuery.error as Error)?.message}
          onRetry={() => packagesQuery.refetch()}
        />
      )}

      {packagesQuery.data && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Judul Paket</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Soal / Durasi</th>
                  <th className="px-4 py-3">Harga</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {packagesQuery.data.items.map((pkg) => (
                  <tr key={pkg.id}>
                    <td className="px-4 py-3 font-bold text-slate-900">{pkg.title}</td>
                    <td className="px-4 py-3">
                      <Badge variant="blue">{pkg.category?.name || `#${pkg.category_id}`}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {pkg.total_questions} soal • {pkg.duration_minutes} mnt
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      {pkg.is_free ? 'Gratis' : formatRupiah(pkg.original_price)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          pkg.status === 'published'
                            ? 'green'
                            : pkg.status === 'draft'
                              ? 'amber'
                              : 'slate'
                        }
                      >
                        {pkg.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                      <Link
                        to={`/admin/paket/${pkg.id}/soal`}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        <FileQuestion className="h-3.5 w-3.5" /> Soal
                      </Link>
                      <button
                        type="button"
                        onClick={() => openEdit(pkg)}
                        className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Hapus paket "${pkg.title}"?`)) {
                            deleteMutation.mutate(pkg.id);
                          }
                        }}
                        className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 px-4 pb-4">
            <Pagination
              page={packagesQuery.data.page}
              totalPages={packagesQuery.data.total_pages}
              totalItems={packagesQuery.data.total_items}
              itemLabel="paket"
              onPageChange={setPage}
            />
          </div>
        </div>
      )}
    </div>
  );
}

