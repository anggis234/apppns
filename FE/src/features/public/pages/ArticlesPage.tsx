import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Newspaper } from 'lucide-react';
import { publicApi } from '../api/publicApi';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { ErrorState } from '@/shared/components/ErrorState';
import { EmptyState } from '@/shared/components/EmptyState';
import { Badge } from '@/shared/components/Badge';
import { Pagination } from '@/shared/components/Pagination';
import { stripArticleImageSyntax } from '@/shared/components/ArticleContent';
import { Seo } from '@/shared/components/Seo';
import { formatDate } from '@/shared/utils/formatters';

export function ArticlesPage() {
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['public-articles', page],
    queryFn: () => publicApi.getArticles({ page, limit: 12 }),
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Seo
        title="Artikel & Pengumuman Seleksi Nasional"
        description="Informasi jadwal resmi seleksi CPNS, SNBT, PPPK, dan BUMN, tips belajar efektif, serta strategi menaklukkan soal CAT."
        canonicalPath="/artikel"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Blog',
          name: 'Artikel & Pengumuman Jadi Negri',
          description:
            'Informasi jadwal resmi seleksi pemerintah, tips belajar, dan panduan ujian CPNS, SNBT, PPPK, dan BUMN.',
          inLanguage: 'id-ID',
        }}
      />
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-slate-900">Artikel & Pengumuman</h1>
        <p className="mt-1 text-sm text-slate-500">
          Informasi jadwal resmi seleksi pemerintah, tips belajar, dan panduan ujian
        </p>
      </div>

      {isLoading && <LoadingSpinner label="Memuat artikel..." />}
      {isError && <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />}
      {data && data.items.length === 0 && (
        <EmptyState title="Belum ada artikel" description="Artikel terbaru akan tampil di sini." />
      )}

      {data && data.items.length > 0 && (
        <>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {data.items.map((article) => (
              <Link
                key={article.id}
                to={`/artikel/${article.slug}`}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-blue-300 hover:shadow-md"
              >
                <div>
                  {article.thumbnail_url && (
                    <img
                      src={article.thumbnail_url}
                      alt={article.title}
                      className="h-44 w-full border-b border-slate-100 object-cover"
                    />
                  )}
                  <div className="p-6 pb-0">
                    <div className="mb-3 flex items-center justify-between">
                      <Badge variant="blue">{article.tag || 'Informasi'}</Badge>
                      <span className="text-xs text-slate-400">{formatDate(article.created_at)}</span>
                    </div>
                    <h2 className="line-clamp-2 text-lg font-bold text-slate-900 group-hover:text-blue-600">
                      {article.title}
                    </h2>
                    <p className="mt-2 line-clamp-3 text-sm text-slate-600">
                      {stripArticleImageSyntax(article.content)}
                    </p>
                  </div>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 px-6 pb-6 text-sm font-semibold text-blue-600">
                  <Newspaper className="h-4 w-4" /> Baca Artikel →
                </span>
              </Link>
            ))}
          </div>
          <Pagination
            page={data.page}
            totalPages={data.total_pages}
            totalItems={data.total_items}
            itemLabel="artikel"
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}

