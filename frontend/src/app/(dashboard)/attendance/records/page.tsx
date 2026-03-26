'use client';

import { useState, useMemo } from 'react';
import type { ColumnDef } from '@tanstack/react-table';

import { DataTable } from '@/components/organisms/DataTable';
import type { FilterConfig } from '@/components/molecules/DataTableFilters';
import { PageHeader } from '@/components/molecules/PageHeader';
import { Badge } from '@/components/ui/badge';
import { useAttendanceList } from '@/hooks/useAttendance';
import { useAllClassrooms } from '@/hooks/useClassrooms';
import type { AttendanceRecord, AttendanceStatus } from '@/lib/api/attendance';

const STATUS_COLORS: Record<AttendanceStatus, string> = {
  PRESENT: 'bg-green-100 text-green-700',
  ABSENT: 'bg-red-100 text-red-700',
  LEAVE: 'bg-yellow-100 text-yellow-700',
  SICK: 'bg-orange-100 text-orange-700',
};

export default function AttendanceRecordsPage() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({
    classroom_id: '',
    type: '',
    status: '',
  });

  const { data: classroomsData } = useAllClassrooms();

  const params = {
    page,
    limit,
    ...(filterValues.classroom_id && { classroom_id: Number(filterValues.classroom_id) }),
    ...(filterValues.type && { type: filterValues.type as 'STUDENT' | 'TEACHER' }),
    ...(filterValues.status && { status: filterValues.status as AttendanceStatus }),
  };

  const { data, isLoading } = useAttendanceList(params);

  // Handle both paginated and non-paginated response shapes
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const paginatedData = data as any;
  const records: AttendanceRecord[] = Array.isArray(data) ? data : paginatedData?.data ?? [];
  const totalCount = Array.isArray(data) ? data.length : (paginatedData?.meta?.total ?? paginatedData?.meta?.totalCount ?? 0);

  const classroomOptions = (classroomsData?.data ?? []).map((c) => ({
    value: String(c.id),
    label: `${c.name} ${c.section}`,
  }));

  const filters: FilterConfig[] = [
    { key: 'classroom_id', label: 'Classroom', options: classroomOptions },
    {
      key: 'type',
      label: 'Type',
      options: [
        { value: 'STUDENT', label: 'Student' },
        { value: 'TEACHER', label: 'Teacher' },
      ],
    },
    {
      key: 'status',
      label: 'Status',
      options: [
        { value: 'PRESENT', label: 'Present' },
        { value: 'ABSENT', label: 'Absent' },
        { value: 'LEAVE', label: 'Leave' },
        { value: 'SICK', label: 'Sick' },
      ],
    },
  ];

  const columns = useMemo<ColumnDef<AttendanceRecord, unknown>[]>(
    () => [
      {
        accessorKey: 'date',
        header: 'Date',
        cell: ({ row }) => new Date(row.original.date).toLocaleDateString(),
      },
      {
        id: 'name',
        header: 'Name',
        cell: ({ row }) => {
          const r = row.original;
          if (r.student) return `${r.student.first_name} ${r.student.last_name}`;
          if (r.teacher) return `${r.teacher.first_name} ${r.teacher.last_name}`;
          return '—';
        },
      },
      {
        accessorKey: 'type',
        header: 'Type',
        cell: ({ row }) => (
          <Badge variant="outline" className="text-xs">
            {row.original.type}
          </Badge>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[row.original.status]}`}
          >
            {row.original.status}
          </span>
        ),
      },
      {
        accessorKey: 'notes',
        header: 'Notes',
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">{row.original.notes || '—'}</span>
        ),
      },
    ],
    [],
  );

  function handleFilterChange(key: string, value: string) {
    setFilterValues((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Records"
        description="View historical attendance records"
        breadcrumbs={[
          { label: 'Attendance', href: '/attendance' },
          { label: 'Records' },
        ]}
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
        onSearchChange={setSearch}
        searchPlaceholder="Search records..."
        filters={filters}
        filterValues={filterValues}
        onFilterChange={handleFilterChange}
        isLoading={isLoading}
        emptyMessage="No attendance records found."
      />
    </div>
  );
}
