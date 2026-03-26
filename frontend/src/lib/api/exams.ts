import { get, post, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';

export type ExamType = 'UNIT_TEST' | 'MID_TERM' | 'FINAL' | 'QUARTERLY';

export interface Exam {
  id: number;
  school_id: number;
  name: string;
  exam_type: ExamType;
  academic_year: string;
  start_date: string;
  end_date: string;
  is_deleted: boolean;
  created_at: string;
}

export interface ExamListParams {
  exam_type?: ExamType;
  academic_year?: string;
  page?: number;
  limit?: number;
}

export interface CreateExamPayload {
  name: string;
  exam_type: ExamType;
  academic_year: string;
  start_date: string;
  end_date: string;
}

export type UpdateExamPayload = Partial<CreateExamPayload>;

export const examApi = {
  list: (params: ExamListParams = {}) =>
    get<PaginatedData<Exam> | Exam[]>('/exam/', { params }),
  get: (id: number) => get<Exam>(`/exam/${id}`),
  create: (data: CreateExamPayload) => post<Exam>('/exam/', data),
  update: (id: number, data: UpdateExamPayload) => put<Exam>(`/exam/${id}`, data),
  delete: (id: number) => del<void>(`/exam/${id}`),
};
