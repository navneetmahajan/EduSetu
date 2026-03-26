import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { schoolApi } from '@/lib/api/schools';
import type { SchoolListParams } from '@/lib/api/schools';
import { STALE_TIMES } from '@/lib/constants';

export function useSchools(params: SchoolListParams = {}) {
  return useQuery({
    queryKey: ['schools', 'list', params],
    queryFn: () => schoolApi.list(params),
    staleTime: STALE_TIMES.short,
  });
}

export function useSchool(id: number) {
  return useQuery({
    queryKey: ['schools', 'detail', id],
    queryFn: () => schoolApi.get(id),
    enabled: !!id,
    staleTime: STALE_TIMES.short,
  });
}

export function usePlatformStats() {
  return useQuery({
    queryKey: ['platform', 'stats'],
    queryFn: () => schoolApi.stats(),
    staleTime: STALE_TIMES.medium,
  });
}

export function useUpdateSchool() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Record<string, unknown> }) =>
      schoolApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['schools'] });
      qc.invalidateQueries({ queryKey: ['platform', 'stats'] });
    },
  });
}

export function useDeleteSchool() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => schoolApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['schools'] });
      qc.invalidateQueries({ queryKey: ['platform', 'stats'] });
    },
  });
}
