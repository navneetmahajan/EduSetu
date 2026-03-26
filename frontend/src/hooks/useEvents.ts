import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { eventApi } from '@/lib/api/events';
import type {
  EventListParams,
  CreateEventPayload,
  UpdateEventPayload,
} from '@/lib/api/events';
import { STALE_TIMES } from '@/lib/constants';

export function useEvents(params: EventListParams = {}) {
  return useQuery({
    queryKey: ['events', 'list', params],
    queryFn: () => eventApi.list(params),
    staleTime: STALE_TIMES.short,
  });
}

export function useAllEvents() {
  return useQuery({
    queryKey: ['events', 'all'],
    queryFn: () => eventApi.list({ limit: 1000 }),
    staleTime: STALE_TIMES.short,
  });
}

export function useEvent(id: number) {
  return useQuery({
    queryKey: ['events', 'detail', id],
    queryFn: () => eventApi.get(id),
    enabled: !!id,
    staleTime: STALE_TIMES.short,
  });
}

export function useCreateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateEventPayload) => eventApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['events'] });
    },
  });
}

export function useUpdateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateEventPayload }) =>
      eventApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['events'] });
    },
  });
}

export function useDeleteEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => eventApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['events'] });
    },
  });
}
