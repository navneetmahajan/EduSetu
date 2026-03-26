'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { marksApi, type MarksListParams } from '@/lib/api/marks';
import { STALE_TIMES } from '@/lib/constants';

export function useMarksList(params: MarksListParams = {}) {
  return useQuery({
    queryKey: ['marks', 'list', params],
    queryFn: () => marksApi.list(params),
    staleTime: STALE_TIMES.short,
  });
}

export function useMarksRecord(id: number) {
  return useQuery({
    queryKey: ['marks', 'detail', id],
    queryFn: () => marksApi.get(id),
    staleTime: STALE_TIMES.medium,
    enabled: !!id,
  });
}

export function useCreateMarks() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: marksApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['marks'] });
      toast.success('Marks saved successfully');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useBulkMarks() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: marksApi.bulkCreate,
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['marks'] });
      toast.success(`Marks saved for ${result.count} student(s)`);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateMarks() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof marksApi.update>[1] }) =>
      marksApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['marks'] });
      toast.success('Marks updated successfully');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteMarks() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: marksApi.delete,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['marks'] });
      toast.success('Marks record deleted');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
