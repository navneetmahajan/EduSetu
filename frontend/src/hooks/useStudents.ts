'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { studentApi, type StudentListParams } from '@/lib/api/students';
import { STALE_TIMES } from '@/lib/constants';

export function useStudents(params: StudentListParams = {}) {
  return useQuery({
    queryKey: ['students', 'list', params],
    queryFn: () => studentApi.list(params),
    staleTime: STALE_TIMES.medium,
  });
}

export function useStudent(id: number) {
  return useQuery({
    queryKey: ['students', 'detail', id],
    queryFn: () => studentApi.get(id),
    staleTime: STALE_TIMES.medium,
    enabled: !!id,
  });
}

export function useCreateStudent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: studentApi.create,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['students', 'list'] }); toast.success('Student created successfully'); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateStudent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof studentApi.update>[1] }) => studentApi.update(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['students'] }); toast.success('Student updated successfully'); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteStudent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: studentApi.delete,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['students', 'list'] }); toast.success('Student deleted'); },
    onError: (e: Error) => toast.error(e.message),
  });
}
