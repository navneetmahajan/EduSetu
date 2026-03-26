'use client';

import { useState, useMemo } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Trash2 } from 'lucide-react';

import { DataTable } from '@/components/organisms/DataTable';
import type { FilterConfig } from '@/components/molecules/DataTableFilters';
import { PageHeader } from '@/components/molecules/PageHeader';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { useMarksList, useDeleteMarks } from '@/hooks/useMarks';
import { useAllExams } from '@/hooks/useExams';
import { useAllClassrooms } from '@/hooks/useClassrooms';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import type { MarksRecord } from '@/lib/api/marks';
import type { ExamType } from '@/lib/api/exams';

// ─── Type config ──────────────────────────────────────────────────────────────

const EXAM_TYPE_LABELS: Record<string, string> = {
  UNIT_TEST: 'Unit Test',
  MID_TERM: 'Mid Term',
  FINAL: 'Final',
  QUARTERLY: 'Quarterly',
};

const EXAM_TYPE_COLORS: Record<ExamType, string> = {
  UNIT_TEST: 'bg-blue-100 text-blue-700',
  MID_TERM: 'bg-yellow-100 text-yellow-700',
  FINAL: 'bg-red-100 text-red-700',
  QUARTERLY: 'bg-purple-100 text-purple-700',
};

function PercentageBadge({ percentage }: { percentage: number }) {
  let cls = 'bg-green-100 text-green-700';
  if (percentage < 50) cls = 'bg-red-100 text-red-700';
  else if (percentage < 75) cls = 'bg-yellow-100 text-yellow-700';

  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>
      {percentage.toFixed(1)}%
    </span>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MarksRecordsPage() {
  const { can } = usePermission();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({
    exam_id: '',
    classroom_id: '',
  });

  const [deleteTarget, setDeleteTarget] = useState<MarksRecord | null>(null);

  const params = {
    page,
    limit,
    ...(filterValues.exam_id ? { exam_id: Number(filterValues.exam_id) } : {}),
    ...(filterValues.classroom_id ? { classroom_id: Number(filterValues.classroom_id) } : {}),
  };

  const { data, isLoading } = useMarksList(params);
  const { data: examsData } = useAllExams();
  const { data: classroomsData } = useAllClassrooms();
  const deleteMarks = useDeleteMarks();

  // Handle both paginated and plain array responses
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const paginatedData = data as any;
  const records: MarksRecord[] = Array.isArray(data) ? data : paginatedData?.data ?? [];
  const totalCount = Array.isArray(data)
    ? data.length
    : (paginatedData?.meta?.total ?? paginatedData?.meta?.totalCount ?? 0);

  // Exam options for filter dropdown
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const examsRaw = examsData as any;
  const examsList = Array.isArray(examsData) ? examsData : examsRaw?.data ?? [];
  const examOptions = examsList.map((e: { id: number; name: string; exam_type: string }) => ({
    value: String(e.id),
    label: `${e.name} — ${EXAM_TYPE_LABELS[e.exam_type] ?? e.exam_type}`,
  }));

  const classroomOptions = (classroomsData?.data ?? []).map((c) => ({
    value: String(c.id),
    label: `${c.name} ${c.section}`,
  }));

  const filters: FilterConfig[] = [
    { key: 'exam_id', label: 'All Exams', options: examOptions },
    { key: 'classroom_id', label: 'All Classrooms', options: classroomOptions },
  ];

  function handleFilterChange(key: string, value: string) {
    setFilterValues((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }

  const columns = useMemo<ColumnDef<MarksRecord, unknown>[]>(
    () => [
      {
        id: 'student',
        header: 'Student',
        cell: ({ row }) => {
          const s = row.original.student;
          if (!s) return <span className="text-muted-foreground">—</span>;
          return (
            <span className="font-medium">
              {s.first_name} {s.last_name}
            </span>
          );
        },
      },
      {
        id: 'subject',
        header: 'Subject',
        cell: ({ row }) => {
          const name = row.original.subject?.subject_catalog?.name;
          return name ? (
            <span>{name}</span>
          ) : (
            <span className="text-muted-foreground">Subject #{row.original.subject_id}</span>
          );
        },
      },
      {
        id: 'exam',
        header: 'Exam',
        cell: ({ row }) => {
          const exam = row.original.exam;
          if (!exam) return <span className="text-muted-foreground">—</span>;
          const examType = exam.exam_type as ExamType;
          return (
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium">{exam.name}</span>
              <span
                className={`inline-flex w-fit items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                  EXAM_TYPE_COLORS[examType] ?? 'bg-muted text-muted-foreground'
                }`}
              >
                {EXAM_TYPE_LABELS[exam.exam_type] ?? exam.exam_type}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: 'total_marks',
        header: 'Total Marks',
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.total_marks}</span>
        ),
      },
      {
        accessorKey: 'marks_obtained',
        header: 'Marks Obtained',
        cell: ({ row }) => (
          <span className="tabular-nums font-medium">{row.original.marks_obtained}</span>
        ),
      },
      {
        accessorKey: 'percentage',
        header: 'Percentage',
        cell: ({ row }) => <PercentageBadge percentage={row.original.percentage} />,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) =>
          can(PERMISSIONS.MARKS_DELETE) ? (
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-destructive hover:text-destructive"
              onClick={() => setDeleteTarget(row.original)}
              title="Delete"
            >
              <Trash2 className="size-4" />
            </Button>
          ) : null,
      },
    ],
    [can],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Marks Records"
        description="View and manage all student marks records."
        breadcrumbs={[{ label: 'Marks Records' }]}
        action={
          can(PERMISSIONS.MARKS_CREATE)
            ? {
                label: 'Enter Marks',
                onClick: () => (window.location.href = '/marks'),
              }
            : undefined
        }
      />

      <DataTable
        columns={columns}
        data={records}
        totalCount={totalCount}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search records..."
        filters={filters}
        filterValues={filterValues}
        onFilterChange={handleFilterChange}
        isLoading={isLoading}
        emptyMessage="No marks records found. Use Enter Marks to add student marks."
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete Marks Record"
        description={
          deleteTarget
            ? `Are you sure you want to delete the marks record for ${deleteTarget.student?.first_name ?? 'this student'}? This action cannot be undone.`
            : 'Are you sure you want to delete this marks record?'
        }
        confirmLabel="Delete"
        variant="destructive"
        isLoading={deleteMarks.isPending}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteMarks.mutate(deleteTarget.id, {
            onSuccess: () => setDeleteTarget(null),
          });
        }}
      />
    </div>
  );
}
