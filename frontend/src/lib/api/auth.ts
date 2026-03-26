import { post } from '@/lib/api/client';
import type { SignInResponse, RegisterResponse } from '@/types/models';
import type { LoginFormData, RegisterFormData } from '@/lib/validators/auth';

type RegisterPayload = Omit<RegisterFormData, 'confirm_password'>;

export const authApi = {
  login: (data: LoginFormData) =>
    post<SignInResponse>('/user/sign_in', data),

  register: (data: RegisterPayload) =>
    post<RegisterResponse>('/user/register', data),

  logout: () =>
    post<void>('/user/logout'),
};
