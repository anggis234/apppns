import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { Button } from '@/shared/components/Button';
import { Badge } from '@/shared/components/Badge';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { Pagination } from '@/shared/components/Pagination';
import type { Testimonial } from '@/types/api';

export function AdminTestimonialsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [studentName, setStudentName] = useState('');
  const [badge, setBadge] = useState('');
  const [content, setContent] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-testimonials', page],
    queryFn: () => adminApi.listTestimonials({ page, limit: 20 }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createTestimonial({
        student_name: studentName,
        achievement_badge: badge,
        content,
        is_featured: true,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-testimonials'] });
      queryClient.invalidateQueries({ queryKey: ['public-home'] });
      setStudentName('');
      setBadge('');
      setContent('');
    },
  });

  const toggleFeaturedMutation = useMutation({
    mutationFn: (t: Testimonial) =>
      adminApi.updateTestimonial(t.id, {
        student_name: t.student_name,
        achievement_badge: t.achievement_badge,
        content: t.content,
        avatar_url: t.avatar_url,
        is_featured: !t.is_featured,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-testimonials'] });
      queryClient.invalidateQueries({ queryKey: ['public-home'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.deleteTestimonial(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-testimonials'] });
      queryClient.invalidateQueries({ queryKey: ['public-home'] });
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900">Manajemen Testimoni</h1>
      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="font-bold text-slate-900">Tambah Testimoni</h2>
          <input
            required
            placeholder="Nama Alumni"
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Badge Pencapaian (mis. SKOR SKD 441)"
            value={badge}
            onChange={(e) => setBadge(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            required
            rows={4}
            placeholder="Kutipan testimoni..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <Button
            type="submit"
            isLoading={createMutation.isPending}
            leftIcon={<Plus className="h-4 w-4" />}
            className="w-full"
          >
            Tambah Testimoni
          </Button>
        </form>

        <div className="lg:col-span-2 space-y-3">
          {isLoading ? (
            <LoadingSpinner />
          ) : (
            <>
              {data?.items.map((t) => (
              <div
                key={t.id}
                className="flex items-start justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{t.student_name}</span>
                    <Badge variant="green">{t.achievement_badge}</Badge>
                    <Badge variant={t.is_featured ? 'blue' : 'slate'}>
                      {t.is_featured ? 'Tampil di Beranda' : 'Disembunyikan'}
                    </Badge>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">"{t.content}"</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    title={t.is_featured ? 'Sembunyikan dari beranda' : 'Tampilkan di beranda'}
                    disabled={toggleFeaturedMutation.isPending}
                    onClick={() => toggleFeaturedMutation.mutate(t)}
                    className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                  >
                    {t.is_featured ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(t.id)}
                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
              {data && (
                <Pagination
                  page={data.page}
                  totalPages={data.total_pages}
                  totalItems={data.total_items}
                  itemLabel="testimoni"
                  onPageChange={setPage}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

