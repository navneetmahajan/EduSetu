import { get, post, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';
import type { Subject, SubjectCatalog } from '@/types/models';

export interface SubjectListParams {
  page?: number;
  limit?: number;
  class_id?: number;
  teacher_id?: number;
}

export interface CreateSubjectPayload {
  subject_catalog_id: number;
  class_id: number;
  teacher_id: number;
  passing_marks: number;
}

export const subjectApi = {
  list: (params: SubjectListParams = {}) => get<PaginatedData<Subject>>('/subject/', { params }),
  get: (id: number) => get<Subject>(`/subject/${id}`),
  create: (data: CreateSubjectPayload) => post<Subject>('/subject/', data),
  update: (id: number, data: Partial<CreateSubjectPayload>) => put<Subject>(`/subject/${id}`, data),
  delete: (id: number) => del<void>(`/subject/${id}`),
};

export const subjectCatalogApi = {
  list: () => get<SubjectCatalog[]>('/subject-catalog/'),
};
