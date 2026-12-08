import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calendar } from 'lucide-react';
import { publicApi } from '../api/publicApi';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { ErrorState } from '@/shared/components/ErrorState';
import { Badge } from '@/shared/components/Badge';
import { ArticleContent, stripArticleImageSyntax } from '@/shared/components/ArticleContent';
import { Seo } from '@/shared/components/Seo';
import { formatDate } from '@/shared/utils/formatters';

export function ArticleDetailPage() {
  const { slug } = useParams<{ slug: string }>();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['public-article', slug],
    queryFn: () => publicApi.getArticleBySlug(slug!),
    enabled: Boolean(slug),
  });

  if (isLoading) return <LoadingSpinner label="Memuat artikel..." />;
  if (isError || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <ErrorState
          message={(error as Error)?.message || 'Artikel tidak ditemukan'}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const plainExcerpt = stripArticleImageSyntax(data.content).slice(0, 160);
  const articlePath = `/artikel/${data.slug}`;
  const articleJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: data.title,
      description: plainExcerpt,
      datePublished: data.created_at,
      dateModified: data.created_at,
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
        { '@type': 'ListItem', position: 1, name: 'Beranda', item: '/' },
        { '@type': 'ListItem', position: 2, name: 'Artikel & Info', item: '/artikel' },
        { '@type': 'ListItem', position: 3, name: data.title, item: articlePath },
      ],
    },
  ];

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <Seo
        title={data.title}
        description={plainExcerpt}
        keywords={`${data.tag || 'seleksi nasional'}, ${data.title}, Jadi Negri`}
        canonicalPath={articlePath}
        ogType="article"
        ogImage={data.thumbnail_url || undefined}
        jsonLd={articleJsonLd}
      />
      <Link
        to="/artikel"
        className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-600"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar Artikel
      </Link>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Badge variant="blue">{data.tag || 'Informasi'}</Badge>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Calendar className="h-3.5 w-3.5" />
            {formatDate(data.created_at)}
          </span>
        </div>

        <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">{data.title}</h1>

        {data.thumbnail_url && (
          <img
            src={data.thumbnail_url}
            alt={data.title}
            className="mt-6 max-h-80 w-full rounded-2xl object-cover"
          />
        )}

        <ArticleContent content={data.content} className="mt-6" />
      </div>
    </article>
  );
}

