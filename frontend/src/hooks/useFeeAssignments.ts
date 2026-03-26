import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { feeAssignmentApi } from '@/lib/api/feeAssignments';
import type { FeeAssignmentListParams, CreateFeeAssignmentPayload, BulkAssignPayload } from '@/lib/api/feeAssignments';
import { STALE_TIMES } from '@/lib/constants';

export function useFeeAssignments(params: FeeAssignmentListParams = {}) {
  return useQuery({
    queryKey: ['fee-assignments', 'list', params],
    queryFn: () => feeAssignmentApi.list(params),
    staleTime: STALE_TIMES.short,
  });
}

export function useFeeAssignment(id: number) {
  return useQuery({
    queryKey: ['fee-assignments', 'detail', id],
    queryFn: () => feeAssignmentApi.get(id),
    enabled: !!id,
    staleTime: STALE_TIMES.short,
  });
}

export function useCreateFeeAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateFeeAssignmentPayload) => feeAssignmentApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fee-assignments'] });
      qc.invalidateQueries({ queryKey: ['fee-reports'] });
    },
  });
}

export function useBulkAssignFee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: BulkAssignPayload) => feeAssignmentApi.bulkCreate(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fee-assignments'] });
      qc.invalidateQueries({ queryKey: ['fee-reports'] });
    },
  });
}

export function useDeleteFeeAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => feeAssignmentApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fee-assignments'] });
      qc.invalidateQueries({ queryKey: ['fee-reports'] });
    },
  });
}
