import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Eye, ImagePlus, Loader2, PenLine, Plus, Trash2, X } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import type { Announcement } from '@/types/api';
import { Button } from '@/shared/components/Button';
import { Badge } from '@/shared/components/Badge';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { Pagination } from '@/shared/components/Pagination';
import { ArticleContent, stripArticleImageSyntax } from '@/shared/components/ArticleContent';
import { formatDate } from '@/shared/utils/formatters';
import { handleRichMarkdownPaste } from '@/shared/utils/markdownPaste';

const MAX_IMAGE_SIZE = 2 * 1024 * 1024;

export function AdminArticlesPage() {
  const queryClient = useQueryClient();
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<Announcement | null>(null);
  const [title, setTitle] = useState('');
  const [tag, setTag] = useState('CPNS');
  const [status, setStatus] = useState<'draft' | 'published'>('published');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [content, setContent] = useState('');
  const [contentTab, setContentTab] = useState<'write' | 'preview'>('write');
  const [uploadingTarget, setUploadingTarget] = useState<'thumbnail' | 'inline' | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-articles', page],
    queryFn: () => adminApi.listArticles({ page, limit: 20 }),
  });

  const resetForm = () => {
    setEditing(null);
    setTitle('');
    setTag('CPNS');
    setStatus('published');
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
      const res = await adminApi.uploadImage(file, 'articles');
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
      setFormError('Ukuran gambar konten maksimal 2 MB.');
      return;
    }
    setUploadingTarget('inline');
    setFormError(null);
    try {
      const res = await adminApi.uploadImage(file, 'articles');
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
      setFormError(err instanceof Error ? err.message : 'Gagal mengunggah gambar konten.');
    } finally {
      setUploadingTarget(null);
    }
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        title,
        tag,
        status,
        thumbnail_url: thumbnailUrl.trim(),
        content,
      };
      return editing
        ? adminApi.updateArticle(editing.id, payload)
        : adminApi.createArticle(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-articles'] });
      queryClient.invalidateQueries({ queryKey: ['public-articles'] });
      queryClient.invalidateQueries({ queryKey: ['public-home'] });
      resetForm();
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan artikel.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.deleteArticle(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-articles'] });
      queryClient.invalidateQueries({ queryKey: ['public-articles'] });
      queryClient.invalidateQueries({ queryKey: ['public-home'] });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Artikel & Pengumuman</h1>
        <p className="text-sm text-slate-500">
          Publikasikan informasi jadwal seleksi dan tips ujian beserta gambar sampul atau gambar di dalam konten
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setFormError(null);
            saveMutation.mutate();
          }}
          className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2"
        >
          <h2 className="font-bold text-slate-900">
            {editing ? 'Edit Artikel / Pengumuman' : 'Buat Artikel / Pengumuman'}
          </h2>

          {formError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Judul *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Jadwal Resmi Pendaftaran CPNS 2026"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Tag</label>
              <input
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="CPNS / Pengumuman"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-600">
                Gambar Sampul / Thumbnail
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-600 transition hover:bg-blue-50">
                {uploadingTarget === 'thumbnail' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="h-3.5 w-3.5" />
                )}
                Upload (Maks. 2 MB)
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
              type="url"
              value={thumbnailUrl}
              onChange={(e) => setThumbnailUrl(e.target.value)}
              placeholder="Atau tempel URL gambar sampul (opsional)"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />

            {thumbnailUrl && (
              <div className="relative mt-2 inline-block w-full">
                <img
                  src={thumbnailUrl}
                  alt="Preview sampul artikel"
                  className="max-h-44 w-full rounded-xl border border-slate-200 bg-white object-cover"
                />
                <button
                  type="button"
                  onClick={() => setThumbnailUrl('')}
                  className="absolute right-2 top-2 rounded-full bg-red-600 p-1 text-white shadow hover:bg-red-700"
                  title="Hapus gambar sampul"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-600">Konten *</label>
              <div className="flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100">
                  {uploadingTarget === 'inline' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                  ) : (
                    <ImagePlus className="h-3.5 w-3.5 text-blue-600" />
                  )}
                  Sisipkan Gambar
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

                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setContentTab('write')}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition ${
                      contentTab === 'write'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    <PenLine className="h-3 w-3" /> Tulis
                  </button>
                  <button
                    type="button"
                    onClick={() => setContentTab('preview')}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition ${
                      contentTab === 'preview'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    <Eye className="h-3 w-3" /> Preview
                  </button>
                </div>
              </div>
            </div>

            {contentTab === 'write' ? (
              <>
                <textarea
                  ref={contentRef}
                  required
                  rows={8}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  onPaste={(e) => handleRichMarkdownPaste(e, content, setContent)}
                  placeholder="Tulis atau paste langsung dari ChatGPT/Gemini/Claude (mendukung teks tebal **bold**, heading #, daftar, tabel, dll). Gunakan tombol 'Sisipkan Gambar' untuk menambahkan gambar di tengah tulisan."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <p className="text-[11px] text-slate-400">
                  Tips: Anda bisa menyisipkan gambar di dalam konten dengan format{' '}
                  <code>![keterangan](url)</code> atau klik tombol Sisipkan Gambar.
                </p>
              </>
            ) : (
              <div className="min-h-[210px] rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                {content.trim() ? (
                  <ArticleContent content={content} className="text-sm" />
                ) : (
                  <p className="text-xs text-slate-400">Belum ada konten untuk ditampilkan.</p>
                )}
              </div>
            )}
          </div>

          <div className="flex gap-2">
            <Button
              type="submit"
              isLoading={saveMutation.isPending}
              disabled={uploadingTarget !== null}
              leftIcon={<Plus className="h-4 w-4" />}
              className="flex-1"
            >
              {editing ? 'Simpan' : 'Publikasikan'}
            </Button>
            {editing && (
              <Button type="button" variant="outline" onClick={resetForm}>
                Batal
              </Button>
            )}
          </div>
        </form>

        <div className="lg:col-span-3">
          {isLoading ? (
            <LoadingSpinner />
          ) : (
            <div className="space-y-3">
              {data?.items.map((a) => {
                const excerpt = stripArticleImageSyntax(a.content);
                return (
                  <div
                    key={a.id}
                    className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex min-w-0 flex-1 gap-4">
                      {a.thumbnail_url && (
                        <img
                          src={a.thumbnail_url}
                          alt={a.title}
                          className="h-20 w-28 shrink-0 rounded-xl border border-slate-200 object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <Badge variant="blue">{a.tag || 'Info'}</Badge>
                          <Badge variant={a.status === 'published' ? 'green' : 'amber'}>
                            {a.status}
                          </Badge>
                          <span className="text-xs text-slate-400">{formatDate(a.created_at)}</span>
                        </div>
                        <h3 className="font-bold text-slate-900">{a.title}</h3>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500">{excerpt}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(a);
                          setTitle(a.title);
                          setTag(a.tag);
                          setStatus(a.status);
                          setThumbnailUrl(a.thumbnail_url || '');
                          setContent(a.content);
                          setContentTab('write');
                          setFormError(null);
                        }}
                        className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => confirm('Hapus artikel ini?') && deleteMutation.mutate(a.id)}
                        className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
              {data && (
                <Pagination
                  page={data.page}
                  totalPages={data.total_pages}
                  totalItems={data.total_items}
                  itemLabel="artikel"
                  onPageChange={setPage}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
