import { get, post, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';
import type { Classroom } from '@/types/models';

export interface ClassroomListParams {
  page?: number;
  limit?: number;
  name?: string;
  section?: string;
  academic_year?: string;
}

export interface CreateClassroomPayload {
  name: string;
  section: string;
  room_number: string;
  academic_year: string;
  class_teacher_id: number;
}

export type UpdateClassroomPayload = Partial<CreateClassroomPayload>;

export const classroomApi = {
  list: (params: ClassroomListParams = {}) => get<PaginatedData<Classroom>>('/classroom/', { params }),
  get: (id: number) => get<Classroom>(`/classroom/${id}`),
  create: (data: CreateClassroomPayload) => post<Classroom>('/classroom/', data),
  update: (id: number, data: UpdateClassroomPayload) => put<Classroom>(`/classroom/${id}`, data),
  delete: (id: number) => del<void>(`/classroom/${id}`),
};
