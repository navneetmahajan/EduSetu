import { get, post } from '@/lib/api/client';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PromotionClassroomInfo {
  id: number;
  name: string;
  section: string;
  academic_year: string;
}

export interface PromotionStudent {
  id: number;
  admission_number: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
}

export interface PromotionPreview {
  source_classroom: PromotionClassroomInfo;
  students: PromotionStudent[];
  suggested_target: PromotionClassroomInfo | null;
}

export interface CreateNextYearPayload {
  source_academic_year: string;
  target_academic_year: string;
}

export interface CreateNextYearResult {
  created_count: number;
  skipped_count: number;
  created_classrooms: PromotionClassroomInfo[];
}

export interface BulkPromotePayload {
  source_classroom_id: number;
  target_classroom_id: number;
  student_ids: number[];
}

export interface BulkPromoteResult {
  promoted_count: number;
  skipped_count: number;
  skipped_ids: number[];
}

// ─── API ──────────────────────────────────────────────────────────────────────

export const promotionApi = {
  preview: (sourceClassroomId: number) =>
    get<PromotionPreview>('/promotion/preview', {
      params: { source_classroom_id: sourceClassroomId },
    }),

  createNextYear: (data: CreateNextYearPayload) =>
    post<CreateNextYearResult>('/promotion/create-next-year-classrooms', data),

  bulkPromote: (data: BulkPromotePayload) =>
    post<BulkPromoteResult>('/promotion/bulk', data),
};
