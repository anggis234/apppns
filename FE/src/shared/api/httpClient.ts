import axios, { AxiosError } from 'axios';
import type { APIResponse } from '@/types/api';
import { useAuthStore } from '@/shared/store/useAuthStore';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const httpClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

httpClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

httpClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<APIResponse>) => {
    if (error.response?.status === 401) {
      const currentPath = window.location.pathname;
      if (!currentPath.startsWith('/masuk') && !currentPath.startsWith('/daftar')) {
        useAuthStore.getState().logout();
      }
    }
    const message =
      error.response?.data?.message ||
      error.message ||
      'Terjadi kesalahan saat menghubungi server';
    return Promise.reject(new Error(message));
  }
);

export async function unwrap<T>(promise: Promise<{ data: APIResponse<T> }>): Promise<T> {
  const res = await promise;
  if (!res.data.success) {
    throw new Error(res.data.message || 'Permintaan gagal');
  }
  return res.data.data;
}

