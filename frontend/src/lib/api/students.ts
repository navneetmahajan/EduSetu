import { get, post, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';
import type { Student } from '@/types/models';

export interface StudentListParams {
  page?: number;
  limit?: number;
  name?: string;
  classroom_id?: number;
  gender?: string;
}

export interface CreateStudentPayload {
  first_name: string;
  last_name: string;
  middle_name?: string;
  gender: string;
  date_of_birth: string;
  blood_group?: string;
  classroom_id: number;
  admission_number: string;
  bus_id?: number;
  admission_date?: string;
  joining_date?: string;
  address: {
    street?: string;
    landmark?: string;
    city: string;
    state: string;
    pincode: string;
    country?: string;
  };
}

export type UpdateStudentPayload = Partial<CreateStudentPayload>;

export const studentApi = {
  list: (params: StudentListParams = {}) => get<PaginatedData<Student>>('/student/', { params }),
  get: (id: number) => get<Student>(`/student/${id}`),
  create: (data: CreateStudentPayload) => post<Student>('/student/', data),
  update: (id: number, data: UpdateStudentPayload) => put<Student>(`/student/${id}`, data),
  delete: (id: number) => del<void>(`/student/${id}`),
};
