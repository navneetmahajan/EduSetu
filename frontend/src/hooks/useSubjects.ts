'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { subjectApi, subjectCatalogApi, type SubjectListParams } from '@/lib/api/subjects';
import { STALE_TIMES } from '@/lib/constants';

export function useSubjects(params: SubjectListParams = {}) {
  return useQuery({
    queryKey: ['subjects', 'list', params],
    queryFn: () => subjectApi.list(params),
    staleTime: STALE_TIMES.medium,
  });
}

export function useSubject(id: number) {
  return useQuery({
    queryKey: ['subjects', 'detail', id],
    queryFn: () => subjectApi.get(id),
    staleTime: STALE_TIMES.medium,
    enabled: !!id,
  });
}

export function useSubjectCatalogs() {
  return useQuery({
    queryKey: ['subject-catalogs'],
    queryFn: subjectCatalogApi.list,
    staleTime: STALE_TIMES.long,
  });
}

export function useCreateSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: subjectApi.create,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['subjects'] }); toast.success('Subject created'); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof subjectApi.update>[1] }) => subjectApi.update(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['subjects'] }); toast.success('Subject updated'); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: subjectApi.delete,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['subjects'] }); toast.success('Subject deleted'); },
    onError: (e: Error) => toast.error(e.message),
  });
}
