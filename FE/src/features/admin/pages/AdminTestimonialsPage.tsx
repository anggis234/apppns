import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { Button } from '@/shared/components/Button';
import { Badge } from '@/shared/components/Badge';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';

export function AdminTestimonialsPage() {
  const queryClient = useQueryClient();
  const [studentName, setStudentName] = useState('');
  const [badge, setBadge] = useState('');
  const [content, setContent] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-testimonials'],
    queryFn: adminApi.listTestimonials,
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
      setStudentName('');
      setBadge('');
      setContent('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.deleteTestimonial(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-testimonials'] }),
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
            data?.map((t) => (
              <div
                key={t.id}
                className="flex items-start justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{t.student_name}</span>
                    <Badge variant="green">{t.achievement_badge}</Badge>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">"{t.content}"</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(t.id)}
                  className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

