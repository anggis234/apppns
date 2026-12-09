import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Eye, ImagePlus, Loader2, PenLine, Plus, Trash2, X } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import type { StudyMaterial } from '@/types/api';
import { Button } from '@/shared/components/Button';
import { Badge } from '@/shared/components/Badge';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { Pagination } from '@/shared/components/Pagination';
import { ArticleContent, stripArticleImageSyntax } from '@/shared/components/ArticleContent';
import { formatDate } from '@/shared/utils/formatters';
import { handleRichMarkdownPaste } from '@/shared/utils/markdownPaste';

const MAX_IMAGE_SIZE = 2 * 1024 * 1024;

export function AdminMaterialsPage() {
  const queryClient = useQueryClient();
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<StudyMaterial | null>(null);
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [subCategory, setSubCategory] = useState('TWK');
  const [sortOrder, setSortOrder] = useState(0);
  const [status, setStatus] = useState<'draft' | 'published'>('published');
  const [summary, setSummary] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [content, setContent] = useState('');
  const [contentTab, setContentTab] = useState<'write' | 'preview'>('write');
  const [uploadingTarget, setUploadingTarget] = useState<'thumbnail' | 'inline' | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: categories } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: adminApi.listCategories,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['admin-materials', page],
    queryFn: () => adminApi.listMaterials({ page, limit: 20 }),
  });

  const resetForm = () => {
    setEditing(null);
    setTitle('');
    setCategoryId('');
    setSubCategory('TWK');
    setSortOrder(0);
    setStatus('published');
    setSummary('');
    setThumbnailUrl('');
    setContent('');
    setContentTab('write');
    setFormError(null);
  };

  const handleUploadThumbnail = async (file?: File) => {
    if (!file) return;
    if (file.size > MAX_IMAGE_SIZE) {
      setFormError('Ukuran gambar sampul maksimal 2 MB.');
      return;
    }
    setUploadingTarget('thumbnail');
    setFormError(null);
    try {
      const res = await adminApi.uploadImage(file, 'materials');
      setThumbnailUrl(res.url);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengunggah gambar sampul.');
    } finally {
      setUploadingTarget(null);
    }
  };

  const handleInsertInlineImage = async (file?: File) => {
    if (!file) return;
    if (file.size > MAX_IMAGE_SIZE) {
      setFormError('Ukuran gambar materi maksimal 2 MB.');
      return;
    }
    setUploadingTarget('inline');
    setFormError(null);
    try {
      const res = await adminApi.uploadImage(file, 'materials');
      const markdownImage = `\n![gambar](${res.url})\n`;
      const textarea = contentRef.current;

      if (textarea) {
        const start = textarea.selectionStart ?? content.length;
        const end = textarea.selectionEnd ?? content.length;
        const nextContent = content.slice(0, start) + markdownImage + content.slice(end);
        setContent(nextContent);
        setContentTab('write');
        requestAnimationFrame(() => {
          textarea.focus();
          const cursor = start + markdownImage.length;
          textarea.setSelectionRange(cursor, cursor);
        });
      } else {
        setContent((prev) => prev + markdownImage);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengunggah gambar materi.');
    } finally {
      setUploadingTarget(null);
    }
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload: Partial<StudyMaterial> = {
        category_id: categoryId ? Number(categoryId) : null,
        sub_category: subCategory.trim(),
        title,
        summary: summary.trim(),
        status,
        sort_order: Number(sortOrder) || 0,
        thumbnail_url: thumbnailUrl.trim(),
        content,
      };
      return editing
        ? adminApi.updateMaterial(editing.id, payload)
        : adminApi.createMaterial(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-materials'] });
      queryClient.invalidateQueries({ queryKey: ['public-materials'] });
      resetForm();
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan materi.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.deleteMaterial(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-materials'] });
      queryClient.invalidateQueries({ queryKey: ['public-materials'] });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Materi Belajar Ujian</h1>
        <p className="text-sm text-slate-500">
          Buat dan kelola materi persiapan ujian. Anda dapat menyisipkan gambar di tengah-tengah paragraf.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">
              {editing ? 'Edit Materi' : 'Buat Materi Baru'}
            </h2>
            {editing && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-slate-500 hover:underline"
              >
                Batal
              </button>
            )}
          </div>

          {formError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {formError}
            </div>
          )}

          <input
            required
            placeholder="Judul Materi (mis. Pilar Negara: Pancasila & UUD 1945)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Kategori Ujian</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Umum (Semua)</option>
                {categories?.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Sub-bab</label>
              <input
                placeholder="TWK / TIU / TKP"
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="published">Published (Tampil)</option>
                <option value="draft">Draft (Sembunyi)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Urutan</label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <textarea
            rows={2}
            placeholder="Ringkasan singkat materi (opsional)..."
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          {/* Gambar Sampul */}
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700">
                Gambar Sampul (Opsional)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50">
                {uploadingTarget === 'thumbnail' ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Mengunggah...
                  </>
                ) : (
                  <>
                    <ImagePlus className="h-3.5 w-3.5" /> Upload Sampul
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingTarget !== null}
                  onChange={(e) => {
                    handleUploadThumbnail(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            <input
              type="text"
              placeholder="atau tempel URL gambar sampul..."
              value={thumbnailUrl}
              onChange={(e) => setThumbnailUrl(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />

            {thumbnailUrl && (
              <div className="relative mt-2 overflow-hidden rounded-lg border border-slate-200 bg-white">
                <img src={thumbnailUrl} alt="Sampul" className="h-28 w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setThumbnailUrl('')}
                  className="absolute right-2 top-2 rounded-full bg-slate-900/70 p-1 text-white hover:bg-slate-900"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Konten Materi dengan Sisipkan Gambar di Tengah Paragraf */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setContentTab('write')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${
                    contentTab === 'write'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  <PenLine className="h-3 w-3" /> Tulis
                </button>
                <button
                  type="button"
                  onClick={() => setContentTab('preview')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${
                    contentTab === 'preview'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  <Eye className="h-3 w-3" /> Pratinjau
                </button>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                {uploadingTarget === 'inline' ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Mengunggah...
                  </>
                ) : (
                  <>
                    <ImagePlus className="h-3.5 w-3.5 text-blue-600" /> Sisipkan Gambar di Kursor
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingTarget !== null}
                  onChange={(e) => {
                    handleInsertInlineImage(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            {contentTab === 'write' ? (
              <textarea
                ref={contentRef}
                required
                rows={10}
                placeholder="Tulis atau paste langsung dari ChatGPT/Gemini/Claude (mendukung teks tebal **bold**, heading #, daftar, tabel, dll). Letakkan kursor di tengah paragraf lalu klik 'Sisipkan Gambar di Kursor' untuk memasukkan gambar."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                onPaste={(e) => handleRichMarkdownPaste(e, content, setContent)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            ) : (
              <div className="min-h-[240px] rounded-xl border border-slate-200 bg-slate-50 p-4">
                {content.trim() ? (
                  <ArticleContent content={content} className="text-sm" />
                ) : (
                  <p className="text-xs text-slate-400">Belum ada konten untuk dipratinjau.</p>
                )}
              </div>
            )}

            <p className="text-[11px] text-slate-400">
              Tip: Letakkan kursor di antara paragraf lalu klik "Sisipkan Gambar di Kursor". Ubah teks
              di dalam kurung siku <code>![keterangan](...)</code> untuk memberi caption gambar.
            </p>
          </div>

          <Button
            type="submit"
            isLoading={saveMutation.isPending}
            leftIcon={<Plus className="h-4 w-4" />}
            className="w-full"
          >
            {editing ? 'Simpan Perubahan' : 'Publikasikan Materi'}
          </Button>
        </form>

        <div className="space-y-3 lg:col-span-3">
          {isLoading ? (
            <LoadingSpinner />
          ) : (
            <>
              {data?.items.map((m) => (
              <div
                key={m.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 gap-3.5">
                    {m.thumbnail_url && (
                      <img
                        src={m.thumbnail_url}
                        alt={m.title}
                        className="h-16 w-24 shrink-0 rounded-xl border border-slate-200 object-cover"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {m.category && <Badge variant="blue">{m.category.name}</Badge>}
                        {m.sub_category && <Badge variant="purple">{m.sub_category}</Badge>}
                        <Badge variant={m.status === 'published' ? 'green' : 'amber'}>
                          {m.status}
                        </Badge>
                        <span className="text-xs text-slate-400">{formatDate(m.created_at)}</span>
                      </div>
                      <h3 className="mt-2 font-bold text-slate-900">{m.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                        {m.summary || stripArticleImageSyntax(m.content)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(m);
                        setTitle(m.title);
                        setCategoryId(m.category_id ? String(m.category_id) : '');
                        setSubCategory(m.sub_category);
                        setSortOrder(m.sort_order);
                        setStatus(m.status);
                        setSummary(m.summary || '');
                        setThumbnailUrl(m.thumbnail_url || '');
                        setContent(m.content);
                        setContentTab('write');
                        setFormError(null);
                      }}
                      className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(m.id)}
                      className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
              {data && (
                <Pagination
                  page={data.page}
                  totalPages={data.total_pages}
                  totalItems={data.total_items}
                  itemLabel="materi"
                  onPageChange={setPage}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
