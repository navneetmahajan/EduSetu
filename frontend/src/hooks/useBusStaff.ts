import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { busStaffApi } from '@/lib/api/bus-staff';
import type {
  BusStaffListParams,
  CreateBusStaffPayload,
  UpdateBusStaffPayload,
} from '@/lib/api/bus-staff';
import { STALE_TIMES } from '@/lib/constants';

export function useBusStaff(params: BusStaffListParams = {}) {
  return useQuery({
    queryKey: ['bus-staff', 'list', params],
    queryFn: () => busStaffApi.list(params),
    staleTime: STALE_TIMES.short,
  });
}

export function useBusStaffMember(id: number) {
  return useQuery({
    queryKey: ['bus-staff', 'detail', id],
    queryFn: () => busStaffApi.get(id),
    enabled: !!id,
    staleTime: STALE_TIMES.short,
  });
}

export function useCreateBusStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateBusStaffPayload) => busStaffApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bus-staff'] });
    },
  });
}

export function useUpdateBusStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateBusStaffPayload }) =>
      busStaffApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bus-staff'] });
    },
  });
}

export function useDeleteBusStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => busStaffApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bus-staff'] });
    },
  });
}
