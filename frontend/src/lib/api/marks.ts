import { get, post, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';

export interface MarksRecord {
  id: number;
  exam_id: number;
  subject_id: number;
  student_id: number;
  total_marks: number;
  marks_obtained: number;
  percentage: number;
  is_deleted: boolean;
  student?: { id: number; first_name: string; last_name: string };
  subject?: { id: number; subject_catalog?: { name: string } };
  exam?: { id: number; name: string; exam_type: string };
}

export interface MarksListParams {
  exam_id?: number;
  subject_id?: number;
  student_id?: number;
  classroom_id?: number;
  page?: number;
  limit?: number;
}

export interface CreateMarksPayload {
  exam_id: number;
  subject_id: number;
  student_id: number;
  total_marks: number;
  marks_obtained: number;
}

export interface BulkMarksEntry {
  student_id: number;
  total_marks: number;
  marks_obtained: number;
}

export interface BulkMarksPayload {
  exam_id: number;
  subject_id: number;
  entries: BulkMarksEntry[];
}

export interface UpdateMarksPayload {
  total_marks?: number;
  marks_obtained?: number;
}

export const marksApi = {
  list: (params: MarksListParams = {}) =>
    get<PaginatedData<MarksRecord> | MarksRecord[]>('/marks/', { params }),
  get: (id: number) => get<MarksRecord>(`/marks/${id}`),
  create: (data: CreateMarksPayload) => post<MarksRecord>('/marks/', data),
  bulkCreate: (data: BulkMarksPayload) =>
    post<{ count: number }>('/marks/bulk', data),
  update: (id: number, data: UpdateMarksPayload) =>
    put<MarksRecord>(`/marks/${id}`, data),
  delete: (id: number) => del<void>(`/marks/${id}`),
};
