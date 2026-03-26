import { get, post, put, del } from '@/lib/api/client';
import type { NoticeAudience } from '@/types/models';

export interface NoticeItem {
  id: number;
  school_id: number;
  title: string;
  message: string;
  audience: NoticeAudience;
  created_by: number;
  creator?: { id: number; first_name: string; last_name: string };
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface NoticeListParams {
  audience?: NoticeAudience;
}

export interface CreateNoticePayload {
  title: string;
  message: string;
  audience: NoticeAudience;
}

export type UpdateNoticePayload = Partial<CreateNoticePayload>;

export const noticeApi = {
  list: (params: NoticeListParams = {}) =>
    get<NoticeItem[]>('/notice-board/', { params }),
  get: (id: number) => get<NoticeItem>(`/notice-board/${id}`),
  create: (data: CreateNoticePayload) =>
    post<NoticeItem>('/notice-board/', data),
  update: (id: number, data: UpdateNoticePayload) =>
    put<void>(`/notice-board/${id}`, data),
  remove: (id: number) => del<void>(`/notice-board/${id}`),
};
