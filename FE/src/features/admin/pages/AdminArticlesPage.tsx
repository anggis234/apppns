import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import type { Announcement } from '@/types/api';
import { Button } from '@/shared/components/Button';
import { Badge } from '@/shared/components/Badge';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { formatDate } from '@/shared/utils/formatters';

export function AdminArticlesPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [title, setTitle] = useState('');
  const [tag, setTag] = useState('CPNS');
  const [status, setStatus] = useState<'draft' | 'published'>('published');
  const [content, setContent] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-articles'],
    queryFn: adminApi.listArticles,
  });

  const resetForm = () => {
    setEditing(null);
    setTitle('');
    setTag('CPNS');
    setStatus('published');
    setContent('');
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      editing
        ? adminApi.updateArticle(editing.id, { title, tag, status, content })
        : adminApi.createArticle({ title, tag, status, content }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-articles'] });
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.deleteArticle(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-articles'] }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Artikel & Pengumuman</h1>
        <p className="text-sm text-slate-500">Publikasikan informasi jadwal seleksi dan tips ujian</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="font-bold text-slate-900">
            {editing ? 'Edit Artikel' : 'Buat Artikel Baru'}
          </h2>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Judul *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Tag</label>
              <input
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Konten *</label>
            <textarea
              required
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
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
              {editing ? 'Simpan' : 'Publikasikan'}
            </Button>
            {editing && (
              <Button type="button" variant="outline" onClick={resetForm}>
                Batal
              </Button>
            )}
          </div>
        </form>

        <div className="lg:col-span-2">
          {isLoading ? (
            <LoadingSpinner />
          ) : (
            <div className="space-y-3">
              {data?.map((a) => (
                <div
                  key={a.id}
                  className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div>
                    <div className="mb-2 flex items-center gap-2">
                      <Badge variant="blue">{a.tag || 'Info'}</Badge>
                      <Badge variant={a.status === 'published' ? 'green' : 'amber'}>
                        {a.status}
                      </Badge>
                      <span className="text-xs text-slate-400">{formatDate(a.created_at)}</span>
                    </div>
                    <h3 className="font-bold text-slate-900">{a.title}</h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">{a.content}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(a);
                        setTitle(a.title);
                        setTag(a.tag);
                        setStatus(a.status);
                        setContent(a.content);
                      }}
                      className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => confirm('Hapus artikel ini?') && deleteMutation.mutate(a.id)}
                      className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

