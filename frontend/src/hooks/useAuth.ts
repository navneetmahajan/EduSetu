'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { authApi } from '@/lib/api/auth';
import { useAuthStore } from '@/stores/authStore';
import type { LoginFormData, RegisterFormData } from '@/lib/validators/auth';

export function useAuth() {
  const router = useRouter();
  const { setAuth, clearAuth, isAuthenticated, isPlatformAdmin, isOwner, user, permissions } =
    useAuthStore();

  const loginMutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: (data) => {
      setAuth(data.accessToken, data.user);
      toast.success('Welcome back!');
      router.push('/');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const registerMutation = useMutation({
    mutationFn: (data: RegisterFormData) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { confirm_password, ...payload } = data;
      return authApi.register(payload);
    },
    onSuccess: () => {
      toast.success('Account created! Please sign in.');
      router.push('/login');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const logout = () => {
    clearAuth();
    router.push('/login');
  };

  return {
    user,
    isAuthenticated,
    isPlatformAdmin,
    isOwner,
    permissions,
    login: (data: LoginFormData) => loginMutation.mutate(data),
    register: (data: RegisterFormData) => registerMutation.mutate(data),
    logout,
    isLoginLoading: loginMutation.isPending,
    isRegisterLoading: registerMutation.isPending,
  };
}
