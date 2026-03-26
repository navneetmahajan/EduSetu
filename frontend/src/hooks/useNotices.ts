import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { noticeApi } from '@/lib/api/notices';
import type {
  NoticeListParams,
  CreateNoticePayload,
  UpdateNoticePayload,
} from '@/lib/api/notices';
import { STALE_TIMES } from '@/lib/constants';

export function useNotices(params: NoticeListParams = {}) {
  return useQuery({
    queryKey: ['notices', 'list', params],
    queryFn: () => noticeApi.list(params),
    staleTime: STALE_TIMES.short,
  });
}

export function useNotice(id: number) {
  return useQuery({
    queryKey: ['notices', 'detail', id],
    queryFn: () => noticeApi.get(id),
    enabled: !!id,
    staleTime: STALE_TIMES.short,
  });
}

export function useCreateNotice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateNoticePayload) => noticeApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notices'] });
    },
  });
}

export function useUpdateNotice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateNoticePayload }) =>
      noticeApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notices'] });
    },
  });
}

export function useDeleteNotice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => noticeApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notices'] });
    },
  });
}
