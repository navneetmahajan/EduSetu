import { get, post, put } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';
import type { AppRole, SchoolMember } from '@/types/models';

export interface MemberListParams {
  page?: number;
  limit?: number;
  search?: string;
  is_owner?: boolean;
}

export interface MobileLookup {
  country_code: string;
  mobile_number: string;
}

export const memberApi = {
  list: (schoolId: number, params: MemberListParams = {}) =>
    get<PaginatedData<SchoolMember>>(`/school/${schoolId}/members`, { params }),
  roles: (schoolId: number) => get<AppRole[]>(`/school/${schoolId}/roles`),
  add: (schoolId: number, data: MobileLookup & { role_ids: number[] }) =>
    post<SchoolMember>(`/school/${schoolId}/members`, data),
  update: (schoolId: number, memberId: number, data: { role_ids?: number[]; is_active?: boolean }) =>
    put<SchoolMember>(`/school/${schoolId}/members/${memberId}`, data),
  setOwner: (schoolId: number, data: MobileLookup) =>
    put<SchoolMember>(`/school/${schoolId}/owner`, data),
};
