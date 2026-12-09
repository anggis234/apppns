import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, Calendar } from 'lucide-react';
import { publicApi } from '../api/publicApi';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { ErrorState } from '@/shared/components/ErrorState';
import { Badge } from '@/shared/components/Badge';
import { ArticleContent, stripArticleImageSyntax } from '@/shared/components/ArticleContent';
import { Seo } from '@/shared/components/Seo';
import { formatDate } from '@/shared/utils/formatters';

export function MaterialDetailPage() {
  const { slug } = useParams<{ slug: string }>();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['public-material', slug],
    queryFn: () => publicApi.getMaterialBySlug(slug!),
    enabled: Boolean(slug),
  });

  if (isLoading) return <LoadingSpinner label="Memuat materi belajar..." />;
  if (isError || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <ErrorState
          message={(error as Error)?.message || 'Materi tidak ditemukan'}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const plainExcerpt = (data.summary || stripArticleImageSyntax(data.content)).slice(0, 160);
  const materialPath = `/materi/${data.slug}`;
  const materialJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'LearningResource',
      name: data.title,
      headline: data.title,
      description: plainExcerpt,
      educationalLevel: data.category?.name || 'Seleksi Nasional',
      about: data.sub_category || undefined,
      datePublished: data.created_at,
      dateModified: data.updated_at || data.created_at,
      image: data.thumbnail_url ? [data.thumbnail_url] : undefined,
      author: {
        '@type': 'Organization',
        name: 'Jadi Negri',
      },
      publisher: {
        '@type': 'Organization',
        name: 'Jadi Negri',
      },
      inLanguage: 'id-ID',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Beranda', item: 'https://ayonegri.site/' },
        { '@type': 'ListItem', position: 2, name: 'Materi Belajar', item: 'https://ayonegri.site/materi' },
        { '@type': 'ListItem', position: 3, name: data.title, item: `https://ayonegri.site${materialPath}` },
      ],
    },
  ];

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <Seo
        title={data.title}
        description={plainExcerpt}
        keywords={`${data.sub_category || 'materi ujian'}, ${data.category?.name || ''}, Jadi Negri`}
        canonicalPath={materialPath}
        ogType="article"
        ogImage={data.thumbnail_url || undefined}
        jsonLd={materialJsonLd}
      />

      <Link
        to="/materi"
        className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-600"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar Materi
      </Link>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          {data.category && <Badge variant="blue">{data.category.name}</Badge>}
          {data.sub_category && <Badge variant="purple">{data.sub_category}</Badge>}
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Calendar className="h-3.5 w-3.5" />
            {formatDate(data.updated_at || data.created_at)}
          </span>
        </div>

        <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">{data.title}</h1>

        {data.summary && (
          <p className="mt-3 rounded-2xl border border-blue-100 bg-blue-50/60 px-4 py-3 text-sm leading-relaxed text-slate-700">
            {data.summary}
          </p>
        )}

        {data.thumbnail_url && (
          <img
            src={data.thumbnail_url}
            alt={data.title}
            className="mt-6 max-h-80 w-full rounded-2xl border border-slate-200 object-cover"
          />
        )}

        <div className="mt-6">
          <ArticleContent content={data.content} />
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <BookOpen className="h-4 w-4 text-blue-600" />
            Siap menguji pemahamanmu?
          </span>
          <Link
            to="/program"
            className="text-sm font-bold text-blue-600 hover:underline"
          >
            Latihan Soal Tryout Sekarang →
          </Link>
        </div>
      </div>
    </article>
  );
}
