import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Award,
  BookOpen,
  Clock,
  FileQuestion,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { participantApi } from '../api/participantApi';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { ErrorState } from '@/shared/components/ErrorState';
import { EmptyState } from '@/shared/components/EmptyState';
import { Badge } from '@/shared/components/Badge';
import { Button } from '@/shared/components/Button';
import { Seo } from '@/shared/components/Seo';
import { formatDateTime } from '@/shared/utils/formatters';

export function MyTryoutsPage() {
  const navigate = useNavigate();
  const [startingId, setStartingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['my-tryouts'],
    queryFn: participantApi.getMyTryouts,
  });

  const startMutation = useMutation({
    mutationFn: (enrollmentId: number) => participantApi.startExam(enrollmentId),
    onSuccess: (attempt) => {
      setStartingId(null);
      navigate(`/ujian/${attempt.id}`);
    },
    onError: (err: Error) => {
      setStartingId(null);
      setActionError(err.message);
    },
  });

  const handleStart = (enrollmentId: number) => {
    setActionError(null);
    setStartingId(enrollmentId);
    startMutation.mutate(enrollmentId);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <Seo title="Paket Tryout Saya" noIndex />
      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Paket Tryout Saya</h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola ujian yang sudah terdaftar, lanjutkan sesi, dan lihat hasil pembahasan
          </p>
        </div>
        <Link to="/program">
          <Button variant="outline">Cari Paket Lainnya</Button>
        </Link>
      </div>

      {actionError && (
        <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      )}

      {isLoading && <LoadingSpinner label="Memuat paket terdaftar..." />}
      {isError && <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />}

      {data && data.length === 0 && (
        <EmptyState
          title="Belum ada paket tryout terdaftar"
          description="Jelajahi katalog program dan klaim paket gratis pertamamu."
          action={
            <Link to="/program">
              <Button>Jelajahi Paket Tryout</Button>
            </Link>
          }
        />
      )}

      {data && data.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2">
          {data.map((enrollment) => {
            const pkg = enrollment.package;
            const attempts = enrollment.exam_attempts || [];
            const inProgressAttempt = attempts.find(
              (a) => a.status === 'in_progress' || a.status === 'paused'
            );
            const completedAttempts = attempts.filter((a) => a.status === 'completed');
            const latestCompleted = completedAttempts[0];

            const statusBadge =
              enrollment.status === 'active' ? (
                <Badge variant="green">Aktif</Badge>
              ) : enrollment.status === 'expired' ? (
                <Badge variant="amber">Kedaluwarsa</Badge>
              ) : (
                <Badge variant="red">Dicabut</Badge>
              );

            return (
              <div
                key={enrollment.id}
                className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {pkg?.category && <Badge variant="blue">{pkg.category.name}</Badge>}
                      {statusBadge}
                      {inProgressAttempt?.status === 'paused' && (
                        <Badge variant="amber">Dijeda</Badge>
                      )}
                    </div>
                    <span className="text-xs text-slate-400">
                      Terdaftar: {formatDateTime(enrollment.enrolled_at)}
                    </span>
                  </div>

                  <h2 className="text-xl font-bold text-slate-900">
                    {pkg?.title || `Paket #${enrollment.package_id}`}
                  </h2>

                  {pkg && (
                    <div className="mt-3 flex flex-wrap gap-4 text-xs font-medium text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <FileQuestion className="h-4 w-4 text-blue-500" />
                        {pkg.total_questions} Soal
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-blue-500" />
                        {pkg.duration_minutes} Menit
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <BookOpen className="h-4 w-4 text-blue-500" />
                        {completedAttempts.length}x Selesai
                      </span>
                    </div>
                  )}

                  {completedAttempts.length > 0 && (
                    <div className="mt-4 space-y-2 rounded-2xl bg-slate-50 p-3.5 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                          <Award className="h-4 w-4 text-amber-500" />
                          Riwayat Nilai ({completedAttempts.length}x)
                        </span>
                        <span className="text-xs font-bold text-blue-700">
                          Terbaru: {latestCompleted?.total_score}
                        </span>
                      </div>
                      <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                        {completedAttempts.map((att, idx) => (
                          <div
                            key={att.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-bold text-slate-800">
                                Percobaan #{completedAttempts.length - idx}
                              </span>
                              <span className="ml-2 text-slate-400">
                                {formatDateTime(att.finished_at || att.started_at)}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-2.5">
                              <span className="font-extrabold text-blue-700">
                                {att.total_score}
                              </span>
                              <Link
                                to={`/ujian/${att.id}/hasil`}
                                className="font-semibold text-blue-600 hover:underline"
                              >
                                Pembahasan →
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
                  {enrollment.status === 'active' && (
                    <>
                      {inProgressAttempt ? (
                        <Button
                          onClick={() => navigate(`/ujian/${inProgressAttempt.id}`)}
                          leftIcon={<Play className="h-4 w-4" />}
                          className="flex-1"
                        >
                          Lanjutkan Ujian
                        </Button>
                      ) : !latestCompleted || pkg?.is_retake_allowed ? (
                        <Button
                          onClick={() => handleStart(enrollment.id)}
                          isLoading={startingId === enrollment.id}
                          leftIcon={
                            latestCompleted ? (
                              <RotateCcw className="h-4 w-4" />
                            ) : (
                              <Play className="h-4 w-4" />
                            )
                          }
                          className="flex-1"
                        >
                          {latestCompleted ? 'Kerjakan Ulang' : 'Mulai Tryout'}
                        </Button>
                      ) : null}
                    </>
                  )}

                  {latestCompleted && (
                    <Link to={`/ujian/${latestCompleted.id}/hasil`} className="flex-1">
                      <Button variant="outline" className="w-full">
                        Hasil & Pembahasan
                      </Button>
                    </Link>
                  )}

                  {pkg && (
                    <Link to={`/tryouts/${pkg.id}/leaderboard`}>
                      <Button
                        variant="ghost"
                        size="md"
                        title="Peringkat Nasional"
                        leftIcon={<Trophy className="h-4 w-4 text-amber-500" />}
                      >
                        Ranking
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

