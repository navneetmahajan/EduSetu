import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import { API_BASE_URL } from '@/lib/constants';
import type { ApiResponse } from '@/types/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// Request interceptor — attach Bearer token (lazy import avoids circular dep)
apiClient.interceptors.request.use((config) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { useAuthStore } = require('@/stores/authStore');
    const token = useAuthStore.getState().accessToken;
    if (token) config.headers.Authorization = `Bearer ${token}`;
  } catch {
    // store not initialized yet
  }
  return config;
});

// Response interceptor — handle 401, extract error messages
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiResponse>) => {
    if (error.response?.status === 401) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { useAuthStore } = require('@/stores/authStore');
        useAuthStore.getState().clearAuth();
      } catch {
        // ignore
      }
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
    }

    const message =
      error.response?.data?.message ?? error.message ?? 'An unexpected error occurred';

    return Promise.reject(new Error(message));
  }
);

// Typed helpers that unwrap ApiResponse envelope
export async function get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const res = await apiClient.get<ApiResponse<T>>(url, config);
  return res.data.data as T;
}

export async function post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  const res = await apiClient.post<ApiResponse<T>>(url, data, config);
  return res.data.data as T;
}

export async function put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  const res = await apiClient.put<ApiResponse<T>>(url, data, config);
  return res.data.data as T;
}

export async function del<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const res = await apiClient.delete<ApiResponse<T>>(url, config);
  return res.data.data as T;
}

export default apiClient;
