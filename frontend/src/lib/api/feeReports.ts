import { get } from '@/lib/api/client';
import type { PaymentMode } from '@/lib/api/feePayments';

export type InstallmentStatus = 'PAID' | 'PARTIAL' | 'OVERDUE' | 'PENDING';

export interface StudentFeeReport {
  student: {
    id: number;
    first_name: string;
    last_name: string;
    admission_number: string;
  };
  template: {
    id: number;
    name: string;
    academic_year: string;
  };
  total_fee: number;
  total_paid: number;
  balance: number;
  installments: {
    id: number;
    label: string;
    due_date: string;
    amount: number;
    paid: number;
    status: InstallmentStatus;
  }[];
}

export interface ClassroomFeeReport {
  classroom: {
    id: number;
    name: string;
    section: string;
  };
  total_students: number;
  assigned_students: number;
  total_fee: number;
  total_collected: number;
  total_pending: number;
  overdue_count: number;
}

export interface FeeSummaryReport {
  total_fee: number;
  total_collected: number;
  total_pending: number;
  collection_rate: number;
  overdue_amount: number;
  total_assignments: number;
  payment_mode_breakdown: Record<PaymentMode, number>;
}

export const feeReportApi = {
  studentReport: (studentId: number) =>
    get<StudentFeeReport>(`/fee-report/student/${studentId}`),
  classroomReport: (classroomId: number) =>
    get<ClassroomFeeReport>(`/fee-report/classroom/${classroomId}`),
  summaryReport: () => get<FeeSummaryReport>('/fee-report/summary'),
};
