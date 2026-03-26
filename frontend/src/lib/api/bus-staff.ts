import { get, post, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';

export interface BusStaffItem {
  id: number;
  name: string;
  gender: string;
  user_id: number;
  school_id: number;
  bus_route_id?: number;
  bus_route?: {
    id: number;
    bus: { id: number; vehicle_reg_number: string };
    route: { id: number; starting_point: string; ending_point: string };
  };
  address?: {
    id: number;
    street?: string;
    landmark?: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
  };
  joining_date?: string;
  license_number: string;
  license_expiry?: string;
  staff_type?: string;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface BusStaffListParams {
  page?: number;
  limit?: number;
  name?: string;
  staff_type?: string;
}

export interface CreateBusStaffPayload {
  name: string;
  gender: string;
  user_id: number;
  bus_route_id?: number;
  license_number: string;
  license_expiry?: string;
  staff_type?: string;
  joining_date?: string;
  address: {
    street?: string;
    landmark?: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
  };
}

export type UpdateBusStaffPayload = Partial<CreateBusStaffPayload>;

export const busStaffApi = {
  list: (params: BusStaffListParams = {}) =>
    get<PaginatedData<BusStaffItem>>('/bus-staff/', { params }),
  get: (id: number) => get<BusStaffItem>(`/bus-staff/${id}`),
  create: (data: CreateBusStaffPayload) => post<BusStaffItem>('/bus-staff/', data),
  update: (id: number, data: UpdateBusStaffPayload) =>
    put<void>(`/bus-staff/${id}`, data),
  remove: (id: number) => del<void>(`/bus-staff/${id}`),
};
