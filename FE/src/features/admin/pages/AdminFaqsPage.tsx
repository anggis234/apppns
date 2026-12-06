import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { Button } from '@/shared/components/Button';
import { Badge } from '@/shared/components/Badge';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';

export function AdminFaqsPage() {
  const queryClient = useQueryClient();
  const [category, setCategory] = useState('Tryout');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-faqs'],
    queryFn: adminApi.listFaqs,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createFaq({ category, question, answer, sort_order: (data?.length ?? 0) + 1 }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-faqs'] });
      setQuestion('');
      setAnswer('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.deleteFaq(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-faqs'] }),
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900">Manajemen FAQ</h1>
      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="font-bold text-slate-900">Tambah FAQ</h2>
          <input
            required
            placeholder="Kategori (Tryout / Layanan & Akun)"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Pertanyaan"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            required
            rows={4}
            placeholder="Jawaban"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <Button
            type="submit"
            isLoading={createMutation.isPending}
            leftIcon={<Plus className="h-4 w-4" />}
            className="w-full"
          >
            Tambah FAQ
          </Button>
        </form>

        <div className="lg:col-span-2 space-y-3">
          {isLoading ? (
            <LoadingSpinner />
          ) : (
            data?.map((faq) => (
              <div
                key={faq.id}
                className="flex items-start justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <Badge variant="blue">{faq.category}</Badge>
                  <h3 className="mt-2 font-bold text-slate-900">{faq.question}</h3>
                  <p className="mt-1 text-sm text-slate-600">{faq.answer}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(faq.id)}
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

