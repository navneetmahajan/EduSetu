import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { feePaymentApi } from '@/lib/api/feePayments';
import type { FeePaymentListParams, CreateFeePaymentPayload, UpdateFeePaymentPayload } from '@/lib/api/feePayments';
import { STALE_TIMES } from '@/lib/constants';

export function useFeePayments(params: FeePaymentListParams = {}) {
  return useQuery({
    queryKey: ['fee-payments', 'list', params],
    queryFn: () => feePaymentApi.list(params),
    staleTime: STALE_TIMES.short,
  });
}

export function useFeePayment(id: number) {
  return useQuery({
    queryKey: ['fee-payments', 'detail', id],
    queryFn: () => feePaymentApi.get(id),
    enabled: !!id,
    staleTime: STALE_TIMES.short,
  });
}

export function useCreateFeePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateFeePaymentPayload) => feePaymentApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fee-payments'] });
      qc.invalidateQueries({ queryKey: ['fee-reports'] });
    },
  });
}

export function useUpdateFeePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateFeePaymentPayload }) => feePaymentApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fee-payments'] });
      qc.invalidateQueries({ queryKey: ['fee-reports'] });
    },
  });
}

export function useDeleteFeePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => feePaymentApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fee-payments'] });
      qc.invalidateQueries({ queryKey: ['fee-reports'] });
    },
  });
}
