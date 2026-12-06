import { ENDPOINTS } from '@/shared/api/endpoints';
import { httpClient, unwrap } from '@/shared/api/httpClient';
import type { AuthResponse, User } from '@/types/api';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  phone_number: string;
  target_exam?: string;
  password: string;
}

export interface RegisterPendingResponse {
  email: string;
  requires_verification: boolean;
}

export const authApi = {
  login: (payload: LoginPayload) =>
    unwrap<AuthResponse>(httpClient.post(ENDPOINTS.AUTH_LOGIN, payload)),

  register: (payload: RegisterPayload) =>
    unwrap<RegisterPendingResponse>(httpClient.post(ENDPOINTS.AUTH_REGISTER, payload)),

  verifyEmail: (token: string) =>
    unwrap<null>(httpClient.get(ENDPOINTS.AUTH_VERIFY_EMAIL, { params: { token } })),

  resendVerification: (email: string) =>
    unwrap<null>(httpClient.post(ENDPOINTS.AUTH_RESEND_VERIFICATION, { email })),

  googleLogin: (idToken: string) =>
    unwrap<AuthResponse>(httpClient.post(ENDPOINTS.AUTH_GOOGLE, { id_token: idToken })),

  me: () => unwrap<User>(httpClient.get(ENDPOINTS.AUTH_ME)),
};

