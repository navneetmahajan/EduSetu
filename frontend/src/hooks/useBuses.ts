import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { busApi } from '@/lib/api/buses';
import type {
  BusListParams,
  CreateBusPayload,
  UpdateBusPayload,
} from '@/lib/api/buses';
import { STALE_TIMES } from '@/lib/constants';

export function useBuses(params: BusListParams = {}) {
  return useQuery({
    queryKey: ['buses', 'list', params],
    queryFn: () => busApi.list(params),
    staleTime: STALE_TIMES.short,
  });
}

export function useAllBuses() {
  return useQuery({
    queryKey: ['buses', 'all'],
    queryFn: () => busApi.list({ limit: 1000 }),
    staleTime: STALE_TIMES.short,
  });
}

export function useBus(id: number) {
  return useQuery({
    queryKey: ['buses', 'detail', id],
    queryFn: () => busApi.get(id),
    enabled: !!id,
    staleTime: STALE_TIMES.short,
  });
}

export function useCreateBus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateBusPayload) => busApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['buses'] });
    },
  });
}

export function useUpdateBus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateBusPayload }) =>
      busApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['buses'] });
    },
  });
}

export function useDeleteBus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => busApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['buses'] });
    },
  });
}
