'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  timetableApi,
  type TimetableListParams,
  type CreateTimetablePayload,
  type UpdateTimetablePayload,
  type UpdatePeriodsPayload,
  type SetClassroomSchedulePayload,
  type TimetableViewParams,
} from '@/lib/api/timetable';
import { STALE_TIMES } from '@/lib/constants';

export function useTimetables(params: TimetableListParams = {}) {
  return useQuery({
    queryKey: ['timetables', 'list', params],
    queryFn: () => timetableApi.list(params),
    staleTime: STALE_TIMES.short,
  });
}

export function useTimetable(id: number) {
  return useQuery({
    queryKey: ['timetables', 'detail', id],
    queryFn: () => timetableApi.get(id),
    staleTime: STALE_TIMES.short,
    enabled: !!id,
  });
}

export function useCreateTimetable() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateTimetablePayload) => timetableApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['timetables'] });
      toast.success('Timetable created successfully');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateTimetable() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateTimetablePayload }) =>
      timetableApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['timetables'] });
      toast.success('Timetable updated successfully');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteTimetable() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => timetableApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['timetables'] });
      toast.success('Timetable deleted');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useActivateTimetable() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => timetableApi.activate(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['timetables'] });
      toast.success('Timetable activated');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdatePeriods() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdatePeriodsPayload }) =>
      timetableApi.updatePeriods(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['timetables'] });
      toast.success('Periods updated successfully');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useSetClassroomSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: SetClassroomSchedulePayload }) =>
      timetableApi.setClassroomSchedule(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['timetables'] });
      toast.success('Schedule saved successfully');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useTimetableView(id: number, params: TimetableViewParams = {}) {
  return useQuery({
    queryKey: ['timetables', 'view', id, params],
    queryFn: () => timetableApi.view(id, params),
    staleTime: STALE_TIMES.short,
    // The API needs a classroom or a teacher to build the grid
    enabled: !!id && !!(params.classroom_id || params.teacher_id),
  });
}
