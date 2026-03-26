import { useQuery } from '@tanstack/react-query';
import { feeReportApi } from '@/lib/api/feeReports';
import { STALE_TIMES } from '@/lib/constants';

export function useStudentFeeReport(studentId: number) {
  return useQuery({
    queryKey: ['fee-reports', 'student', studentId],
    queryFn: () => feeReportApi.studentReport(studentId),
    enabled: !!studentId,
    staleTime: STALE_TIMES.short,
  });
}

export function useClassroomFeeReport(classroomId: number) {
  return useQuery({
    queryKey: ['fee-reports', 'classroom', classroomId],
    queryFn: () => feeReportApi.classroomReport(classroomId),
    enabled: !!classroomId,
    staleTime: STALE_TIMES.short,
  });
}

export function useFeeSummaryReport() {
  return useQuery({
    queryKey: ['fee-reports', 'summary'],
    queryFn: () => feeReportApi.summaryReport(),
    staleTime: STALE_TIMES.short,
  });
}
