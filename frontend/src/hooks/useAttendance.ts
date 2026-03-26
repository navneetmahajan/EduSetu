'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  attendanceApi,
  type AttendanceListParams,
  type CreateAttendancePayload,
  type UpdateAttendancePayload,
  type BulkAttendancePayload,
} from '@/lib/api/attendance';
import { STALE_TIMES } from '@/lib/constants';

export function useAttendanceList(params: AttendanceListParams = {}) {
  return useQuery({
    queryKey: ['attendance', 'list', params],
    queryFn: () => attendanceApi.list(params),
    staleTime: STALE_TIMES.short,
  });
}

export function useAttendanceRecord(id: number) {
  return useQuery({
    queryKey: ['attendance', 'detail', id],
    queryFn: () => attendanceApi.get(id),
    staleTime: STALE_TIMES.short,
    enabled: !!id,
  });
}

export function useCreateAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateAttendancePayload) => attendanceApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance', 'list'] });
      toast.success('Attendance created successfully');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useBulkAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: BulkAttendancePayload) => attendanceApi.bulkCreate(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance', 'list'] });
      toast.success('Attendance marked successfully');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateAttendancePayload }) =>
      attendanceApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance'] });
      toast.success('Attendance updated successfully');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => attendanceApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance', 'list'] });
      toast.success('Attendance deleted');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
