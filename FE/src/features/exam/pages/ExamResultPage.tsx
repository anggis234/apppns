import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  PlayCircle,
  Trophy,
  XCircle,
} from 'lucide-react';
import { participantApi } from '@/features/participant/api/participantApi';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { ErrorState } from '@/shared/components/ErrorState';
import { Badge } from '@/shared/components/Badge';
import { Button } from '@/shared/components/Button';
import { Seo } from '@/shared/components/Seo';
import { formatDateTime } from '@/shared/utils/formatters';

export function ExamResultPage() {
  const { attemptId } = useParams<{ attemptId: string }>();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['exam-result', attemptId],
    queryFn: () => participantApi.getExamResult(attemptId!),
    enabled: Boolean(attemptId),
  });

  if (isLoading) return <LoadingSpinner label="Menghitung dan memuat hasil ujian..." />;
  if (isError || !data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <ErrorState
          message={(error as Error)?.message || 'Hasil ujian tidak ditemukan'}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const subtests = data.subtest_scores || {};
  const isPassed = typeof subtests.is_passed === 'boolean' ? subtests.is_passed : null;
  const subtestDetails = data.subtest_details || [];
  const subtestEntries = Object.entries(subtests).filter(([k]) => k !== 'is_passed');

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Seo title="Hasil Ujian" noIndex />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-600"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke Paket Saya
        </Link>
        <Link to={`/tryouts/${data.package_id}/leaderboard`}>
          <Button variant="outline" size="sm" leftIcon={<Trophy className="h-4 w-4 text-amber-500" />}>
            Lihat Peringkat Nasional
          </Button>
        </Link>
      </div>

      {/* Score Summary Card */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2.5">
              <Badge variant="blue">Hasil Tryout</Badge>
              {isPassed !== null && (
                <Badge variant={isPassed ? 'green' : 'red'}>
                  {isPassed ? 'Lulus Passing Grade' : 'Belum Memenuhi Passing Grade'}
                </Badge>
              )}
            </div>
            <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Ringkasan Nilai & Pembahasan
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Selesai dikerjakan: {formatDateTime(data.finished_at)}
            </p>
          </div>

          <div className="flex items-center gap-4 rounded-2xl bg-blue-50 px-6 py-4">
            <Award className="h-10 w-10 shrink-0 text-blue-600" />
            <div>
              <p className="text-xs font-semibold uppercase text-blue-700">
                {data.scoring_type === 'skd_cpns' ? 'Total Nilai SKD' : 'Total Poin'}
              </p>
              <div className="flex items-baseline gap-1.5">
                <p className="text-3xl font-extrabold text-blue-900">{data.total_score}</p>
                {typeof data.max_total_score === 'number' && data.max_total_score > 0 && (
                  <span className="text-sm font-semibold text-blue-700">
                    / {data.max_total_score}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] font-medium text-blue-700/80">
                {data.scoring_type === 'skd_cpns' && subtestDetails.length > 0
                  ? `${subtestDetails.map((s) => `${s.sub_category} (${s.score})`).join(' + ')} = ${data.total_score}`
                  : 'Akumulasi poin seluruh sub bab'}
              </p>
            </div>
          </div>
        </div>

        {subtestDetails.length > 0 ? (
          <div className="mt-6 border-t border-slate-100 pt-6">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              Rincian Poin per Sub Bab
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {subtestDetails.map((sub) => (
                <div
                  key={sub.sub_category}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase text-slate-600">{sub.sub_category}</p>
                    {typeof sub.is_passed === 'boolean' && (
                      <Badge variant={sub.is_passed ? 'green' : 'red'}>
                        {sub.is_passed ? 'Lulus' : 'Belum Lulus'}
                      </Badge>
                    )}
                  </div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <p className="text-2xl font-extrabold text-slate-900">{sub.score}</p>
                    <span className="text-xs font-semibold text-slate-500">
                      / {sub.max_score} poin
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      Benar: <strong className="text-slate-700">{sub.correct_count}</strong> /{' '}
                      {sub.total_questions} soal
                    </span>
                    {typeof sub.passing_grade === 'number' && (
                      <span>Min. {sub.passing_grade}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          subtestEntries.length > 0 && (
            <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-6 sm:grid-cols-4">
              {subtestEntries.map(([key, val]) => (
                <div key={key} className="rounded-2xl bg-slate-50 p-4 text-center">
                  <p className="text-xs font-semibold uppercase text-slate-500">{key}</p>
                  <p className="mt-1 text-xl font-extrabold text-slate-900">{String(val)}</p>
                </div>
              ))}
            </div>
          )
        )}
      </div>

      {/* Question Discussions */}
      <div className="mt-10 space-y-5">
        <h2 className="text-xl font-extrabold text-slate-900">
          Pembahasan Soal ({data.questions.length} Soal)
        </h2>

        {data.questions.map((item, idx) => {
          const q = item.question;
          const options = q.options || [];
          const selectedOpt = options.find((o) => o.id === item.selected_option_id);
          const isCorrect = selectedOpt?.is_correct ?? false;

          return (
            <div
              key={q.id}
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-xs font-bold text-white">
                    {idx + 1}
                  </span>
                  <Badge variant="blue">{q.sub_category || 'Umum'}</Badge>
                </div>
                <div className="flex items-center gap-2">
                  {!item.selected_option_id ? (
                    <Badge variant="slate">Tidak Dijawab (0 poin)</Badge>
                  ) : isCorrect ? (
                    <Badge variant="green">
                      <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Benar (+{item.earned_score} poin)
                    </Badge>
                  ) : item.earned_score > 0 ? (
                    <Badge variant="amber">
                      <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Poin (+{item.earned_score})
                    </Badge>
                  ) : (
                    <Badge variant="red">
                      <XCircle className="mr-1 h-3.5 w-3.5" /> Salah (0 poin)
                    </Badge>
                  )}
                </div>
              </div>

              {q.question_text && (
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-800">
                  {q.question_text}
                </p>
              )}
              {q.image_url && (
                <figure className="mt-3">
                  <img
                    src={q.image_url}
                    alt={`Gambar soal ${idx + 1}`}
                    className="max-h-64 rounded-2xl border border-slate-200 object-contain"
                  />
                  {q.image_caption && (
                    <figcaption className="mt-1.5 text-xs italic text-slate-500">
                      {q.image_caption}
                    </figcaption>
                  )}
                </figure>
              )}

              <div className="mt-4 space-y-2">
                {options.map((opt) => {
                  const isUserChoice = item.selected_option_id === opt.id;
                  let style = 'border-slate-200 bg-white text-slate-700';
                  if (opt.is_correct) {
                    style = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-medium';
                  } else if (isUserChoice && !opt.is_correct) {
                    style = 'border-red-400 bg-red-50 text-red-900';
                  }

                  return (
                    <div
                      key={opt.id}
                      className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${style}`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="font-bold">{opt.option_label}.</span>
                        <div className="space-y-1.5">
                          {opt.option_text && <span>{opt.option_text}</span>}
                          {opt.image_url && (
                            <img
                              src={opt.image_url}
                              alt={`Gambar opsi ${opt.option_label}`}
                              className="max-h-36 rounded-lg border border-slate-200 bg-white object-contain"
                            />
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 text-xs">
                        {opt.score_weight > 0 && (
                          <span className="rounded bg-white/80 px-1.5 py-0.5 font-semibold">
                            Bobot {opt.score_weight}
                          </span>
                        )}
                        {isUserChoice && <span className="font-bold">(Jawabanmu)</span>}
                      </div>
                    </div>
                  );
                })}
              </div>

              {(q.explanation_text || q.explanation_video_url) && (
                <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/70 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-800">
                    Pembahasan
                  </p>
                  {q.explanation_text && (
                    <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                      {q.explanation_text}
                    </p>
                  )}
                  {q.explanation_video_url && (
                    <a
                      href={q.explanation_video_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:underline"
                    >
                      <PlayCircle className="h-4 w-4" /> Tonton Video Pembahasan
                    </a>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

