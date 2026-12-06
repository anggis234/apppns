import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { Button } from '@/shared/components/Button';
import { Badge } from '@/shared/components/Badge';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';

export function AdminPromoCodesPage() {
  const queryClient = useQueryClient();
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState(20);
  const [maxUsage, setMaxUsage] = useState(100);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-promos'],
    queryFn: adminApi.listPromoCodes,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createPromoCode({
        code: code.toUpperCase(),
        discount_type: discountType,
        discount_value: Number(discountValue),
        max_usage: Number(maxUsage),
        is_active: true,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-promos'] });
      setCode('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.deletePromoCode(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-promos'] }),
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900">Manajemen Kode Promo</h1>
      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="font-bold text-slate-900">Buat Kode Promo</h2>
          <input
            required
            placeholder="Kode (mis. ALFAIZ2026)"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase"
          />
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="percentage">Persentase (%)</option>
            <option value="fixed">Nominal (Rp)</option>
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              min={0}
              value={discountValue}
              onChange={(e) => setDiscountValue(Number(e.target.value))}
              placeholder="Nilai Diskon"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={1}
              value={maxUsage}
              onChange={(e) => setMaxUsage(Number(e.target.value))}
              placeholder="Maks Kuota"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <Button
            type="submit"
            isLoading={createMutation.isPending}
            leftIcon={<Plus className="h-4 w-4" />}
            className="w-full"
          >
            Simpan Promo
          </Button>
        </form>

        <div className="lg:col-span-2">
          {isLoading ? (
            <LoadingSpinner />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-4 py-3">Diskon</th>
                    <th className="px-4 py-3">Pemakaian</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data?.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">{p.code}</td>
                      <td className="px-4 py-3">
                        {p.discount_type === 'percentage'
                          ? `${p.discount_value}%`
                          : `Rp ${p.discount_value}`}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {p.used_count} / {p.max_usage || '∞'}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={p.is_active ? 'green' : 'slate'}>
                          {p.is_active ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(p.id)}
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

