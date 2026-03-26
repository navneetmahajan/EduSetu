import { get, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';
import type { SchoolWithCounts, PlatformStats } from '@/types/models';

export interface SchoolListParams {
  page?: number;
  limit?: number;
  name?: string;
  school_type?: string;
  is_active?: string;
}

export const schoolApi = {
  list: (params: SchoolListParams = {}) =>
    get<PaginatedData<SchoolWithCounts>>('/school/', { params }),
  get: (id: number) => get<SchoolWithCounts>(`/school/${id}`),
  stats: () => get<PlatformStats>('/school/stats'),
  update: (id: number, data: Record<string, unknown>) =>
    put<void>(`/school/${id}`, data),
  remove: (id: number) => del<void>(`/school/${id}`),
};
