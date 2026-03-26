import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { routeApi } from '@/lib/api/routes';
import type {
  RouteListParams,
  CreateRoutePayload,
  UpdateRoutePayload,
} from '@/lib/api/routes';
import { STALE_TIMES } from '@/lib/constants';

export function useRoutes(params: RouteListParams = {}) {
  return useQuery({
    queryKey: ['routes', 'list', params],
    queryFn: () => routeApi.list(params),
    staleTime: STALE_TIMES.short,
  });
}

export function useAllRoutes() {
  return useQuery({
    queryKey: ['routes', 'all'],
    queryFn: () => routeApi.list({ limit: 1000 }),
    staleTime: STALE_TIMES.short,
  });
}

export function useRoute(id: number) {
  return useQuery({
    queryKey: ['routes', 'detail', id],
    queryFn: () => routeApi.get(id),
    enabled: !!id,
    staleTime: STALE_TIMES.short,
  });
}

export function useCreateRoute() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateRoutePayload) => routeApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['routes'] });
    },
  });
}

export function useUpdateRoute() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateRoutePayload }) =>
      routeApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['routes'] });
    },
  });
}

export function useDeleteRoute() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => routeApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['routes'] });
    },
  });
}
