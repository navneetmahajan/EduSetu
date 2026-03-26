import { get, post, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';

export interface FeeComponent {
  id: number;
  template_id: number;
  name: string;
  amount: number;
}

export interface FeeInstallment {
  id: number;
  template_id: number;
  label: string;
  due_date: string;
}

export interface FeeTemplate {
  id: number;
  school_id: number;
  name: string;
  academic_year: string;
  description?: string;
  components: FeeComponent[];
  installments: FeeInstallment[];
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface FeeTemplateListParams {
  page?: number;
  limit?: number;
  name?: string;
  academic_year?: string;
}

export interface CreateFeeTemplatePayload {
  name: string;
  academic_year: string;
  description?: string;
  components: { name: string; amount: number }[];
  installments: { label: string; due_date: string }[];
}

export type UpdateFeeTemplatePayload = Partial<CreateFeeTemplatePayload>;

export const feeTemplateApi = {
  list: (params: FeeTemplateListParams = {}) =>
    get<PaginatedData<FeeTemplate>>('/fee-template/', { params }),
  get: (id: number) => get<FeeTemplate>(`/fee-template/${id}`),
  create: (data: CreateFeeTemplatePayload) => post<FeeTemplate>('/fee-template/', data),
  update: (id: number, data: UpdateFeeTemplatePayload) =>
    put<FeeTemplate>(`/fee-template/${id}`, data),
  remove: (id: number) => del<void>(`/fee-template/${id}`),
};
