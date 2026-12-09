import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { publicApi } from '../api/publicApi';
import { ProgramCard } from '../components/ProgramCard';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { ErrorState } from '@/shared/components/ErrorState';
import { EmptyState } from '@/shared/components/EmptyState';
import { Pagination } from '@/shared/components/Pagination';
import { Seo } from '@/shared/components/Seo';

export function ProgramListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeCategory = searchParams.get('category') || '';
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const activeSearch = searchParams.get('search') || '';
  const [page, setPage] = useState(1);

  const categoriesQuery = useQuery({
    queryKey: ['public-categories'],
    queryFn: publicApi.getCategories,
  });

  const tryoutsQuery = useQuery({
    queryKey: ['public-tryouts', activeCategory, activeSearch, page],
    queryFn: () =>
      publicApi.getTryouts({
        category: activeCategory || undefined,
        search: activeSearch || undefined,
        page,
        limit: 12,
      }),
  });

  const handleCategoryChange = (slug: string) => {
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (slug) next.set('category', slug);
    else next.delete('category');
    setSearchParams(next);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (searchInput.trim()) next.set('search', searchInput.trim());
    else next.delete('search');
    setSearchParams(next);
  };

  const activeCatObj = categoriesQuery.data?.find((c) => c.slug === activeCategory);
  const pageTitle = activeCatObj
    ? `Paket Tryout ${activeCatObj.name}`
    : activeSearch
      ? `Cari Tryout: ${activeSearch}`
      : 'Katalog Paket Tryout CPNS, SNBT, PPPK & BUMN';

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Seo
        title={pageTitle}
        description="Jelajahi katalog lengkap paket tryout dan simulasi CAT online untuk persiapan CPNS, SNBT, PPPK, dan BUMN lengkap dengan passing grade dan pembahasan."
        canonicalPath="/program"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: pageTitle,
          description:
            'Katalog paket tryout dan simulasi CAT online untuk seleksi nasional CPNS, SNBT, PPPK, dan BUMN.',
          inLanguage: 'id-ID',
        }}
      />
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Katalog Paket Tryout</h1>
          <p className="mt-1 text-sm text-slate-500">
            Temukan paket latihan & tryout akbar sesuai target seleksimu
          </p>
        </div>

        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari paket tryout..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </form>
      </div>

      {/* Category Filter Chips */}
      <div className="mb-8 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => handleCategoryChange('')}
          className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
            activeCategory === ''
              ? 'bg-blue-600 text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          Semua Kategori
        </button>
        {categoriesQuery.data?.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => handleCategoryChange(cat.slug)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
              activeCategory === cat.slug
                ? 'bg-blue-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {tryoutsQuery.isLoading && <LoadingSpinner label="Memuat paket tryout..." />}
      {tryoutsQuery.isError && (
        <ErrorState
          message={(tryoutsQuery.error as Error)?.message}
          onRetry={() => tryoutsQuery.refetch()}
        />
      )}

      {tryoutsQuery.data && tryoutsQuery.data.items.length === 0 && (
        <EmptyState
          title="Paket tryout belum ditemukan"
          description="Coba ubah kata kunci pencarian atau pilih kategori lain."
        />
      )}

      {tryoutsQuery.data && tryoutsQuery.data.items.length > 0 && (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {tryoutsQuery.data.items.map((pkg) => (
              <ProgramCard key={pkg.id} pkg={pkg} />
            ))}
          </div>
          <Pagination
            page={tryoutsQuery.data.page}
            totalPages={tryoutsQuery.data.total_pages}
            totalItems={tryoutsQuery.data.total_items}
            itemLabel="paket"
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}

