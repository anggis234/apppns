import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, MailCheck } from 'lucide-react';
import { authApi } from '../api/authApi';
import { registerSchema, type RegisterFormValues } from '../schemas/authSchema';
import { useAuthStore } from '@/shared/store/useAuthStore';
import { Button } from '@/shared/components/Button';
import { Logo } from '@/shared/components/Logo';
import { Seo } from '@/shared/components/Seo';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import type { AuthResponse } from '@/types/api';

const TARGET_EXAMS = ['CPNS', 'SNBT', 'PPPK', 'BUMN', 'Ujian Mandiri'];

export function RegisterPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);

  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { target_exam: 'CPNS' },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const res = await authApi.register(values);
      setPendingEmail(res.email || values.email);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Registrasi gagal');
    }
  };

  const handleResend = async () => {
    if (!pendingEmail) return;
    setIsResending(true);
    setResendMsg(null);
    try {
      await authApi.resendVerification(pendingEmail);
      setResendMsg('Link konfirmasi baru telah dikirim ke email Anda.');
    } catch (err) {
      setResendMsg(err instanceof Error ? err.message : 'Gagal mengirim ulang email.');
    } finally {
      setIsResending(false);
    }
  };

  const handleGoogleSuccess = useCallback(
    (res: AuthResponse) => {
      setServerError(null);
      setAuth(res.access_token, res.user);
      navigate('/dashboard', { replace: true });
    },
    [navigate, setAuth]
  );

  const handleGoogleError = useCallback((msg: string) => {
    setServerError(msg);
  }, []);

  if (pendingEmail) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <MailCheck className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Cek Email Anda</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Kami telah mengirimkan link konfirmasi ke{' '}
            <span className="font-bold text-slate-900">{pendingEmail}</span>. Klik link tersebut
            untuk mengaktifkan akun Anda sebelum masuk.
          </p>

          {resendMsg && (
            <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{resendMsg}</span>
            </div>
          )}

          <div className="mt-6 space-y-3">
            <Button
              variant="outline"
              onClick={handleResend}
              isLoading={isResending}
              className="w-full"
            >
              Kirim Ulang Link Konfirmasi
            </Button>
            <Link to="/masuk" className="block">
              <Button className="w-full">Ke Halaman Masuk</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <Seo title="Daftar Akun" noIndex />
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 text-center">
          <div className="mb-3 flex justify-center">
            <Logo size="lg" showText={false} />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Daftar di Jadi Negri</h1>
          <p className="mt-1 text-sm text-slate-500">
            Daftar gratis dan akses berbagai paket tryout seleksi nasional
          </p>
        </div>

        {serverError && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">Nama Lengkap</label>
            <input
              type="text"
              placeholder="Budi Santoso"
              {...register('full_name')}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            {errors.full_name && (
              <p className="mt-1 text-xs text-red-600">{errors.full_name.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">Email</label>
            <input
              type="email"
              placeholder="budi@example.com"
              {...register('email')}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                No. WhatsApp
              </label>
              <input
                type="tel"
                placeholder="081234567890"
                {...register('phone_number')}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              {errors.phone_number && (
                <p className="mt-1 text-xs text-red-600">{errors.phone_number.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                Target Ujian
              </label>
              <select
                {...register('target_exam')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {TARGET_EXAMS.map((exam) => (
                  <option key={exam} value={exam}>
                    {exam}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">Password</label>
            <input
              type="password"
              placeholder="Minimal 12 karakter"
              {...register('password')}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" isLoading={isSubmitting} className="w-full" size="lg">
            Daftar Akun Gratis
          </Button>
        </form>

        <GoogleSignInButton
          text="signup_with"
          onSuccess={handleGoogleSuccess}
          onError={handleGoogleError}
        />

        <p className="mt-6 text-center text-sm text-slate-600">
          Sudah punya akun?{' '}
          <Link to="/masuk" className="font-semibold text-blue-600 hover:underline">
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
