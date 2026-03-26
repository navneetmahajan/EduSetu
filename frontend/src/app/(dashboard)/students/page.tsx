'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, MoreHorizontal, Eye, Pencil, Trash2 } from 'lucide-react';

import { DataTable } from '@/components/organisms/DataTable';
import type { FilterConfig } from '@/components/molecules/DataTableFilters';
import { PageHeader } from '@/components/molecules/PageHeader';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { useStudents, useDeleteStudent } from '@/hooks/useStudents';
import { useAllClassrooms } from '@/hooks/useClassrooms';
import { usePermission } from '@/hooks/usePermission';
import { useDebounce } from '@/hooks/useDebounce';
import { PERMISSIONS } from '@/lib/permissions';
import type { Student } from '@/types/models';

export default function StudentsPage() {
  const router = useRouter();
  const { can } = usePermission();

  // Pagination & filter state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState('');
  const [gender, setGender] = useState('');
  const [classroomId, setClassroomId] = useState('');

  // Delete dialog state
  const [deleteId, setDeleteId] = useState<number | null>(null);

  // Row action dropdown state
  const [openActionId, setOpenActionId] = useState<number | null>(null);

  const debouncedSearch = useDebounce(search, 300);

  // Build params — only pass non-empty filters
  const params: Record<string, unknown> = { page, limit };
  if (debouncedSearch) params.name = debouncedSearch;
  if (gender) params.gender = gender;
  if (classroomId) params.classroom_id = Number(classroomId);

  const { data, isLoading } = useStudents(params);
  const { data: classroomsData } = useAllClassrooms();
  const deleteStudent = useDeleteStudent();

  const classroomOptions = (classroomsData?.data ?? []).map((c) => ({
    value: String(c.id),
    label: `${c.name} ${c.section}`,
  }));

  const filters: FilterConfig[] = [
    {
      key: 'classroom_id',
      label: 'All Classrooms',
      options: classroomOptions,
    },
    {
      key: 'gender',
      label: 'All Genders',
      options: [
        { value: 'MALE', label: 'Male' },
        { value: 'FEMALE', label: 'Female' },
        { value: 'OTHER', label: 'Other' },
      ],
    },
  ];

  const filterValues: Record<string, string> = { classroom_id: classroomId, gender };

  function handleFilterChange(key: string, value: string) {
    if (key === 'classroom_id') setClassroomId(value);
    if (key === 'gender') setGender(value);
    setPage(1);
  }

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  const columns: ColumnDef<Student, unknown>[] = [
    {
      id: 'name',
      header: 'Name',
      cell: ({ row }) => (
        <span className="font-medium">
          {row.original.first_name} {row.original.last_name}
        </span>
      ),
    },
    {
      id: 'classroom',
      header: 'Classroom',
      cell: ({ row }) => {
        const cls = row.original.classroom;
        return cls ? (
          <span className="text-sm text-muted-foreground">
            {cls.name} <span className="font-medium text-foreground">{cls.section}</span>
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        );
      },
    },
    {
      accessorKey: 'admission_number',
      header: 'Admission No.',
      cell: ({ getValue }) => (
        <span className="font-mono text-sm">{getValue() as string}</span>
      ),
    },
    {
      accessorKey: 'gender',
      header: 'Gender',
      cell: ({ getValue }) => {
        const val = getValue() as string;
        const colors: Record<string, string> = {
          MALE: 'bg-blue-100 text-blue-700',
          FEMALE: 'bg-pink-100 text-pink-700',
          OTHER: 'bg-purple-100 text-purple-700',
        };
        return (
          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${colors[val] ?? 'bg-muted text-muted-foreground'}`}>
            {val.charAt(0) + val.slice(1).toLowerCase()}
          </span>
        );
      },
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => {
        const id = row.original.id;
        const isOpen = openActionId === id;

        return (
          <div className="relative flex justify-end">
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              onClick={(e) => {
                e.stopPropagation();
                setOpenActionId(isOpen ? null : id);
              }}
              aria-label="Row actions"
            >
              <MoreHorizontal className="size-4" />
            </Button>

            {isOpen && (
              <>
                {/* Backdrop to close dropdown */}
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setOpenActionId(null)}
                />
                <div className="absolute right-0 top-8 z-20 min-w-[140px] rounded-lg border border-border bg-background py-1 shadow-md">
                  <button
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-sm hover:bg-muted transition-colors"
                    onClick={() => { setOpenActionId(null); router.push(`/students/${id}`); }}
                  >
                    <Eye className="size-3.5 text-muted-foreground" />
                    View
                  </button>
                  {can(PERMISSIONS.STUDENT_UPDATE) && (
                    <button
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-sm hover:bg-muted transition-colors"
                      onClick={() => { setOpenActionId(null); router.push(`/students/${id}/edit`); }}
                    >
                      <Pencil className="size-3.5 text-muted-foreground" />
                      Edit
                    </button>
                  )}
                  {can(PERMISSIONS.STUDENT_DELETE) && (
                    <button
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-destructive hover:bg-destructive/10 transition-colors"
                      onClick={() => { setOpenActionId(null); setDeleteId(id); }}
                    >
                      <Trash2 className="size-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        );
      },
    },
  ];

  const students = data?.data ?? [];
  const totalCount = data?.meta?.totalCount ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Students"
        description="Manage student records across your school."
        action={{
          label: 'Add Student',
          onClick: () => router.push('/students/new'),
          permission: PERMISSIONS.STUDENT_CREATE,
          icon: <Plus className="mr-1.5 size-4" />,
        }}
      />

      <DataTable
        columns={columns}
        data={students}
        totalCount={totalCount}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        searchValue={search}
        onSearchChange={handleSearchChange}
        searchPlaceholder="Search by name..."
        filters={filters}
        filterValues={filterValues}
        onFilterChange={handleFilterChange}
        isLoading={isLoading}
        emptyMessage="No students found. Add your first student to get started."
      />

      <ConfirmDialog
        open={deleteId !== null}
        onOpenChange={(open) => { if (!open) setDeleteId(null); }}
        title="Delete Student"
        description="Are you sure you want to delete this student? This action cannot be undone and will remove all associated records."
        confirmLabel="Delete Student"
        variant="destructive"
        isLoading={deleteStudent.isPending}
        onConfirm={() => {
          if (deleteId !== null) {
            deleteStudent.mutate(deleteId, { onSuccess: () => setDeleteId(null) });
          }
        }}
      />
    </div>
  );
}
