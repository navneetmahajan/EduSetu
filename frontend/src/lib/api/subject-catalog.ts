import { get, post, put, del } from '@/lib/api/client';

export interface SubjectCatalogItem {
  id: number;
  name: string;
  code: string;
  description?: string;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateCatalogPayload {
  name: string;
  code: string;
  description?: string;
}

export type UpdateCatalogPayload = Partial<CreateCatalogPayload>;

export const subjectCatalogApi = {
  list: (params: { name?: string; code?: string } = {}) =>
    get<SubjectCatalogItem[]>('/subject-catalog/', { params }),
  get: (id: number) => get<SubjectCatalogItem>(`/subject-catalog/${id}`),
  create: (data: CreateCatalogPayload) =>
    post<SubjectCatalogItem>('/subject-catalog/', data),
  update: (id: number, data: UpdateCatalogPayload) =>
    put<void>(`/subject-catalog/${id}`, data),
  remove: (id: number) => del<void>(`/subject-catalog/${id}`),
};
