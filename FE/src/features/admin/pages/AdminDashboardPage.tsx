import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BookOpenCheck, FileText, FolderKanban, PieChart as PieIcon, UserCog, Users, Wallet } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import type { Enrollment } from '@/types/api';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { PieChart, type PieSlice } from '@/shared/components/PieChart';
import { formatRupiah } from '@/shared/utils/formatters';

type EnrollGroupBy = 'category' | 'package' | 'status';
type RevenueGroupBy = 'category' | 'package' | 'payment_method';
type DateRangeFilter = 'all' | '7d' | '30d' | 'month';

function isWithinDateRange(dateStr: string, range: DateRangeFilter): boolean {
  if (range === 'all') return true;
  const date = new Date(dateStr);
  const now = new Date();
  if (range === '7d') {
    return now.getTime() - date.getTime() <= 7 * 24 * 60 * 60 * 1000;
  }
  if (range === '30d') {
    return now.getTime() - date.getTime() <= 30 * 24 * 60 * 60 * 1000;
  }
  return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
}

async function fetchAllEnrollments(): Promise<Enrollment[]> {
  const first = await adminApi.listEnrollments({ page: 1, limit: 100 });
  const all = [...first.items];
  for (let p = 2; p <= first.total_pages; p++) {
    const next = await adminApi.listEnrollments({ page: p, limit: 100 });
    all.push(...next.items);
  }
  return all;
}

