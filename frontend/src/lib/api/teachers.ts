import { get, post, put, del } from '@/lib/api/client';
import type { Teacher } from '@/types/models';

export interface TeacherListParams {
  name?: string;
}

export interface CreateTeacherPayload {
  user_id: number;
  first_name: string;
  last_name: string;
  middle_name?: string;
  gender: string;
  type: string;
  department: string;
  qualification?: string;
  joining_date?: string;
  address: {
    street?: string;
    landmark?: string;
    city: string;
    state: string;
    pincode: string;
    country?: string;
  };
}

export type UpdateTeacherPayload = Partial<CreateTeacherPayload>;

export const teacherApi = {
  list: (params: TeacherListParams = {}) => get<Teacher[]>('/teacher/', { params }),
  get: (id: number) => get<Teacher>(`/teacher/${id}`),
  create: (data: CreateTeacherPayload) => post<Teacher>('/teacher/', data),
  update: (id: number, data: UpdateTeacherPayload) => put<Teacher>(`/teacher/${id}`, data),
  delete: (id: number) => del<void>(`/teacher/${id}`),
};
