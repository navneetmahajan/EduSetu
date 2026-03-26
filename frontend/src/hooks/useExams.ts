'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { examApi, type ExamListParams } from '@/lib/api/exams';
import { STALE_TIMES } from '@/lib/constants';

export function useExams(params: ExamListParams = {}) {
  return useQuery({
    queryKey: ['exams', 'list', params],
    queryFn: () => examApi.list(params),
    staleTime: STALE_TIMES.medium,
  });
}

export function useAllExams() {
  return useQuery({
    queryKey: ['exams', 'all'],
    queryFn: () => examApi.list({ limit: 1000 }),
    staleTime: STALE_TIMES.medium,
  });
}

export function useExam(id: number) {
  return useQuery({
    queryKey: ['exams', 'detail', id],
    queryFn: () => examApi.get(id),
    staleTime: STALE_TIMES.medium,
    enabled: !!id,
  });
}

export function useCreateExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: examApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['exams'] });
      toast.success('Exam created successfully');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof examApi.update>[1] }) =>
      examApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['exams'] });
      toast.success('Exam updated successfully');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: examApi.delete,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['exams'] });
      toast.success('Exam deleted');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
