import { get, post, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';

// ─── Enums ────────────────────────────────────────────────────────────────────

export type DayOfWeek =
  | 'MONDAY'
  | 'TUESDAY'
  | 'WEDNESDAY'
  | 'THURSDAY'
  | 'FRIDAY'
  | 'SATURDAY'
  | 'SUNDAY';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface TimetablePeriod {
  id: number;
  timetable_id: number;
  period_number: number;
  start_time: string;
  end_time: string;
  is_break: boolean;
  label?: string;
}

export interface Timetable {
  id: number;
  school_id: number;
  name: string;
  academic_year: string;
  working_days: DayOfWeek[];
  is_active: boolean;
  periods: TimetablePeriod[];
  creator?: {
    first_name: string;
    last_name: string;
  };
  created_at: string;
}

export interface TimetableEntry {
  id: number;
  timetable_id: number;
  classroom_id: number;
  period_id: number;
  day_of_week: DayOfWeek;
  teacher_id: number;
  subject_id: number;
  classroom?: { id: number; name: string; section: string };
  teacher?: { id: number; first_name: string; last_name: string };
  subject?: { id: number; subject_catalog?: { name: string; code: string } };
  period?: TimetablePeriod;
}

export interface TimetableGridSlot {
  period_number: number;
  start_time: string;
  end_time: string;
  is_break: boolean;
  label?: string;
  entry?: {
    id: number;
    classroom?: { id: number; name: string; section: string };
    teacher?: { id: number; first_name: string; last_name: string };
    subject?: { id: number; subject_catalog?: { name: string; code: string } };
  } | null;
}

export interface TimetableView {
  timetable: {
    id: number;
    name: string;
    academic_year: string;
    working_days: DayOfWeek[];
    is_active: boolean;
  };
  grid: Record<string, TimetableGridSlot[]>;
}

// ─── Params / Payloads ────────────────────────────────────────────────────────

export interface TimetableListParams {
  academic_year?: string;
  is_active?: boolean;
  page?: number;
  limit?: number;
}

export interface CreatePeriodPayload {
  period_number: number;
  start_time: string;
  end_time: string;
  is_break: boolean;
  label?: string;
}

export interface CreateTimetablePayload {
  name: string;
  academic_year: string;
  working_days: DayOfWeek[];
  periods: CreatePeriodPayload[];
}

export interface UpdateTimetablePayload {
  name?: string;
  academic_year?: string;
  working_days?: DayOfWeek[];
}

export interface UpdatePeriodsPayload {
  periods: CreatePeriodPayload[];
}

export interface ScheduleEntry {
  classroom_id: number;
  period_number: number;
  day_of_week: DayOfWeek;
  teacher_id: number;
  subject_id: number;
}

export interface SetClassroomSchedulePayload {
  classroom_id: number;
  entries: ScheduleEntry[];
}

export interface TimetableViewParams {
  classroom_id?: number;
  teacher_id?: number;
  day_of_week?: DayOfWeek;
}

// ─── API ─────────────────────────────────────────────────────────────────────

export const timetableApi = {
  list: (params: TimetableListParams = {}) =>
    get<PaginatedData<Timetable> | Timetable[]>('/timetable/', { params }),

  get: (id: number) =>
    get<Timetable>(`/timetable/${id}`),

  create: (data: CreateTimetablePayload) =>
    post<Timetable>('/timetable/', data),

  update: (id: number, data: UpdateTimetablePayload) =>
    put<Timetable>(`/timetable/${id}`, data),

  remove: (id: number) =>
    del<void>(`/timetable/${id}`),

  activate: (id: number) =>
    post<Timetable>(`/timetable/${id}/activate`),

  updatePeriods: (id: number, data: UpdatePeriodsPayload) =>
    put<Timetable>(`/timetable/${id}/periods`, data),

  setClassroomSchedule: (id: number, data: SetClassroomSchedulePayload) =>
    post<TimetableEntry[]>(`/timetable/${id}/schedule`, data),

  view: (id: number, params: TimetableViewParams = {}) =>
    get<TimetableView>(`/timetable/${id}/view`, { params }),
};
