import { get, post } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';

export interface BusAttendanceRecord {
  id: number;
  school_id: number;
  route_id: number;
  student_id: number;
  date: string;
  boarded: boolean;
  marked_by: number;
  is_deleted: boolean;
  student?: { id: number; first_name: string; last_name: string };
  route?: { id: number; starting_point: string; ending_point: string };
}

export interface BusAttendanceListParams {
  date?: string;
  route_id?: number;
  student_id?: number;
  page?: number;
  limit?: number;
}

export interface BulkBusAttendanceEntry {
  student_id: number;
  boarded: boolean;
}

export interface BulkBusAttendancePayload {
  date: string;
  route_id: number;
  entries: BulkBusAttendanceEntry[];
}

export interface BulkBusAttendanceResult {
  count: number;
}

export const busAttendanceApi = {
  list: (params: BusAttendanceListParams = {}) =>
    get<PaginatedData<BusAttendanceRecord> | BusAttendanceRecord[]>('/bus-attendance/', {
      params,
    }),
  bulkCreate: (data: BulkBusAttendancePayload) =>
    post<BulkBusAttendanceResult>('/bus-attendance/bulk', data),
};
