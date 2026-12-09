import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, Search } from 'lucide-react';
import { publicApi } from '../api/publicApi';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { ErrorState } from '@/shared/components/ErrorState';
import { EmptyState } from '@/shared/components/EmptyState';
import { Badge } from '@/shared/components/Badge';
import { Pagination } from '@/shared/components/Pagination';
import { stripArticleImageSyntax } from '@/shared/components/ArticleContent';
import { Seo } from '@/shared/components/Seo';
import { formatDate } from '@/shared/utils/formatters';

export function MaterialsPage() {
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | undefined>(undefined);
  const [subCategory, setSubCategory] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data: categories } = useQuery({
    queryKey: ['public-categories'],
    queryFn: publicApi.getCategories,
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['public-materials', selectedCategoryId, subCategory, search, page],
    queryFn: () =>
      publicApi.getMaterials({
        category_id: selectedCategoryId,
        sub_category: subCategory || undefined,
        search: search || undefined,
        page,
        limit: 12,
      }),
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Seo
        title="Materi Belajar & Kisi-Kisi Ujian"
        description="Pelajari materi inti dan kisi-kisi seleksi CPNS (TWK, TIU, TKP), SNBT, PPPK, dan BUMN lengkap dengan ilustrasi dan rangkuman."
        canonicalPath="/materi"
      />

      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Materi Belajar</h1>
          <p className="mt-1 text-sm text-slate-500">
            Pelajari rangkuman materi dan kisi-kisi yang akan diujikan sebelum mengerjakan tryout
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari materi..."
              className="w-56 rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <select
            value={selectedCategoryId ?? ''}
            onChange={(e) => {
              setSelectedCategoryId(e.target.value ? Number(e.target.value) : undefined);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          >
            <option value="">Semua Kategori</option>
            {categories?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={subCategory}
            onChange={(e) => {
              setSubCategory(e.target.value);
              setPage(1);
            }}
            placeholder="Sub-bab (mis. TWK)"
            className="w-40 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {isLoading && <LoadingSpinner label="Memuat materi belajar..." />}
      {isError && <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />}
      {data && data.items.length === 0 && (
        <EmptyState
          title="Belum ada materi belajar"
          description="Materi pembelajaran untuk ujian akan tampil di sini."
        />
      )}

      {data && data.items.length > 0 && (
        <>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {data.items.map((material) => {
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
                      className="h-44 w-full border-b border-slate-100 object-cover"
                    />
                  )}
                  <div className="p-6 pb-0">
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
                    <h2 className="line-clamp-2 text-lg font-bold text-slate-900 group-hover:text-blue-600">
                      {material.title}
                    </h2>
                    <p className="mt-2 line-clamp-3 text-sm text-slate-600">{excerpt}</p>
                  </div>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 px-6 pb-6 text-sm font-semibold text-blue-600">
                  <BookOpen className="h-4 w-4" /> Pelajari Materi →
                </span>
              </Link>
            );
          })}
          </div>
          <Pagination
            page={data.page}
            totalPages={data.total_pages}
            totalItems={data.total_items}
            itemLabel="materi"
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
