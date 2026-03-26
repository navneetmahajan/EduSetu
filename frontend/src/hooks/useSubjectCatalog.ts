import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { subjectCatalogApi } from '@/lib/api/subject-catalog';
import type { CreateCatalogPayload, UpdateCatalogPayload } from '@/lib/api/subject-catalog';
import { STALE_TIMES } from '@/lib/constants';

export function useSubjectCatalogs(params: { name?: string; code?: string } = {}) {
  return useQuery({
    queryKey: ['subject-catalog', 'list', params],
    queryFn: () => subjectCatalogApi.list(params),
    staleTime: STALE_TIMES.long,
  });
}

export function useSubjectCatalog(id: number) {
  return useQuery({
    queryKey: ['subject-catalog', 'detail', id],
    queryFn: () => subjectCatalogApi.get(id),
    enabled: !!id,
    staleTime: STALE_TIMES.long,
  });
}

export function useCreateSubjectCatalog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateCatalogPayload) => subjectCatalogApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['subject-catalog'] });
    },
  });
}

export function useUpdateSubjectCatalog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateCatalogPayload }) =>
      subjectCatalogApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['subject-catalog'] });
    },
  });
}

export function useDeleteSubjectCatalog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => subjectCatalogApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['subject-catalog'] });
    },
  });
}
