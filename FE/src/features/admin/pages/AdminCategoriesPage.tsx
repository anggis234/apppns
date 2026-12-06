import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import type { ExamCategory } from '@/types/api';
import { Button } from '@/shared/components/Button';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { ErrorState } from '@/shared/components/ErrorState';

export function AdminCategoriesPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<ExamCategory | null>(null);
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: adminApi.listCategories,
  });

  const resetForm = () => {
    setEditing(null);
    setName('');
    setTagline('');
    setDescription('');
    setSortOrder(0);
    setFormError(null);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = { name, tagline, description, sort_order: Number(sortOrder) };
      return editing
        ? adminApi.updateCategory(editing.id, payload)
        : adminApi.createCategory(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
      resetForm();
    },
    onError: (err: Error) => setFormError(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.deleteCategory(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-categories'] }),
  });

  const startEdit = (cat: ExamCategory) => {
    setEditing(cat);
    setName(cat.name);
    setTagline(cat.tagline || '');
    setDescription(cat.description || '');
    setSortOrder(cat.sort_order);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Manajemen Kategori Ujian</h1>
        <p className="text-sm text-slate-500">Kelola kategori seperti SKD, SNBT, PPPK, BUMN, Mandiri</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 h-fit"
        >
          <h2 className="font-bold text-slate-900">
            {editing ? `Edit Kategori: ${editing.name}` : 'Tambah Kategori Baru'}
          </h2>
          {formError && (
            <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{formError}</div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Nama Kategori *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: SKD"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Tagline</label>
            <input
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="Ayo taklukkan Ujian SKD"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Deskripsi</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Urutan</label>
            <input
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="submit"
              isLoading={saveMutation.isPending}
              leftIcon={<Plus className="h-4 w-4" />}
              className="flex-1"
            >
              {editing ? 'Simpan' : 'Tambah'}
            </Button>
            {editing && (
              <Button type="button" variant="outline" onClick={resetForm}>
                Batal
              </Button>
            )}
          </div>
        </form>

        <div className="lg:col-span-2">
          {isLoading && <LoadingSpinner />}
          {isError && <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />}
          {data && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Urutan</th>
                    <th className="px-4 py-3">Nama</th>
                    <th className="px-4 py-3">Tagline</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.map((cat) => (
                    <tr key={cat.id}>
                      <td className="px-4 py-3 font-mono text-xs">{cat.sort_order}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">{cat.name}</td>
                      <td className="px-4 py-3 text-slate-600">{cat.tagline || '-'}</td>
                      <td className="px-4 py-3 text-right space-x-1">
                        <button
                          type="button"
                          onClick={() => startEdit(cat)}
                          className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Hapus kategori ${cat.name}?`)) {
                              deleteMutation.mutate(cat.id);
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
          )}
        </div>
      </div>
    </div>
  );
}

