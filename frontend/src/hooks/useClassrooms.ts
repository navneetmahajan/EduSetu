'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { classroomApi, type ClassroomListParams } from '@/lib/api/classrooms';
import { STALE_TIMES } from '@/lib/constants';

export function useClassrooms(params: ClassroomListParams = {}) {
  return useQuery({
    queryKey: ['classrooms', 'list', params],
    queryFn: () => classroomApi.list(params),
    staleTime: STALE_TIMES.medium,
  });
}

export function useAllClassrooms() {
  return useQuery({
    queryKey: ['classrooms', 'all'],
    queryFn: () => classroomApi.list({ limit: 1000 }),
    staleTime: STALE_TIMES.medium,
  });
}

export function useClassroom(id: number) {
  return useQuery({
    queryKey: ['classrooms', 'detail', id],
    queryFn: () => classroomApi.get(id),
    staleTime: STALE_TIMES.medium,
    enabled: !!id,
  });
}

export function useCreateClassroom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: classroomApi.create,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['classrooms'] }); toast.success('Classroom created'); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateClassroom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof classroomApi.update>[1] }) => classroomApi.update(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['classrooms'] }); toast.success('Classroom updated'); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteClassroom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: classroomApi.delete,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['classrooms'] }); toast.success('Classroom deleted'); },
    onError: (e: Error) => toast.error(e.message),
  });
}
