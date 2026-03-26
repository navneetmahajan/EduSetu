'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { promotionApi, type CreateNextYearPayload, type BulkPromotePayload } from '@/lib/api/promotions';
import { STALE_TIMES } from '@/lib/constants';

export function usePromotionPreview(sourceClassroomId: number) {
  return useQuery({
    queryKey: ['promotions', 'preview', sourceClassroomId],
    queryFn: () => promotionApi.preview(sourceClassroomId),
    staleTime: STALE_TIMES.short,
    enabled: !!sourceClassroomId,
  });
}

export function useCreateNextYearClassrooms() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateNextYearPayload) => promotionApi.createNextYear(data),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['classrooms'] });
      toast.success(
        `Created ${result.created_count} classroom(s). ${result.skipped_count} already existed.`,
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useBulkPromote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: BulkPromotePayload) => promotionApi.bulkPromote(data),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['students'] });
      qc.invalidateQueries({ queryKey: ['classrooms'] });
      toast.success(
        `Promoted ${result.promoted_count} student(s).${result.skipped_count > 0 ? ` ${result.skipped_count} skipped.` : ''}`,
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
