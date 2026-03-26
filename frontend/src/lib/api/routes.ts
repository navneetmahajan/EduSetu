import { get, post, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';
import type { BusRoute } from '@/lib/api/buses';

export interface RouteItem {
  id: number;
  school_id: number;
  starting_point: string;
  ending_point: string;
  route_distance?: number;
  route_distance_in?: string;
  bus_routes: BusRoute[];
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface RouteListParams {
  page?: number;
  limit?: number;
  starting_point?: string;
  ending_point?: string;
}

export interface CreateRoutePayload {
  starting_point: string;
  ending_point: string;
  route_distance?: number;
  route_distance_in?: string;
}

export type UpdateRoutePayload = Partial<CreateRoutePayload>;

export const routeApi = {
  list: (params: RouteListParams = {}) =>
    get<PaginatedData<RouteItem>>('/route/', { params }),
  get: (id: number) => get<RouteItem>(`/route/${id}`),
  create: (data: CreateRoutePayload) => post<RouteItem>('/route/', data),
  update: (id: number, data: UpdateRoutePayload) =>
    put<void>(`/route/${id}`, data),
  remove: (id: number) => del<void>(`/route/${id}`),
};
