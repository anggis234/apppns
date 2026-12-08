import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Medal, Trophy } from 'lucide-react';
import { participantApi } from '@/features/participant/api/participantApi';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { ErrorState } from '@/shared/components/ErrorState';
import { EmptyState } from '@/shared/components/EmptyState';
import { Badge } from '@/shared/components/Badge';
import { Seo } from '@/shared/components/Seo';
import { formatDateTime } from '@/shared/utils/formatters';

export function LeaderboardPage() {
  const { packageId } = useParams<{ packageId: string }>();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['leaderboard', packageId],
    queryFn: () => participantApi.getLeaderboard(packageId!),
    enabled: Boolean(packageId),
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Seo title="Peringkat Nasional" noIndex />
      <Link
        to="/dashboard"
        className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-600"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke Paket Saya
      </Link>

      <div className="mb-8 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
          <Trophy className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Peringkat Nasional (Leaderboard)
          </h1>
          <p className="text-sm text-slate-500">Top 50 skor terbaik peserta pada paket tryout ini</p>
        </div>
      </div>

      {isLoading && <LoadingSpinner label="Memuat peringkat..." />}
      {isError && <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />}
      {data && data.length === 0 && (
        <EmptyState
          title="Belum ada peserta yang menyelesaikan tryout ini"
          description="Jadilah yang pertama menyelesaikan ujian untuk masuk ke papan peringkat."
        />
      )}

      {data && data.length > 0 && (
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Rank</th>
                  <th className="px-5 py-3.5">Peserta</th>
                  <th className="px-5 py-3.5">Target</th>
                  <th className="px-5 py-3.5">Total Skor</th>
                  <th className="px-5 py-3.5">Waktu Selesai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((entry) => (
                  <tr key={`${entry.rank}-${entry.user_id}`} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 font-extrabold text-slate-900">
                      <span className="inline-flex items-center gap-1.5">
                        {entry.rank <= 3 && (
                          <Medal
                            className={`h-4 w-4 ${
                              entry.rank === 1
                                ? 'text-amber-500'
                                : entry.rank === 2
                                  ? 'text-slate-400'
                                  : 'text-amber-700'
                            }`}
                          />
                        )}
                        #{entry.rank}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-900">{entry.full_name}</td>
                    <td className="px-5 py-4">
                      <Badge variant="blue">{entry.target_exam || '-'}</Badge>
                    </td>
                    <td className="px-5 py-4 text-base font-extrabold text-blue-700">
                      {entry.total_score}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-500">
                      {formatDateTime(entry.finished_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

