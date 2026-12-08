import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileQuestion,
  Layers,
  Repeat,
  Sparkles,
  Tag,
  Trophy,
} from 'lucide-react';
import { publicApi } from '../api/publicApi';
import { participantApi } from '@/features/participant/api/participantApi';
import { useAuthStore } from '@/shared/store/useAuthStore';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { ErrorState } from '@/shared/components/ErrorState';
import { Badge } from '@/shared/components/Badge';
import { Button } from '@/shared/components/Button';
import { Seo } from '@/shared/components/Seo';
import { formatRupiah, getScoringLabel } from '@/shared/utils/formatters';

export function ProgramDetailPage() {
  const { idOrSlug } = useParams<{ idOrSlug: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { isAuthenticated, user } = useAuthStore();

  const [promoCode, setPromoCode] = useState('');
  const [enrollSuccess, setEnrollSuccess] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['tryout-detail', idOrSlug],
    queryFn: () => publicApi.getTryoutDetail(idOrSlug!),
    enabled: Boolean(idOrSlug),
  });

  const myTryoutsQuery = useQuery({
    queryKey: ['my-tryouts'],
    queryFn: participantApi.getMyTryouts,
    enabled: isAuthenticated && user?.role === 'participant',
  });

  const pkg = detailQuery.data;
  const existingEnrollment = myTryoutsQuery.data?.find(
    (e) => e.package_id === pkg?.id && e.status === 'active'
  );

  const enrollMutation = useMutation({
    mutationFn: () =>
      participantApi.enroll(pkg!.id, promoCode.trim() || undefined),
    onSuccess: () => {
      setEnrollError(null);
      setEnrollSuccess(true);
      queryClient.invalidateQueries({ queryKey: ['my-tryouts'] });
    },
    onError: (err: Error) => {
      setEnrollError(err.message);
    },
  });

  const handleEnroll = () => {
    if (!isAuthenticated) {
      navigate('/masuk', { state: { from: location.pathname } });
      return;
    }
    enrollMutation.mutate();
  };

  if (detailQuery.isLoading) return <LoadingSpinner label="Memuat detail paket..." />;
  if (detailQuery.isError || !pkg) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <ErrorState
          message={(detailQuery.error as Error)?.message || 'Paket tidak ditemukan'}
          onRetry={() => detailQuery.refetch()}
        />
      </div>
    );
  }

  const effectivePrice = pkg.is_free ? 0 : (pkg.discount_price ?? pkg.original_price);
  const canonicalSlug = `/program/${pkg.slug || pkg.id}`;

  const programJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Course',
      name: pkg.title,
      description:
        pkg.description ||
        `Simulasi CAT dan latihan soal ${pkg.title} di Jadi Negri lengkap dengan pembahasan dan peringkat nasional.`,
      provider: {
        '@type': 'EducationalOrganization',
        name: 'Jadi Negri',
      },
      inLanguage: 'id-ID',
      offers: {
        '@type': 'Offer',
        price: effectivePrice,
        priceCurrency: 'IDR',
        availability: 'https://schema.org/InStock',
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Beranda', item: '/' },
        { '@type': 'ListItem', position: 2, name: 'Program Tryout', item: '/program' },
        { '@type': 'ListItem', position: 3, name: pkg.title, item: canonicalSlug },
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Seo
        title={pkg.title}
        description={
          pkg.description ||
          `Ikuti simulasi CAT ${pkg.title} (${pkg.duration_minutes} menit) di Jadi Negri dengan penilaian passing grade akurat dan pembahasan lengkap.`
        }
        canonicalPath={canonicalSlug}
        ogType="product"
        jsonLd={programJsonLd}
      />
      <Link
        to="/program"
        className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-600"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke Katalog
      </Link>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-4 flex flex-wrap gap-2">
              {pkg.category && <Badge variant="blue">{pkg.category.name}</Badge>}
              {pkg.package_type === 'bundling' && (
                <Badge variant="purple">
                  <Layers className="mr-1 h-3 w-3" /> Paket Bundling
                </Badge>
              )}
              <Badge variant={pkg.is_free ? 'green' : 'amber'}>
                {pkg.is_free ? 'Gratis' : formatRupiah(effectivePrice)}
              </Badge>
            </div>

            <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">{pkg.title}</h1>
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-600">
              {pkg.description ||
                'Simulasi ujian seleksi nasional dengan sistem CAT, timer real-time tersinkronisasi server, dan pembahasan soal.'}
            </p>

            <div className="mt-6 grid grid-cols-2 gap-4 rounded-2xl bg-slate-50 p-4 sm:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500">Jumlah Soal</p>
                <p className="mt-1 flex items-center gap-1.5 font-bold text-slate-900">
                  <FileQuestion className="h-4 w-4 text-blue-600" />
                  {pkg.total_questions} Soal
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Durasi</p>
                <p className="mt-1 flex items-center gap-1.5 font-bold text-slate-900">
                  <Clock className="h-4 w-4 text-blue-600" />
                  {pkg.duration_minutes} Menit
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Penilaian</p>
                <p className="mt-1 flex items-center gap-1.5 font-bold text-slate-900 text-xs">
                  <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
                  {getScoringLabel(pkg.scoring_type)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Pengerjaan Ulang</p>
                <p className="mt-1 flex items-center gap-1.5 font-bold text-slate-900 text-xs">
                  <Repeat className="h-4 w-4 text-emerald-600 shrink-0" />
                  {pkg.is_retake_allowed ? 'Bisa Diulang' : '1x Percobaan'}
                </p>
              </div>
            </div>
          </div>

          {pkg.package_type === 'bundling' && pkg.bundle_items && pkg.bundle_items.length > 0 && (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Paket yang Termasuk dalam Bundling</h2>
              <div className="mt-4 space-y-3">
                {pkg.bundle_items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {item.child_package?.title || `Paket #${item.child_package_id}`}
                      </p>
                      {item.child_package && (
                        <p className="text-xs text-slate-500">
                          {item.child_package.total_questions} soal •{' '}
                          {item.child_package.duration_minutes} menit
                        </p>
                      )}
                    </div>
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Enrollment Action Card */}
        <div>
          <div className="sticky top-24 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Biaya Pendaftaran
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900">
                {pkg.is_free ? 'Gratis' : formatRupiah(effectivePrice)}
              </span>
              {!pkg.is_free && pkg.discount_price != null && (
                <span className="text-sm text-slate-400 line-through">
                  {formatRupiah(pkg.original_price)}
                </span>
              )}
            </div>

            {pkg.active_duration_days > 0 && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                <CalendarClock className="h-4 w-4 text-blue-500" />
                Masa aktif {pkg.active_duration_days} hari sejak pendaftaran
              </p>
            )}

            <div className="mt-6 space-y-4">
              {existingEnrollment || enrollSuccess ? (
                <div className="space-y-3">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                    <p className="font-semibold flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4" /> Kamu sudah terdaftar di paket ini!
                    </p>
                  </div>
                  <Link to="/dashboard" className="block">
                    <Button className="w-full" size="lg">
                      Buka Paket Saya & Kerjakan
                    </Button>
                  </Link>
                  <Link to={`/tryouts/${pkg.id}/leaderboard`} className="block">
                    <Button
                      variant="outline"
                      className="w-full"
                      leftIcon={<Trophy className="h-4 w-4 text-amber-500" />}
                    >
                      Lihat Peringkat Nasional
                    </Button>
                  </Link>
                </div>
              ) : (
                <>
                  {!pkg.is_free && (
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                        Kode Promo (Opsional)
                      </label>
                      <div className="relative">
                        <Tag className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                        <input
                          type="text"
                          value={promoCode}
                          onChange={(e) => setPromoCode(e.target.value)}
                          placeholder="Masukkan kode promo"
                          className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm uppercase focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {enrollError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                      {enrollError}
                    </div>
                  )}

                  <Button
                    onClick={handleEnroll}
                    isLoading={enrollMutation.isPending}
                    className="w-full"
                    size="lg"
                  >
                    {isAuthenticated ? 'Daftar / Klaim Paket' : 'Masuk untuk Mendaftar'}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

