'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { teacherApi, type TeacherListParams } from '@/lib/api/teachers';
import { STALE_TIMES } from '@/lib/constants';

export function useTeachers(params: TeacherListParams = {}) {
  return useQuery({
    queryKey: ['teachers', 'list', params],
    queryFn: () => teacherApi.list(params),
    staleTime: STALE_TIMES.medium,
  });
}

export function useTeacher(id: number) {
  return useQuery({
    queryKey: ['teachers', 'detail', id],
    queryFn: () => teacherApi.get(id),
    staleTime: STALE_TIMES.medium,
    enabled: !!id,
  });
}

export function useCreateTeacher() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: teacherApi.create,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['teachers'] }); toast.success('Teacher created'); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateTeacher() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof teacherApi.update>[1] }) => teacherApi.update(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['teachers'] }); toast.success('Teacher updated'); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteTeacher() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: teacherApi.delete,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['teachers'] }); toast.success('Teacher deleted'); },
    onError: (e: Error) => toast.error(e.message),
  });
}
