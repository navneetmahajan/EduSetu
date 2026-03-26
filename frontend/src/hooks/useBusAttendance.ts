'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  busAttendanceApi,
  type BusAttendanceListParams,
  type BulkBusAttendancePayload,
} from '@/lib/api/busAttendance';
import { STALE_TIMES } from '@/lib/constants';

export function useBusAttendanceList(params: BusAttendanceListParams = {}) {
  return useQuery({
    queryKey: ['bus-attendance', 'list', params],
    queryFn: () => busAttendanceApi.list(params),
    staleTime: STALE_TIMES.short,
  });
}

export function useBulkBusAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: BulkBusAttendancePayload) => busAttendanceApi.bulkCreate(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bus-attendance', 'list'] });
      toast.success('Bus attendance marked successfully');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
