import { get, post, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';

export type PaymentMode = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE' | 'OTHER';

export interface FeePayment {
  id: number;
  school_id: number;
  assignment_id: number;
  installment_id: number;
  amount_paid: number;
  payment_date: string;
  payment_mode: PaymentMode;
  receipt_number?: string;
  remarks?: string;
  is_deleted: boolean;
  created_at: string;
}

export interface FeePaymentListParams {
  page?: number;
  limit?: number;
  assignment_id?: number;
  payment_mode?: PaymentMode;
}

export interface CreateFeePaymentPayload {
  assignment_id: number;
  installment_id: number;
  amount_paid: number;
  payment_date: string;
  payment_mode: PaymentMode;
  receipt_number?: string;
  remarks?: string;
}

export type UpdateFeePaymentPayload = Partial<CreateFeePaymentPayload>;

export const feePaymentApi = {
  list: (params: FeePaymentListParams = {}) =>
    get<PaginatedData<FeePayment>>('/fee-payment/', { params }),
  get: (id: number) => get<FeePayment>(`/fee-payment/${id}`),
  create: (data: CreateFeePaymentPayload) => post<FeePayment>('/fee-payment/', data),
  update: (id: number, data: UpdateFeePaymentPayload) =>
    put<FeePayment>(`/fee-payment/${id}`, data),
  remove: (id: number) => del<void>(`/fee-payment/${id}`),
};
