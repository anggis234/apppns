import { useState, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, Mail } from 'lucide-react';
import { authApi } from '../api/authApi';
import { loginSchema, type LoginFormValues } from '../schemas/authSchema';
import { useAuthStore } from '@/shared/store/useAuthStore';
import { Button } from '@/shared/components/Button';
import { Logo } from '@/shared/components/Logo';
import { Seo } from '@/shared/components/Seo';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import type { AuthResponse } from '@/types/api';

export function LoginPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((s) => s.setAuth);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const handleResendVerification = async () => {
    const email = getValues('email');
    if (!email) return;
    setIsResending(true);
    setResendMsg(null);
    try {
      await authApi.resendVerification(email);
      setResendMsg('Link konfirmasi baru telah dikirim ke email Anda.');
    } catch (err) {
      setResendMsg(err instanceof Error ? err.message : 'Gagal mengirim ulang email.');
    } finally {
      setIsResending(false);
    }
  };

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const res = await authApi.login(values);
      setAuth(res.access_token, res.user);
      const from = (location.state as { from?: string } | null)?.from;
      if (from) {
        navigate(from, { replace: true });
      } else if (res.user.role === 'admin') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Login gagal');
    }
  };

  const handleGoogleSuccess = useCallback(
    (res: AuthResponse) => {
      setServerError(null);
      setAuth(res.access_token, res.user);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from || '/dashboard', { replace: true });
    },
    [location.state, navigate, setAuth]
  );

  const handleGoogleError = useCallback((msg: string) => {
    setServerError(msg);
  }, []);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <Seo title="Masuk" noIndex />
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 text-center">
          <div className="mb-3 flex justify-center">
            <Logo size="lg" showText={false} />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Masuk ke Jadi Negri</h1>
          <p className="mt-1 text-sm text-slate-500">
            Lanjutkan persiapan tryout dan pantau hasil belajarmu
          </p>
        </div>

        {serverError && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 space-y-2">
            <p>{serverError}</p>
            {serverError.toLowerCase().includes('belum diverifikasi') && (
              <button
                type="button"
                disabled={isResending}
                onClick={handleResendVerification}
                className="text-xs font-bold text-blue-700 underline hover:text-blue-800 disabled:opacity-50"
              >
                {isResending ? 'Mengirim...' : 'Kirim Ulang Link Konfirmasi'}
              </button>
            )}
            {resendMsg && <p className="text-xs font-medium text-emerald-700">{resendMsg}</p>}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="email"
                placeholder="budi@example.com"
                {...register('email')}
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">Password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="password"
                placeholder="••••••••"
                {...register('password')}
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            {errors.password && (
              <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" isLoading={isSubmitting} className="w-full" size="lg">
            Masuk Sekarang
          </Button>
        </form>

        <GoogleSignInButton
          text="signin_with"
          onSuccess={handleGoogleSuccess}
          onError={handleGoogleError}
        />

        <p className="mt-6 text-center text-sm text-slate-600">
          Belum punya akun?{' '}
          <Link to="/daftar" className="font-semibold text-blue-600 hover:underline">
            Daftar gratis di sini
          </Link>
        </p>
      </div>
    </div>
  );
}