export function AdminDashboardPage() {
  // Filters for Enrollment Pie Chart
  const [enrollGroupBy, setEnrollGroupBy] = useState<EnrollGroupBy>('category');
  const [enrollStatusFilter, setEnrollStatusFilter] = useState<string>('all');
  const [enrollDateRange, setEnrollDateRange] = useState<DateRangeFilter>('all');

  // Filters for Revenue Pie Chart
  const [revenueGroupBy, setRevenueGroupBy] = useState<RevenueGroupBy>('category');
  const [revenueCategoryFilter, setRevenueCategoryFilter] = useState<string>('all');
  const [revenueDateRange, setRevenueDateRange] = useState<DateRangeFilter>('all');

  const categories = useQuery({ queryKey: ['admin-categories'], queryFn: adminApi.listCategories });
  const packages = useQuery({
    queryKey: ['admin-packages-count'],
    queryFn: () => adminApi.listPackages({ page: 1, limit: 1 }),
  });
  const articles = useQuery({
    queryKey: ['admin-articles-count'],
    queryFn: () => adminApi.listArticles({ page: 1, limit: 1 }),
  });
  const users = useQuery({
    queryKey: ['admin-users-count'],
    queryFn: () => adminApi.listUsers({ page: 1, limit: 1 }),
  });
  const enrollments = useQuery({
    queryKey: ['admin-enrollments-all'],
    queryFn: fetchAllEnrollments,
  });

  const isLoading =
    categories.isLoading ||
    packages.isLoading ||
    articles.isLoading ||
    users.isLoading ||
    enrollments.isLoading;

  const enrollmentList = enrollments.data ?? [];

  // Compute Enrollment Pie Slices
  const enrollSlices: PieSlice[] = useMemo(() => {
    const filtered = enrollmentList.filter((e) => {
      if (enrollStatusFilter !== 'all' && e.status !== enrollStatusFilter) return false;
      if (!isWithinDateRange(e.enrolled_at, enrollDateRange)) return false;
      return true;
    });

    const map = new Map<string, number>();
    for (const item of filtered) {
      let key = 'Lainnya';
      if (enrollGroupBy === 'category') {
        key = item.package?.category?.name || 'Tanpa Kategori';
      } else if (enrollGroupBy === 'package') {
        key = item.package?.title || `Paket #${item.package_id}`;
      } else {
        key =
          item.status === 'active'
            ? 'Aktif'
            : item.status === 'expired'
              ? 'Kedaluwarsa'
              : 'Dicabut';
      }
      map.set(key, (map.get(key) ?? 0) + 1);
    }

    return Array.from(map.entries())
      .map(([label, value]) => ({ id: label, label, value }))
      .sort((a, b) => b.value - a.value);
  }, [enrollmentList, enrollGroupBy, enrollStatusFilter, enrollDateRange]);

  // Compute Revenue Pie Slices & Total Revenue
  const { revenueSlices, totalRevenue, paidCount } = useMemo(() => {
    const filtered = enrollmentList.filter((e) => {
      if (!isWithinDateRange(e.enrolled_at, revenueDateRange)) return false;
      if (
        revenueCategoryFilter !== 'all' &&
        String(e.package?.category_id) !== revenueCategoryFilter
      ) {
        return false;
      }
      return true;
    });

    let sumRevenue = 0;
    let paid = 0;
    const map = new Map<string, number>();

    for (const item of filtered) {
      const txn = item.transaction;
      if (txn && txn.status === 'paid') {
        paid++;
      }
      const amount = txn && txn.status === 'paid' ? Number(txn.amount || 0) : 0;
      sumRevenue += amount;

      let key = 'Lainnya';
      if (revenueGroupBy === 'category') {
        key = item.package?.category?.name || 'Tanpa Kategori';
      } else if (revenueGroupBy === 'package') {
        key = item.package?.title || `Paket #${item.package_id}`;
      } else {
        key = txn?.payment_method ? txn.payment_method.toUpperCase() : 'FREE_CLAIM';
      }
      map.set(key, (map.get(key) ?? 0) + amount);
    }

    const slices = Array.from(map.entries())
      .map(([label, value]) => ({ id: label, label, value }))
      .sort((a, b) => b.value - a.value);

    return { revenueSlices: slices, totalRevenue: sumRevenue, paidCount: paid };
  }, [enrollmentList, revenueGroupBy, revenueCategoryFilter, revenueDateRange]);

  const stats = [
    {
      label: 'Kategori Ujian',
      value: categories.data?.length ?? 0,
      to: '/admin/kategori',
      icon: FolderKanban,
      color: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Paket Tryout',
      value: packages.data?.total_items ?? 0,
      to: '/admin/paket',
      icon: BookOpenCheck,
      color: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Total Pendaftar',
      value: enrollmentList.length,
      to: '/admin/pendaftar',
      icon: Users,
      color: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'User Terdaftar',
      value: users.data?.total_items ?? 0,
      to: '/admin/users',
      icon: UserCog,
      color: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Artikel & Info',
      value: articles.data?.total_items ?? 0,
      to: '/admin/artikel',
      icon: FileText,
      color: 'bg-purple-50 text-purple-600',
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">Dashboard Admin</h1>
        <p className="mt-1 text-xs text-slate-500 sm:text-sm">
          Ringkasan data platform Jadi Negri, statistik pendaftar, dan pendapatan
        </p>
      </div>

      {isLoading ? (
        <LoadingSpinner label="Memuat statistik..." />
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-5">
            {stats.map((s) => {
              const Icon = s.icon;
              return (
                <Link
                  key={s.label}
                  to={s.to}
                  className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-300 hover:shadow-md sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-slate-500 sm:text-sm">
                      {s.label}
                    </span>
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10 ${s.color}`}
                    >
                      <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                    </div>
                  </div>
                  <p className="mt-2.5 text-2xl font-extrabold text-slate-900 sm:mt-3 sm:text-3xl">
                    {s.value}
                  </p>
                </Link>
              );
            })}
          </div>

          {/* Pie Charts Grid */}
          <div className="grid gap-5 sm:gap-6 xl:grid-cols-2">
            {/* Pie Chart 1: Enrollment */}
            <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-6">
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <PieIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Peserta Terdaftar (Enroll)</h2>
                    <p className="text-xs text-slate-500">
                      Distribusi jumlah pendaftar berdasarkan filter
                    </p>
                  </div>
                </div>
              </div>

              {/* Filters */}
              <div className="mb-6 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <select
                  value={enrollGroupBy}
                  onChange={(e) => setEnrollGroupBy(e.target.value as EnrollGroupBy)}
                  aria-label="Kelompokkan pendaftar"
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  <option value="category">Group: Kategori Ujian</option>
                  <option value="package">Group: Paket Tryout</option>
                  <option value="status">Group: Status Akses</option>
                </select>

                <select
                  value={enrollStatusFilter}
                  onChange={(e) => setEnrollStatusFilter(e.target.value)}
                  aria-label="Filter status pendaftar"
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  <option value="all">Status: Semua</option>
                  <option value="active">Status: Aktif</option>
                  <option value="expired">Status: Kedaluwarsa</option>
                  <option value="revoked">Status: Dicabut</option>
                </select>

                <select
                  value={enrollDateRange}
                  onChange={(e) => setEnrollDateRange(e.target.value as DateRangeFilter)}
                  aria-label="Filter periode pendaftar"
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  <option value="all">Periode: Semua Waktu</option>
                  <option value="7d">7 Hari Terakhir</option>
                  <option value="30d">30 Hari Terakhir</option>
                  <option value="month">Bulan Ini</option>
                </select>
              </div>

              <PieChart
                slices={enrollSlices}
                totalLabel="Total Enroll"
                formatValue={(v) => `${v.toLocaleString('id-ID')} Org`}
                emptyMessage="Belum ada peserta yang terdaftar sesuai filter."
              />
            </div>

            {/* Pie Chart 2: Total Pendapatan */}
            <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-6">
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <Wallet className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Total Pendapatan</h2>
                    <p className="text-xs text-slate-500">
                      Total: <span className="font-bold text-emerald-700">{formatRupiah(totalRevenue)}</span> ({paidCount} transaksi lunas)
                    </p>
                  </div>
                </div>
              </div>

              {/* Filters */}
              <div className="mb-6 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <select
                  value={revenueGroupBy}
                  onChange={(e) => setRevenueGroupBy(e.target.value as RevenueGroupBy)}
                  aria-label="Kelompokkan pendapatan"
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  <option value="category">Group: Kategori Ujian</option>
                  <option value="package">Group: Paket Tryout</option>
                  <option value="payment_method">Group: Metode Bayar</option>
                </select>

                <select
                  value={revenueCategoryFilter}
                  onChange={(e) => setRevenueCategoryFilter(e.target.value)}
                  aria-label="Filter kategori pendapatan"
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  <option value="all">Kategori: Semua</option>
                  {categories.data?.map((cat) => (
                    <option key={cat.id} value={String(cat.id)}>
                      {cat.name}
                    </option>
                  ))}
                </select>

                <select
                  value={revenueDateRange}
                  onChange={(e) => setRevenueDateRange(e.target.value as DateRangeFilter)}
                  aria-label="Filter periode pendapatan"
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  <option value="all">Periode: Semua Waktu</option>
                  <option value="7d">7 Hari Terakhir</option>
                  <option value="30d">30 Hari Terakhir</option>
                  <option value="month">Bulan Ini</option>
                </select>
              </div>

              <PieChart
                slices={revenueSlices}
                totalLabel="Pendapatan"
                formatValue={(v) => formatRupiah(v)}
                emptyMessage="Total pendapatan Rp 0 (paket gratis atau belum ada transaksi berbayar)."
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
