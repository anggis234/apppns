import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { authApi } from '../api/authApi';
import { Button } from '@/shared/components/Button';
import { Seo } from '@/shared/components/Seo';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Memverifikasi email Anda...');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Token verifikasi tidak ditemukan pada tautan.');
      return;
    }

    authApi
      .verifyEmail(token)
      .then(() => {
        setStatus('success');
        setMessage('Email Anda berhasil dikonfirmasi! Sekarang Anda sudah dapat masuk ke akun Jadi Negri.');
      })
      .catch((err) => {
        setStatus('error');
        setMessage(
          err instanceof Error ? err.message : 'Token verifikasi tidak valid atau sudah kedaluwarsa.'
        );
      });
  }, [token]);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <Seo title="Verifikasi Email" noIndex />
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        {status === 'loading' && (
          <>
            <Loader2 className="mx-auto mb-4 h-12 w-12 animate-spin text-blue-600" />
            <h1 className="text-xl font-extrabold text-slate-900">Memverifikasi Email...</h1>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle2 className="mx-auto mb-4 h-14 w-14 text-emerald-600" />
            <h1 className="text-2xl font-extrabold text-slate-900">Email Terverifikasi!</h1>
          </>
        )}

        {status === 'error' && (
          <>
            <XCircle className="mx-auto mb-4 h-14 w-14 text-red-600" />
            <h1 className="text-2xl font-extrabold text-slate-900">Verifikasi Gagal</h1>
          </>
        )}

        <p className="mt-2 text-sm text-slate-600">{message}</p>

        <div className="mt-6">
          <Link to="/masuk">
            <Button className="w-full" size="lg">
              {status === 'success' ? 'Masuk Sekarang' : 'Kembali ke Halaman Masuk'}
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

