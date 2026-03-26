import { get, post, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';
import type { FeeTemplate } from '@/lib/api/feeTemplates';
import type { FeePayment } from '@/lib/api/feePayments';

export interface FeeAssignment {
  id: number;
  school_id: number;
  student_id: number;
  template_id: number;
  student?: {
    id: number;
    first_name: string;
    last_name: string;
    admission_number: string;
  };
  template?: FeeTemplate;
  payments?: FeePayment[];
  is_deleted: boolean;
  created_at: string;
}

export interface FeeAssignmentListParams {
  page?: number;
  limit?: number;
  student_id?: number;
  template_id?: number;
  classroom_id?: number;
}

export interface CreateFeeAssignmentPayload {
  student_id: number;
  template_id: number;
}

export interface BulkAssignPayload {
  template_id: number;
  student_ids: number[];
}

export const feeAssignmentApi = {
  list: (params: FeeAssignmentListParams = {}) =>
    get<PaginatedData<FeeAssignment>>('/fee-assignment/', { params }),
  get: (id: number) => get<FeeAssignment>(`/fee-assignment/${id}`),
  create: (data: CreateFeeAssignmentPayload) => post<FeeAssignment>('/fee-assignment/', data),
  bulkCreate: (data: BulkAssignPayload) =>
    post<{ count: number }>('/fee-assignment/bulk', data),
  remove: (id: number) => del<void>(`/fee-assignment/${id}`),
};
