import { get, post, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';

export type EventAudience =
  | 'EVERYONE'
  | 'ALL_STUDENTS'
  | 'ALL_TEACHERS'
  | 'ALL_PARENTS'
  | 'SPECIFIC_CLASS'
  | 'SPECIFIC_SECTION';

export interface SchoolEvent {
  id: number;
  school_id: number;
  title: string;
  description?: string;
  event_date: string;
  start_time?: string;
  end_time?: string;
  is_all_day: boolean;
  audience: EventAudience;
  classroom_id?: number;
  classroom?: {
    id: number;
    name: string;
    section: string;
  };
  creator?: {
    id: number;
    first_name: string;
    last_name: string;
  };
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface EventListParams {
  page?: number;
  limit?: number;
  from_date?: string;
  to_date?: string;
  audience?: EventAudience;
  classroom_id?: number;
}

export interface CreateEventPayload {
  title: string;
  description?: string;
  event_date: string;
  start_time?: string;
  end_time?: string;
  is_all_day: boolean;
  audience: EventAudience;
  classroom_id?: number;
}

export type UpdateEventPayload = Partial<CreateEventPayload>;

export const eventApi = {
  list: (params: EventListParams = {}) =>
    get<PaginatedData<SchoolEvent>>('/event/', { params }),
  get: (id: number) => get<SchoolEvent>(`/event/${id}`),
  create: (data: CreateEventPayload) => post<SchoolEvent>('/event/', data),
  update: (id: number, data: UpdateEventPayload) =>
    put<SchoolEvent>(`/event/${id}`, data),
  remove: (id: number) => del<void>(`/event/${id}`),
};
