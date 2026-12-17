import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Grid,
  Pause,
  Play,
  Send,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { participantApi, type SaveAnswerPayload } from '@/features/participant/api/participantApi';
import { ENDPOINTS } from '@/shared/api/endpoints';
import { useAuthStore } from '@/shared/store/useAuthStore';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { MathText } from '@/shared/components/MathText';
import { ErrorState } from '@/shared/components/ErrorState';
import { Button } from '@/shared/components/Button';
import { Seo } from '@/shared/components/Seo';
import { formatCountdown } from '@/shared/utils/formatters';

interface LocalAnswer {
  selected_option_id: number | null;
  is_flagged: boolean;
}

export function ExamRunnerPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, LocalAnswer>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'saving' | 'pending'>('synced');
  const [showGridMobile, setShowGridMobile] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isPausing, setIsPausing] = useState(false);
  const [isResuming, setIsResuming] = useState(false);
  const [pauseError, setPauseError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const retryQueueRef = useRef<Map<number, SaveAnswerPayload>>(new Map());
  const autoSubmittedRef = useRef(false);
  const backupKey = `exam_backup_${attemptId}`;

  const syncQuery = useQuery({
    queryKey: ['exam-sync', attemptId],
    queryFn: () => participantApi.syncExam(attemptId!),
    enabled: Boolean(attemptId),
    refetchOnWindowFocus: false,
  });

  // Initialize answers & timer from server sync + local backup
  useEffect(() => {
    const data = syncQuery.data;
    if (!data) return;

    if (data.status === 'completed') {
      navigate(`/ujian/${attemptId}/hasil`, { replace: true });
      return;
    }

    const merged: Record<number, LocalAnswer> = {};
    if (data.saved_answers) {
      for (const [qIdStr, val] of Object.entries(data.saved_answers)) {
        merged[Number(qIdStr)] = {
          selected_option_id: val.selected_option_id,
          is_flagged: val.is_flagged,
        };
      }
    }

    try {
      const rawBackup = localStorage.getItem(backupKey);
      if (rawBackup) {
        const parsed = JSON.parse(rawBackup) as Record<number, LocalAnswer>;
        Object.assign(merged, parsed);
      }
    } catch {
      // Ignore corrupt backup
    }

    setAnswers(merged);
    setRemainingSeconds(data.remaining_seconds);
    setIsPaused(data.status === 'paused');
  }, [syncQuery.data, attemptId, backupKey, navigate]);

  const flushRetryQueue = useCallback(async () => {
    if (!attemptId || retryQueueRef.current.size === 0 || !navigator.onLine) return;
    setSyncStatus('saving');
    const entries = Array.from(retryQueueRef.current.entries());
    for (const [qId, payload] of entries) {
      try {
        await participantApi.saveAnswer(attemptId, payload);
        retryQueueRef.current.delete(qId);
      } catch {
        // Keep in queue for next retry
      }
    }
    setSyncStatus(retryQueueRef.current.size === 0 ? 'synced' : 'pending');
  }, [attemptId]);

  // Network listeners + periodic retry flush
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      flushRetryQueue();
    };
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    const interval = setInterval(flushRetryQueue, 10000);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      clearInterval(interval);
    };
  }, [flushRetryQueue]);

  const handleFinalSubmit = useCallback(async () => {
    if (!attemptId || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await flushRetryQueue();
      await participantApi.submitExam(attemptId);
      localStorage.removeItem(backupKey);
      navigate(`/ujian/${attemptId}/hasil`, { replace: true });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal mengirim jawaban ujian');
      setIsSubmitting(false);
    }
  }, [attemptId, backupKey, flushRetryQueue, isSubmitting, navigate]);

  const handlePause = useCallback(async () => {
    if (!attemptId || isPausing || isPaused || isSubmitting) return;
    setIsPausing(true);
    setPauseError(null);
    try {
      await flushRetryQueue();
      const updated = await participantApi.pauseExam(attemptId);
      setRemainingSeconds(updated.remaining_seconds ?? remainingSeconds);
      setIsPaused(true);
    } catch (err) {
      setPauseError(err instanceof Error ? err.message : 'Gagal menjeda ujian');
    } finally {
      setIsPausing(false);
    }
  }, [attemptId, flushRetryQueue, isPaused, isPausing, isSubmitting, remainingSeconds]);

  const handleResume = useCallback(async () => {
    if (!attemptId || isResuming) return;
    setIsResuming(true);
    setPauseError(null);
    try {
      const updated = await participantApi.resumeExam(attemptId);
      const nextRemaining = Math.max(
        0,
        Math.floor((new Date(updated.expires_at).getTime() - Date.now()) / 1000)
      );
      setRemainingSeconds(nextRemaining);
      setIsPaused(false);
    } catch (err) {
      setPauseError(err instanceof Error ? err.message : 'Gagal melanjutkan ujian');
    } finally {
      setIsResuming(false);
    }
  }, [attemptId, isResuming]);

  // Auto-pause when participant leaves/closes browser directly during active exam
  useEffect(() => {
    if (!attemptId || isPaused || isSubmitting || syncQuery.data?.status === 'completed') {
      return;
    }

    const handlePageHide = () => {
      const token = useAuthStore.getState().token;
      if (!token) return;
      const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api/v1';
      void fetch(`${baseUrl}${ENDPOINTS.EXAM_PAUSE(attemptId)}`, {
        method: 'POST',
        keepalive: true,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    };

    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, [attemptId, isPaused, isSubmitting, syncQuery.data?.status]);

  // Countdown timer
  useEffect(() => {
    if (remainingSeconds === null || isPaused) return;
    if (remainingSeconds <= 0) {
      if (!autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        handleFinalSubmit();
      }
      return;
    }

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);

    return () => clearInterval(timer);
  }, [remainingSeconds, isPaused, handleFinalSubmit]);

  const persistAnswer = useCallback(
    async (questionId: number, nextState: LocalAnswer) => {
      if (!attemptId) return;
      setAnswers((prev) => {
        const updated = { ...prev, [questionId]: nextState };
        try {
          localStorage.setItem(backupKey, JSON.stringify(updated));
        } catch {
          // Ignore storage quota errors
        }
        return updated;
      });

      const payload: SaveAnswerPayload = {
        question_id: questionId,
        selected_option_id: nextState.selected_option_id,
        is_flagged: nextState.is_flagged,
      };

      setSyncStatus('saving');
      try {
        await participantApi.saveAnswer(attemptId, payload);
        retryQueueRef.current.delete(questionId);
        setSyncStatus(retryQueueRef.current.size === 0 ? 'synced' : 'pending');
      } catch {
        retryQueueRef.current.set(questionId, payload);
        setSyncStatus('pending');
      }
    },
    [attemptId, backupKey]
  );

  const questions = syncQuery.data?.questions ?? [];
  const currentQuestion = questions[currentIndex];

  const stats = useMemo(() => {
    let answered = 0;
    let flagged = 0;
    for (const q of questions) {
      const ans = answers[q.id];
      if (ans?.selected_option_id) answered++;
      if (ans?.is_flagged) flagged++;
    }
    return {
      total: questions.length,
      answered,
      flagged,
      unanswered: Math.max(0, questions.length - answered),
    };
  }, [questions, answers]);

  if (syncQuery.isLoading) return <LoadingSpinner label="Menyiapkan lembar ujian..." />;
  if (syncQuery.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <ErrorState
          message={(syncQuery.error as Error)?.message || 'Gagal memuat sesi ujian'}
          onRetry={() => syncQuery.refetch()}
        />
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <ErrorState message="Soal belum tersedia untuk paket ini." />
      </div>
    );
  }

  const currentAnswer = answers[currentQuestion.id] ?? {
    selected_option_id: null,
    is_flagged: false,
  };

  const isLowTime = remainingSeconds !== null && remainingSeconds <= 300;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      <Seo title="Ruang Ujian CAT" noIndex />
      {/* Sticky Exam Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white shadow-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-blue-600 px-3 py-1 text-xs font-bold text-white">
              CAT Tryout
            </span>
            <span className="hidden text-sm font-semibold text-slate-700 sm:inline">
              Soal {currentIndex + 1} dari {questions.length}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Sync Status Pill */}
            <div
              className={`hidden items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold sm:inline-flex ${
                !isOnline || syncStatus === 'pending'
                  ? 'bg-amber-50 text-amber-700'
                  : syncStatus === 'saving'
                    ? 'bg-blue-50 text-blue-700'
                    : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {!isOnline ? (
                <>
                  <WifiOff className="h-3.5 w-3.5" /> Offline (Tersimpan Lokal)
                </>
              ) : syncStatus === 'pending' ? (
                <>
                  <AlertCircle className="h-3.5 w-3.5" /> Menunggu Sinkronisasi
                </>
              ) : syncStatus === 'saving' ? (
                <>
                  <Wifi className="h-3.5 w-3.5 animate-pulse" /> Menyimpan...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Tersimpan
                </>
              )}
            </div>

            {/* Countdown Timer */}
            <div
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 font-mono text-sm font-bold ${
                isLowTime ? 'bg-red-600 text-white animate-pulse' : 'bg-slate-900 text-white'
              }`}
            >
              <Clock className="h-4 w-4" />
              {remainingSeconds !== null ? formatCountdown(remainingSeconds) : '--:--'}
            </div>

            <Button
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setShowGridMobile(true)}
              leftIcon={<Grid className="h-4 w-4" />}
            >
              Nomor
            </Button>

            <Button
              variant="outline"
              size="sm"
              isLoading={isPausing}
              onClick={handlePause}
              leftIcon={<Pause className="h-4 w-4" />}
            >
              Jeda
            </Button>

            <Button
              variant="danger"
              size="sm"
              onClick={() => setShowSubmitModal(true)}
              leftIcon={<Send className="h-4 w-4" />}
            >
              Selesai
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-4 lg:px-8">
        {/* Question Card */}
        <div className="lg:col-span-3 flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 text-sm font-bold text-white">
                  {currentIndex + 1}
                </span>
                <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
                  {currentQuestion.sub_category || 'Umum'}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  persistAnswer(currentQuestion.id, {
                    ...currentAnswer,
                    is_flagged: !currentAnswer.is_flagged,
                  })
                }
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  currentAnswer.is_flagged
                    ? 'border-amber-400 bg-amber-50 text-amber-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                {currentAnswer.is_flagged ? 'Ditandai Ragu-ragu' : 'Tandai Ragu-ragu'}
              </button>
            </div>

            {currentQuestion.question_text && (
              <div className="prose max-w-none text-base leading-relaxed text-slate-800">
                <MathText text={currentQuestion.question_text} />
              </div>
            )}

            {currentQuestion.image_url && (
              <figure className="mt-4">
                <img
                  src={currentQuestion.image_url}
                  alt={`Gambar soal ${currentIndex + 1}`}
                  className="max-h-72 rounded-2xl border border-slate-200 object-contain"
                />
                {currentQuestion.image_caption && (
                  <figcaption className="mt-2 rounded-xl bg-slate-50 px-3.5 py-2 text-xs leading-relaxed text-slate-600">
                    {currentQuestion.image_caption}
                  </figcaption>
                )}
              </figure>
            )}

            {/* Options */}
            <div className="mt-6 space-y-3">
              {currentQuestion.options.map((opt) => {
                const isSelected = currentAnswer.selected_option_id === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      persistAnswer(currentQuestion.id, {
                        ...currentAnswer,
                        selected_option_id: opt.id,
                      })
                    }
                    className={`flex w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/20'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                        isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {opt.option_label}
                    </span>
                    <div className="flex-1 text-sm leading-relaxed text-slate-800">
                      {opt.option_text && (
                        <p>
                          <MathText text={opt.option_text} />
                        </p>
                      )}
                      {opt.image_url && (
                        <img
                          src={opt.image_url}
                          alt={`Opsi ${opt.option_label}`}
                          className={`${opt.option_text ? 'mt-2 ' : ''}max-h-40 rounded-lg object-contain`}
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Prev / Next Controls */}
          <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
            <Button
              variant="outline"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              leftIcon={<ChevronLeft className="h-4 w-4" />}
            >
              Sebelumnya
            </Button>

            {currentIndex < questions.length - 1 ? (
              <Button
                onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
              >
                Selanjutnya
                <ChevronRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button variant="danger" onClick={() => setShowSubmitModal(true)}>
                Kumpulkan Ujian
              </Button>
            )}
          </div>
        </div>

        {/* Desktop Question Navigation Grid */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">Navigasi Soal</h2>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px] font-semibold">
              <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
                {stats.answered} Dijawab
              </div>
              <div className="rounded-lg bg-amber-50 p-2 text-amber-700">
                {stats.flagged} Ragu
              </div>
              <div className="rounded-lg bg-slate-100 p-2 text-slate-600">
                {stats.unanswered} Kosong
              </div>
            </div>

            <div className="mt-4 grid max-h-[55vh] grid-cols-5 gap-2 overflow-y-auto pr-1">
              {questions.map((q, idx) => {
                const ans = answers[q.id];
                const isCurrent = idx === currentIndex;
                let colorClass = 'bg-slate-100 text-slate-700 hover:bg-slate-200';
                if (ans?.is_flagged) {
                  colorClass = 'bg-amber-400 text-slate-950';
                } else if (ans?.selected_option_id) {
                  colorClass = 'bg-emerald-600 text-white';
                }
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`h-9 rounded-lg text-xs font-bold transition ${colorClass} ${
                      isCurrent ? 'ring-2 ring-blue-600 ring-offset-2' : ''
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Grid Drawer */}
      {showGridMobile && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50 lg:hidden">
          <div className="w-full rounded-t-3xl bg-white p-6 max-h-[80vh] overflow-y-auto">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Navigasi Soal</h3>
              <button
                type="button"
                onClick={() => setShowGridMobile(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const ans = answers[q.id];
                const isCurrent = idx === currentIndex;
                let colorClass = 'bg-slate-100 text-slate-700';
                if (ans?.is_flagged) colorClass = 'bg-amber-400 text-slate-950';
                else if (ans?.selected_option_id) colorClass = 'bg-emerald-600 text-white';
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setCurrentIndex(idx);
                      setShowGridMobile(false);
                    }}
                    className={`h-10 rounded-lg text-xs font-bold ${colorClass} ${
                      isCurrent ? 'ring-2 ring-blue-600 ring-offset-1' : ''
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
            <h3 className="text-xl font-extrabold text-slate-900">Kumpulkan Ujian Sekarang?</h3>
            <p className="mt-2 text-sm text-slate-600">
              Pastikan kamu sudah memeriksa kembali seluruh jawaban. Setelah dikumpulkan, ujian
              tidak dapat diubah lagi.
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3 text-center text-xs font-semibold">
              <div>
                <p className="text-lg font-extrabold text-emerald-600">{stats.answered}</p>
                <p className="text-slate-500">Dijawab</p>
              </div>
              <div>
                <p className="text-lg font-extrabold text-amber-600">{stats.flagged}</p>
                <p className="text-slate-500">Ragu-ragu</p>
              </div>
              <div>
                <p className="text-lg font-extrabold text-slate-600">{stats.unanswered}</p>
                <p className="text-slate-500">Kosong</p>
              </div>
            </div>

            {submitError && (
              <div className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">{submitError}</div>
            )}

            <div className="mt-6 flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                disabled={isSubmitting}
                onClick={() => setShowSubmitModal(false)}
              >
                Periksa Lagi
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                isLoading={isSubmitting}
                onClick={handleFinalSubmit}
              >
                Ya, Kumpulkan
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Paused Overlay */}
      {isPaused && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
              <Pause className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-xl font-extrabold text-slate-900">Ujian Sedang Dijeda</h3>
            <p className="mt-1.5 text-sm text-slate-500">
              Timer dihentikan sementara dan jawaban Anda sudah tersimpan aman. Tekan{' '}
              <strong>Lanjutkan Ujian</strong> saat siap melanjutkan.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-4 text-xs">
              <div>
                <p className="font-semibold text-slate-500">Sisa Waktu</p>
                <p className="mt-1 font-mono text-lg font-extrabold text-slate-900">
                  {remainingSeconds !== null ? formatCountdown(remainingSeconds) : '--:--'}
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-500">Sudah Dijawab</p>
                <p className="mt-1 text-lg font-extrabold text-emerald-700">
                  {stats.answered} / {stats.total}
                </p>
              </div>
            </div>

            {pauseError && (
              <div className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">{pauseError}</div>
            )}

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => navigate('/dashboard')}
              >
                Ke Paket Saya
              </Button>
              <Button
                className="flex-1"
                isLoading={isResuming}
                onClick={handleResume}
                leftIcon={<Play className="h-4 w-4" />}
              >
                Lanjutkan Ujian
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

