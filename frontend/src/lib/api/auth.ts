import { get, post } from '@/lib/api/client';
import type { SignInResponse, RegisterResponse } from '@/types/models';
import type { Permission } from '@/lib/permissions';
import type { LoginFormData, RegisterFormData } from '@/lib/validators/auth';

type RegisterPayload = Omit<RegisterFormData, 'confirm_password'>;

export const authApi = {
  login: (data: LoginFormData) =>
    post<SignInResponse>('/user/sign_in', data),

  register: (data: RegisterPayload) =>
    post<RegisterResponse>('/user/register', data),

  permissions: () =>
    get<{ permissions: Permission[]; isOwner: boolean; isPlatformAdmin: boolean }>('/user/me/permissions'),
};
