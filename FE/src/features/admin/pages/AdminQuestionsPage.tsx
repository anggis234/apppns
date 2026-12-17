import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Edit2,
  FileSpreadsheet,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { adminApi } from '../api/adminApi';
import type { Question, QuestionImportBatch } from '@/types/api';
import { Button } from '@/shared/components/Button';
import { Badge } from '@/shared/components/Badge';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { MathText } from '@/shared/components/MathText';
import { ErrorState } from '@/shared/components/ErrorState';

const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E'] as const;

export function AdminQuestionsPage() {
  const { packageId } = useParams<{ packageId: string }>();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [subCategory, setSubCategory] = useState('TWK');
  const [questionText, setQuestionText] = useState('');
  const [questionImageUrl, setQuestionImageUrl] = useState('');
  const [questionImageCaption, setQuestionImageCaption] = useState('');
  const [explanationText, setExplanationText] = useState('');
  const [orderNumber, setOrderNumber] = useState(1);
  const [correctIndex, setCorrectIndex] = useState(0);
  const [optionTexts, setOptionTexts] = useState<string[]>(['', '', '', '', '']);
  const [optionImages, setOptionImages] = useState<string[]>(['', '', '', '', '']);
  const [optionWeights, setOptionWeights] = useState<number[]>([5, 0, 0, 0, 0]);
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Import staging state
  const [stagedBatch, setStagedBatch] = useState<QuestionImportBatch | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);

  const questionsQuery = useQuery({
    queryKey: ['admin-questions', packageId],
    queryFn: () => adminApi.listQuestions(packageId!),
    enabled: Boolean(packageId),
  });

  const resetForm = () => {
    setShowForm(false);
    setEditingQuestion(null);
    setSubCategory('TWK');
    setQuestionText('');
    setQuestionImageUrl('');
    setQuestionImageCaption('');
    setExplanationText('');
    setCorrectIndex(0);
    setOptionTexts(['', '', '', '', '']);
    setOptionImages(['', '', '', '', '']);
    setOptionWeights([5, 0, 0, 0, 0]);
    setFormError(null);
  };

  const openEditQuestion = (q: Question) => {
    setEditingQuestion(q);
    setSubCategory(q.sub_category || 'TWK');
    setQuestionText(q.question_text || '');
    setQuestionImageUrl(q.image_url || '');
    setQuestionImageCaption(q.image_caption || '');
    setExplanationText(q.explanation_text || '');
    setOrderNumber(q.order_number);

    const texts = ['', '', '', '', ''];
    const imgs = ['', '', '', '', ''];
    const weights = [0, 0, 0, 0, 0];
    let correct = 0;

    q.options?.forEach((opt) => {
      const idx = OPTION_LABELS.indexOf(opt.option_label);
      if (idx >= 0) {
        texts[idx] = opt.option_text || '';
        imgs[idx] = opt.image_url || '';
        weights[idx] = opt.score_weight ?? 0;
        if (opt.is_correct) correct = idx;
      }
    });

    setOptionTexts(texts);
    setOptionImages(imgs);
    setOptionWeights(weights);
    setCorrectIndex(correct);
    setFormError(null);
    setShowForm(true);
  };

  const handleUploadImage = async (target: 'question' | number, file?: File) => {
    if (!file) return;
    if (file.size > 500 * 1024) {
      setFormError('Ukuran gambar maksimal 500 KB.');
      return;
    }
    const targetKey = target === 'question' ? 'question' : `opt-${target}`;
    setUploadingTarget(targetKey);
    setFormError(null);
    try {
      const res = await adminApi.uploadImage(file);
      if (target === 'question') {
        setQuestionImageUrl(res.url);
      } else {
        setOptionImages((prev) => {
          const next = [...prev];
          next[target] = res.url;
          return next;
        });
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengunggah gambar');
    } finally {
      setUploadingTarget(null);
    }
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        sub_category: subCategory,
        question_text: questionText,
        image_url: questionImageUrl,
        image_caption: questionImageCaption,
        explanation_text: explanationText,
        order_number: Number(orderNumber),
        options: OPTION_LABELS.map((label, idx) => ({
          option_label: label,
          option_text: optionTexts[idx] || '',
          image_url: optionImages[idx] || '',
          is_correct: idx === correctIndex,
          score_weight: Number(optionWeights[idx] ?? 0),
        })),
      };
      return editingQuestion
        ? adminApi.updateQuestion(packageId!, editingQuestion.id, payload)
        : adminApi.createQuestion(packageId!, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-questions', packageId] });
      const nextNum = (questionsQuery.data?.length ?? 0) + 2;
      resetForm();
      setOrderNumber(nextNum);
    },
    onError: (err: Error) => setFormError(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (questionId: number) => adminApi.deleteQuestion(packageId!, questionId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-questions', packageId] }),
  });

  const importMutation = useMutation({
    mutationFn: (file: File) => adminApi.importQuestions(packageId!, file),
    onSuccess: (batch) => {
      setImportError(null);
      setImportSuccessMsg(null);
      setStagedBatch(batch);
    },
    onError: (err: Error) => {
      setImportError(err.message);
    },
  });

  const confirmMutation = useMutation({
    mutationFn: (batchId: number) => adminApi.confirmImportQuestions(packageId!, batchId),
    onSuccess: (res) => {
      setStagedBatch(null);
      setImportError(null);
      setImportSuccessMsg(
        `Berhasil! ${res.imported_count} soal telah dikonfirmasi, masuk ke paket tryout, dan data staging import sudah dihapus dari database.`
      );
      queryClient.invalidateQueries({ queryKey: ['admin-questions', packageId] });
    },
    onError: (err: Error) => setImportError(err.message),
  });

  const cancelMutation = useMutation({
    mutationFn: (batchId: number) => adminApi.cancelImportQuestions(packageId!, batchId),
    onSuccess: () => {
      setStagedBatch(null);
      setImportError(null);
    },
    onError: (err: Error) => setImportError(err.message),
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportSuccessMsg(null);
    importMutation.mutate(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/admin/paket"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Daftar Paket
          </Link>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Bank Soal Paket #{packageId}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/templateImportSoal.xlsx"
            download="templateImportSoal.xlsx"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-blue-600" />
            Download Template (.xlsx)
          </a>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx"
            onChange={handleFileChange}
            className="hidden"
          />

          <Button
            variant="outline"
            isLoading={importMutation.isPending}
            onClick={() => fileInputRef.current?.click()}
            leftIcon={<Upload className="h-4 w-4 text-emerald-600" />}
          >
            Import Excel (.xlsx)
          </Button>

          <Button
            onClick={() => {
              resetForm();
              setOrderNumber((questionsQuery.data?.length ?? 0) + 1);
              setShowForm(true);
            }}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Tambah Soal Manual
          </Button>
        </div>
      </div>

      {importError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {importError}
        </div>
      )}

      {importSuccessMsg && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>{importSuccessMsg}</span>
        </div>
      )}

      {/* Staged Import Confirmation Panel */}
      {stagedBatch && (
        <div className="rounded-3xl border-2 border-blue-300 bg-blue-50/40 p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-blue-200 pb-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white">
                <FileSpreadsheet className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Konfirmasi Hasil Import Soal ({stagedBatch.total_questions} Soal)
                </h2>
                <p className="text-xs text-slate-600">
                  File: <span className="font-semibold">{stagedBatch.file_name}</span> • Apakah
                  soal-soal di bawah ini sudah betul sesuai importnya?
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                isLoading={cancelMutation.isPending}
                onClick={() => cancelMutation.mutate(stagedBatch.batch_id)}
                leftIcon={<XCircle className="h-4 w-4 text-red-600" />}
              >
                Batal & Hapus Draft
              </Button>
              <Button
                size="sm"
                isLoading={confirmMutation.isPending}
                onClick={() => confirmMutation.mutate(stagedBatch.batch_id)}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                Ya, Konfirmasi & Simpan ke Paket
              </Button>
            </div>
          </div>

          <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
            {stagedBatch.questions.map((q) => (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="mb-2 flex items-center gap-2">
                  <span className="rounded-lg bg-blue-600 px-2 py-0.5 text-xs font-bold text-white">
                    #{q.order_number}
                  </span>
                  <Badge variant="blue">{q.sub_category}</Badge>
                </div>
                {q.question_text && (
                  <p className="text-sm font-medium text-slate-800">
                    <MathText text={q.question_text} />
                  </p>
                )}
                {q.image_url && (
                  <img
                    src={q.image_url}
                    alt={`Preview soal ${q.order_number}`}
                    className="mt-2 max-h-40 rounded-xl border border-slate-200 object-contain"
                  />
                )}
                <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                  {q.options.map((opt) => (
                    <div
                      key={opt.option_label}
                      className={`rounded-lg border px-2.5 py-1 ${
                        opt.is_correct
                          ? 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-800'
                          : 'border-slate-200 bg-slate-50 text-slate-600'
                      }`}
                    >
                      <span>
                        {opt.option_label}. <MathText text={opt.option_text} /> (Bobot:{' '}
                        {opt.score_weight})
                      </span>
                      {opt.image_url && (
                        <img
                          src={opt.image_url}
                          alt={`Opsi ${opt.option_label}`}
                          className="mt-1 max-h-16 rounded border border-slate-200 bg-white object-contain"
                        />
                      )}
                    </div>
                  ))}
                </div>
                {q.explanation_text && (
                  <p className="mt-2 text-xs text-slate-500">
                    <span className="font-semibold">Pembahasan:</span>{' '}
                    <MathText text={q.explanation_text} />
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Dynamic Text / Image Question Form */}
      {showForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">
              {editingQuestion ? `Edit Soal #${editingQuestion.order_number}` : 'Tambah Soal Baru'}
            </h2>
            <span className="text-xs text-slate-500">
              Soal & jawaban mendukung teks, gambar, atau keduanya
            </span>
          </div>

          {formError && (
            <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{formError}</div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Sub-Kategori</label>
              <input
                required
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value)}
                placeholder="TWK / TIU / TKP / Penalaran Umum"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Nomor Urut</label>
              <input
                type="number"
                min={1}
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Pertanyaan Teks & Gambar */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-600">
              Pertanyaan (Teks dan/atau Gambar)
            </label>
            <textarea
              rows={3}
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="Tulis teks pertanyaan (opsional jika menggunakan gambar)..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={questionImageUrl}
                onChange={(e) => setQuestionImageUrl(e.target.value)}
                placeholder="URL Gambar Soal (atau klik Upload Gambar)"
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                {uploadingTarget === 'question' ? (
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                ) : (
                  <ImagePlus className="h-4 w-4 text-blue-600" />
                )}
                Upload Gambar (Maks. 500 KB)
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleUploadImage('question', e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            {questionImageUrl && (
              <div className="space-y-2">
                <div className="relative inline-block">
                  <img
                    src={questionImageUrl}
                    alt="Preview soal"
                    className="max-h-44 rounded-xl border border-slate-200 bg-white object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setQuestionImageUrl('')}
                    className="absolute -right-2 -top-2 rounded-full bg-red-600 p-1 text-white shadow"
                    title="Hapus gambar soal"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
                <input
                  type="text"
                  value={questionImageCaption}
                  onChange={(e) => setQuestionImageCaption(e.target.value)}
                  placeholder="Teks penjelasan / keterangan gambar (opsional, misal: Perhatikan grafik di atas...)"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
            )}
          </div>

          {/* Pilihan Jawaban Teks & Gambar */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-600">
              Pilihan Jawaban (Pilih satu yang benar, atur bobot, isi teks dan/atau gambar)
            </label>
            {OPTION_LABELS.map((label, idx) => {
              const targetKey = `opt-${idx}`;
              return (
                <div
                  key={label}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="radio"
                      name="correctOption"
                      checked={correctIndex === idx}
                      onChange={() => setCorrectIndex(idx)}
                      title="Tandai sebagai jawaban benar"
                    />
                    <span className="w-6 font-bold text-sm">{label}.</span>
                    <input
                      value={optionTexts[idx]}
                      onChange={(e) => {
                        const next = [...optionTexts];
                        next[idx] = e.target.value;
                        setOptionTexts(next);
                      }}
                      placeholder={`Teks opsi ${label} (opsional jika pakai gambar)`}
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                    <input
                      type="number"
                      value={optionWeights[idx]}
                      onChange={(e) => {
                        const next = [...optionWeights];
                        next[idx] = Number(e.target.value);
                        setOptionWeights(next);
                      }}
                      title="Bobot Skor"
                      className="w-20 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pl-8">
                    <input
                      type="text"
                      value={optionImages[idx]}
                      onChange={(e) => {
                        const next = [...optionImages];
                        next[idx] = e.target.value;
                        setOptionImages(next);
                      }}
                      placeholder={`URL Gambar opsi ${label}`}
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                      {uploadingTarget === targetKey ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                      ) : (
                        <ImagePlus className="h-3.5 w-3.5 text-blue-600" />
                      )}
                      Gambar
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          handleUploadImage(idx, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  {optionImages[idx] && (
                    <div className="relative ml-8 inline-block">
                      <img
                        src={optionImages[idx]}
                        alt={`Preview opsi ${label}`}
                        className="max-h-28 rounded-lg border border-slate-200 bg-white object-contain"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setOptionImages((prev) => {
                            const next = [...prev];
                            next[idx] = '';
                            return next;
                          })
                        }
                        className="absolute -right-2 -top-2 rounded-full bg-red-600 p-0.5 text-white shadow"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Pembahasan</label>
            <textarea
              rows={2}
              value={explanationText}
              onChange={(e) => setExplanationText(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={resetForm}>
              Batal
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending}>
              {editingQuestion ? 'Simpan Perubahan' : 'Simpan Soal'}
            </Button>
          </div>
        </form>
      )}

      {questionsQuery.isLoading && <LoadingSpinner />}
      {questionsQuery.isError && (
        <ErrorState
          message={(questionsQuery.error as Error)?.message}
          onRetry={() => questionsQuery.refetch()}
        />
      )}

      {questionsQuery.data && (
        <div className="space-y-3">
          {questionsQuery.data.map((q) => (
            <div
              key={q.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-white">
                    #{q.order_number}
                  </span>
                  <Badge variant="blue">{q.sub_category}</Badge>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditQuestion(q)}
                    className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50"
                    title="Edit soal"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Hapus soal #${q.order_number}?`)) {
                        deleteMutation.mutate(q.id);
                      }
                    }}
                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                    title="Hapus soal"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {q.question_text && (
                <p className="text-sm text-slate-800">
                  <MathText text={q.question_text} />
                </p>
              )}
              {q.image_url && (
                <figure className="mt-2">
                  <img
                    src={q.image_url}
                    alt={`Gambar soal ${q.order_number}`}
                    className="max-h-48 rounded-xl border border-slate-200 object-contain"
                  />
                  {q.image_caption && (
                    <figcaption className="mt-1.5 text-xs italic text-slate-500">
                      {q.image_caption}
                    </figcaption>
                  )}
                </figure>
              )}

              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {q.options?.map((opt) => (
                  <div
                    key={opt.id}
                    className={`rounded-lg border px-2.5 py-1.5 ${
                      opt.is_correct
                        ? 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-800'
                        : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    <span>
                      {opt.option_label}. <MathText text={opt.option_text} />
                    </span>
                    {opt.image_url && (
                      <img
                        src={opt.image_url}
                        alt={`Opsi ${opt.option_label}`}
                        className="mt-1.5 max-h-20 rounded border border-slate-200 bg-white object-contain"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
