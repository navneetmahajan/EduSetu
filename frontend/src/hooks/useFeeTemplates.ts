import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { feeTemplateApi } from '@/lib/api/feeTemplates';
import type { FeeTemplateListParams, CreateFeeTemplatePayload, UpdateFeeTemplatePayload } from '@/lib/api/feeTemplates';
import { STALE_TIMES } from '@/lib/constants';

export function useFeeTemplates(params: FeeTemplateListParams = {}) {
  return useQuery({
    queryKey: ['fee-templates', 'list', params],
    queryFn: () => feeTemplateApi.list(params),
    staleTime: STALE_TIMES.medium,
  });
}

export function useAllFeeTemplates() {
  return useQuery({
    queryKey: ['fee-templates', 'all'],
    queryFn: () => feeTemplateApi.list({ limit: 1000 }),
    staleTime: STALE_TIMES.medium,
  });
}

export function useFeeTemplate(id: number) {
  return useQuery({
    queryKey: ['fee-templates', 'detail', id],
    queryFn: () => feeTemplateApi.get(id),
    enabled: !!id,
    staleTime: STALE_TIMES.medium,
  });
}

export function useCreateFeeTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateFeeTemplatePayload) => feeTemplateApi.create(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['fee-templates'] }); },
  });
}

export function useUpdateFeeTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateFeeTemplatePayload }) => feeTemplateApi.update(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['fee-templates'] }); },
  });
}

export function useDeleteFeeTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => feeTemplateApi.remove(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['fee-templates'] }); },
  });
}
