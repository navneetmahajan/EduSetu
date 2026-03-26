import { get, post, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';

export interface BusRoute {
  id: number;
  bus_id: number;
  route_id: number;
  route?: {
    id: number;
    starting_point: string;
    ending_point: string;
    route_distance?: number;
    route_distance_in?: string;
  };
  bus?: {
    id: number;
    vehicle_reg_number: string;
  };
}

export interface BusItem {
  id: number;
  school_id: number;
  vehicle_reg_number: string;
  bus_routes: BusRoute[];
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface BusListParams {
  page?: number;
  limit?: number;
  vehicle_reg_number?: string;
}

export interface CreateBusPayload {
  vehicle_reg_number: string;
}

export type UpdateBusPayload = Partial<CreateBusPayload>;

export const busApi = {
  list: (params: BusListParams = {}) =>
    get<PaginatedData<BusItem>>('/bus/', { params }),
  get: (id: number) => get<BusItem>(`/bus/${id}`),
  create: (data: CreateBusPayload) => post<BusItem>('/bus/', data),
  update: (id: number, data: UpdateBusPayload) =>
    put<void>(`/bus/${id}`, data),
  remove: (id: number) => del<void>(`/bus/${id}`),
};
