import { useQuery } from '@tanstack/react-query';
import { Mail, Phone, Shield, Target, User as UserIcon } from 'lucide-react';
import { authApi } from '@/features/auth/api/authApi';
import { useAuthStore } from '@/shared/store/useAuthStore';
import { LoadingSpinner } from '@/shared/components/LoadingSpinner';
import { Badge } from '@/shared/components/Badge';
import { Seo } from '@/shared/components/Seo';
import { formatDate } from '@/shared/utils/formatters';

export function ProfilePage() {
  const { user, setUser } = useAuthStore();

  const { isLoading } = useQuery({
    queryKey: ['auth-me'],
    queryFn: async () => {
      const me = await authApi.me();
      setUser(me);
      return me;
    },
  });

  if (isLoading && !user) return <LoadingSpinner label="Memuat profil..." />;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <Seo title="Profil Akun" noIndex />
      <h1 className="mb-6 text-3xl font-extrabold text-slate-900">Profil Akun</h1>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-start gap-5 border-b border-slate-100 pb-6 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white">
            <UserIcon className="h-8 w-8" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-bold text-slate-900">{user?.full_name}</h2>
              <Badge variant={user?.role === 'admin' ? 'purple' : 'blue'}>
                {user?.role === 'admin' ? 'Administrator' : 'Peserta'}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Bergabung sejak {formatDate(user?.created_at)}
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Mail className="h-4 w-4 text-blue-500" /> Email
            </p>
            <p className="mt-1 font-semibold text-slate-900">{user?.email}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Phone className="h-4 w-4 text-blue-500" /> Nomor WhatsApp
            </p>
            <p className="mt-1 font-semibold text-slate-900">{user?.phone_number || '-'}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Target className="h-4 w-4 text-blue-500" /> Target Ujian
            </p>
            <p className="mt-1 font-semibold text-slate-900">{user?.target_exam || '-'}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Shield className="h-4 w-4 text-blue-500" /> Status Akun
            </p>
            <p className="mt-1 font-semibold text-emerald-700">
              {user?.is_active ? 'Aktif' : 'Nonaktif'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

