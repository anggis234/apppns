import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Award,
  BookOpen,
  ChevronDown,
  Newspaper,
} from 'lucide-react';
import { publicApi } from '../api/publicApi';
import { ProgramCard } from '../components/ProgramCard';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { ErrorState } from '@/shared/components/ErrorState';
import { Button } from '@/shared/components/Button';
import { Badge } from '@/shared/components/Badge';
import { stripArticleImageSyntax } from '@/shared/components/ArticleContent';
import { Seo } from '@/shared/components/Seo';
import { formatDate } from '@/shared/utils/formatters';

export function HomePage() {
  const [openFaqId, setOpenFaqId] = useState<number | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['public-home'],
    queryFn: publicApi.getHome,
  });

  const homeJsonLd: Array<Record<string, unknown>> = [];
  if (data?.faqs?.length) {
    homeJsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: data.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    });
  }
  if (data?.featured_packages?.length) {
    homeJsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Paket Tryout Unggulan Jadi Negri',
      itemListElement: data.featured_packages.map((pkg, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: pkg.title,
        url: `/program/${pkg.slug || pkg.id}`,
      })),
    });
  }

  return (
    <div>
      <Seo
        title="Jadi Negri — Platform Bimbel & Tryout Seleksi Nasional (CPNS, SNBT, PPPK, BUMN)"
        noSuffix
        description="Taklukkan ujian CPNS, SNBT, PPPK, dan BUMN dengan simulasi CAT BKN real-time 100 menit, auto-save tahan gangguan koneksi, penilaian passing grade akurat, peringkat nasional, dan pembahasan lengkap."
        canonicalPath="/"
        jsonLd={homeJsonLd.length > 0 ? homeJsonLd : undefined}
      />
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-blue-700 via-blue-800 to-slate-900 py-16 text-white sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold text-blue-100 backdrop-blur">
                <Award className="h-4 w-4 text-amber-300" />
                Platform Persiapan Seleksi Nasional #1
              </span>
              <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl sm:leading-tight">
                Taklukkan Ujian <span className="text-amber-300">CPNS, SNBT, PPPK & BUMN</span>{' '}
                dengan Simulasi CAT Real-Time
              </h1>
              <p className="mt-4 max-w-xl text-base text-blue-100 sm:text-lg">
                Latihan soal 100 menit dengan sistem auto-save tahan gangguan koneksi, penilaian
                passing grade akurat, peringkat nasional, dan pembahasan lengkap.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/program">
                  <Button size="lg" className="bg-amber-400 text-slate-950 hover:bg-amber-300">
                    Jelajahi Paket Tryout
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/daftar">
                  <Button
                    size="lg"
                    variant="outline"
                    className="border-white/30 bg-white/10 text-white hover:bg-white/20"
                  >
                    Daftar Akun Gratis
                  </Button>
                </Link>
              </div>
            </div>

            <div className="hidden lg:block">
              <div className="rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur-md">
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-white/10 p-5">
                    <p className="text-3xl font-extrabold text-amber-300">100</p>
                    <p className="mt-1 text-sm text-blue-100">Soal Standar CAT BKN</p>
                  </div>
                  <div className="rounded-2xl bg-white/10 p-5">
                    <p className="text-3xl font-extrabold text-amber-300">100 mnt</p>
                    <p className="mt-1 text-sm text-blue-100">Durasi Simulasi Penuh</p>
                  </div>
                  <div className="rounded-2xl bg-white/10 p-5">
                    <p className="text-3xl font-extrabold text-amber-300">Real-Time</p>
                    <p className="mt-1 text-sm text-blue-100">Pemulihan Sesi Otomatis</p>
                  </div>
                  <div className="rounded-2xl bg-white/10 p-5">
                    <p className="text-3xl font-extrabold text-amber-300">Gratis</p>
                    <p className="mt-1 text-sm text-blue-100">Paket Tryout Unggulan</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {isLoading && <LoadingSpinner label="Menyiapkan beranda..." />}
      {isError && (
        <div className="mx-auto max-w-4xl px-4 py-12">
          <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />
        </div>
      )}

      {data && (
        <>
          {/* Categories */}
          <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <div className="mb-8 flex items-end justify-between">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Kategori Program Ujian</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Pilih jalur seleksi yang sedang kamu persiapkan
                </p>
              </div>
              <Link to="/program" className="text-sm font-semibold text-blue-600 hover:underline">
                Semua Program →
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {data.categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/program?category=${cat.slug}`}
                  className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-400 hover:shadow-md"
                >
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <h3 className="font-bold text-slate-900">{cat.name}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                    {cat.tagline || cat.description}
                  </p>
                </Link>
              ))}
            </div>
          </section>

          {/* Featured Packages */}
          <section className="bg-white py-14 border-y border-slate-200">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="mb-8 flex items-end justify-between">
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900">Paket Tryout Unggulan</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Daftar gratis dan langsung kerjakan simulasi ujiannya
                  </p>
                </div>
                <Link to="/program" className="text-sm font-semibold text-blue-600 hover:underline">
                  Lihat Katalog Lengkap →
                </Link>
              </div>

              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {data.featured_packages.slice(0, 3).map((pkg) => (
                  <ProgramCard key={pkg.id} pkg={pkg} />
                ))}
              </div>
            </div>
          </section>

          {/* Latest Study Materials */}
          {data.latest_materials && data.latest_materials.length > 0 && (
            <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
              <div className="mb-8 flex items-end justify-between">
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900">Materi Belajar Terbaru</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Rangkuman materi dan kisi-kisi penting yang akan keluar dalam ujian
                  </p>
                </div>
                <Link to="/materi" className="text-sm font-semibold text-blue-600 hover:underline">
                  Semua Materi →
                </Link>
              </div>

              <div className="grid gap-6 md:grid-cols-3">
                {data.latest_materials.slice(0, 3).map((material) => {
                  const excerpt = material.summary || stripArticleImageSyntax(material.content);
                  return (
                    <Link
                      key={material.id}
                      to={`/materi/${material.slug}`}
                      className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-blue-300 hover:shadow-md"
                    >
                      <div>
                        {material.thumbnail_url && (
                          <img
                            src={material.thumbnail_url}
                            alt={material.title}
                            className="h-40 w-full border-b border-slate-100 object-cover"
                          />
                        )}
                        <div className="p-5 pb-0">
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {material.category && (
                                <Badge variant="blue">{material.category.name}</Badge>
                              )}
                              {material.sub_category && (
                                <Badge variant="purple">{material.sub_category}</Badge>
                              )}
                            </div>
                            <span className="text-xs text-slate-400">
                              {formatDate(material.created_at)}
                            </span>
                          </div>
                          <h3 className="line-clamp-2 font-bold text-slate-900 group-hover:text-blue-600">
                            {material.title}
                          </h3>
                          <p className="mt-2 line-clamp-3 text-sm text-slate-600">{excerpt}</p>
                        </div>
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1.5 px-5 pb-5 text-xs font-semibold text-blue-600">
                        <BookOpen className="h-3.5 w-3.5" /> Pelajari Materi
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {/* Testimonials */}
          {data.testimonials.length > 0 && (
            <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
              <div className="mb-8 text-center">
                <h2 className="text-2xl font-extrabold text-slate-900">Cerita Kelulusan Alumni</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Mereka yang telah berhasil melewati passing grade & lolos seleksi
                </p>
              </div>

              <div className="grid gap-6 md:grid-cols-3">
                {data.testimonials.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                  >
                    <p className="text-sm leading-relaxed text-slate-600">"{item.content}"</p>
                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                      <div>
                        <p className="font-bold text-slate-900">{item.student_name}</p>
                        <Badge variant="green" className="mt-1">
                          {item.achievement_badge}
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Latest Articles */}
          {data.latest_articles.length > 0 && (
            <section className="border-t border-slate-200 bg-white py-14">
              <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="mb-8 flex items-end justify-between">
                  <div>
                    <h2 className="text-2xl font-extrabold text-slate-900">
                      Artikel & Informasi Seleksi
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Jadwal resmi, tips belajar, dan strategi menaklukkan soal
                    </p>
                  </div>
                  <Link
                    to="/artikel"
                    className="text-sm font-semibold text-blue-600 hover:underline"
                  >
                    Semua Artikel →
                  </Link>
                </div>

                <div className="grid gap-6 md:grid-cols-3">
                  {data.latest_articles.slice(0, 3).map((article) => (
                    <Link
                      key={article.id}
                      to={`/artikel/${article.slug}`}
                      className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/60 transition hover:border-blue-300 hover:bg-white hover:shadow-sm"
                    >
                      <div>
                        {article.thumbnail_url && (
                          <img
                            src={article.thumbnail_url}
                            alt={article.title}
                            className="h-40 w-full border-b border-slate-100 object-cover"
                          />
                        )}
                        <div className="p-5 pb-0">
                          <div className="mb-3 flex items-center justify-between">
                            <Badge variant="blue">{article.tag || 'Info'}</Badge>
                            <span className="text-xs text-slate-400">
                              {formatDate(article.created_at)}
                            </span>
                          </div>
                          <h3 className="line-clamp-2 font-bold text-slate-900 group-hover:text-blue-600">
                            {article.title}
                          </h3>
                          <p className="mt-2 line-clamp-3 text-sm text-slate-600">
                            {stripArticleImageSyntax(article.content)}
                          </p>
                        </div>
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1.5 px-5 pb-5 text-xs font-semibold text-blue-600">
                        <Newspaper className="h-3.5 w-3.5" /> Baca Selengkapnya
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* FAQ */}
          {data.faqs.length > 0 && (
            <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
              <div className="mb-8 text-center">
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Pertanyaan yang Sering Diajukan (FAQ)
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Informasi seputar pendaftaran, pengerjaan tryout, dan akun
                </p>
              </div>

              <div className="space-y-3">
                {data.faqs.map((faq) => {
                  const isOpen = openFaqId === faq.id;
                  return (
                    <div
                      key={faq.id}
                      className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                        className="flex w-full items-center justify-between px-5 py-4 text-left"
                      >
                        <div>
                          <span className="mr-2 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                            {faq.category}
                          </span>
                          <span className="font-semibold text-slate-900">{faq.question}</span>
                        </div>
                        <ChevronDown
                          className={`h-5 w-5 shrink-0 text-slate-400 transition ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="border-t border-slate-100 bg-slate-50 px-5 py-4 text-sm leading-relaxed text-slate-600">
                          {faq.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

