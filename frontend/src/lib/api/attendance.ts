import { get, post, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';

export type AttendanceType = 'STUDENT' | 'TEACHER';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LEAVE' | 'SICK';

export interface AttendanceRecord {
  id: number;
  school_id: number;
  date: string;
  type: AttendanceType;
  student_id?: number;
  teacher_id?: number;
  status: AttendanceStatus;
  notes?: string;
  marked_by: number;
  is_deleted: boolean;
  created_at: string;
  student?: { id: number; first_name: string; last_name: string };
  teacher?: { id: number; first_name: string; last_name: string };
}

export interface AttendanceListParams {
  date?: string;
  date_from?: string;
  date_to?: string;
  student_id?: number;
  teacher_id?: number;
  classroom_id?: number;
  type?: AttendanceType;
  status?: AttendanceStatus;
  page?: number;
  limit?: number;
}

export interface CreateAttendancePayload {
  date: string;
  type: AttendanceType;
  student_id?: number;
  teacher_id?: number;
  status: AttendanceStatus;
  notes?: string;
}

export type UpdateAttendancePayload = Pick<CreateAttendancePayload, 'status' | 'notes'>;

export interface BulkAttendanceEntry {
  student_id?: number;
  teacher_id?: number;
  status: AttendanceStatus;
  notes?: string;
}

export interface BulkAttendancePayload {
  date: string;
  type: AttendanceType;
  classroom_id?: number;
  entries: BulkAttendanceEntry[];
}

export interface BulkAttendanceResult {
  count: number;
}

export const attendanceApi = {
  list: (params: AttendanceListParams = {}) =>
    get<PaginatedData<AttendanceRecord> | AttendanceRecord[]>('/attendance/', { params }),
  get: (id: number) => get<AttendanceRecord>(`/attendance/${id}`),
  create: (data: CreateAttendancePayload) => post<AttendanceRecord>('/attendance/', data),
  bulkCreate: (data: BulkAttendancePayload) =>
    post<BulkAttendanceResult>('/attendance/bulk', data),
  update: (id: number, data: UpdateAttendancePayload) =>
    put<AttendanceRecord>(`/attendance/${id}`, data),
  delete: (id: number) => del<void>(`/attendance/${id}`),
};
