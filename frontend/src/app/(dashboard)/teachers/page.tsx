'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import { Eye, Pencil, Trash2, Plus, MoreHorizontal } from 'lucide-react';

import { DataTable } from '@/components/organisms/DataTable';
import { PageHeader } from '@/components/molecules/PageHeader';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { useTeachers, useDeleteTeacher } from '@/hooks/useTeachers';
import { usePermission } from '@/hooks/usePermission';
import { useDebounce } from '@/hooks/useDebounce';
import { PERMISSIONS } from '@/lib/permissions';
import type { Teacher } from '@/types/models';

const TYPE_BADGE_STYLES: Record<string, string> = {
  PGT: 'bg-blue-100 text-blue-700',
  TGT: 'bg-green-100 text-green-700',
  NTT: 'bg-purple-100 text-purple-700',
};

export default function TeachersPage() {
  const router = useRouter();
  const { can } = usePermission();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Teacher | null>(null);

  const { data, isLoading } = useTeachers({ name: debouncedSearch || undefined });
  const deleteTeacher = useDeleteTeacher();

  const allTeachers = data ?? [];
  const totalCount = allTeachers.length;
  const paginated = allTeachers.slice((page - 1) * limit, page * limit);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleLimitChange = (newLimit: number) => {
    setLimit(newLimit);
    setPage(1);
  };

  const columns: ColumnDef<Teacher, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Name',
      cell: ({ row }) => (
        <span className="font-medium text-foreground">
          {row.original.first_name} {row.original.last_name}
        </span>
      ),
    },
    {
      accessorKey: 'department',
      header: 'Department',
      cell: ({ row }) => (
        <span className="text-muted-foreground">{row.original.department}</span>
      ),
    },
    {
      accessorKey: 'type',
      header: 'Type',
      cell: ({ row }) => {
        const type = row.original.type;
        return (
          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${TYPE_BADGE_STYLES[type] ?? 'bg-gray-100 text-gray-700'}`}>
            {type}
          </span>
        );
      },
    },
    {
      accessorKey: 'qualification',
      header: 'Qualification',
      cell: ({ row }) => (
        <span className="text-muted-foreground">{row.original.qualification ?? '—'}</span>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => {
        const teacher = row.original;
        const isOpen = openMenuId === teacher.id;

        return (
          <div className="relative">
            <button
              onClick={() => setOpenMenuId(isOpen ? null : teacher.id)}
              className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Open actions"
            >
              <MoreHorizontal className="size-4" />
            </button>

            {isOpen && (
              <>
                {/* Backdrop to close menu */}
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setOpenMenuId(null)}
                />
                <div className="absolute right-0 z-20 mt-1 w-36 rounded-lg border border-border bg-background shadow-md">
                  <div className="py-1">
                    <button
                      onClick={() => { setOpenMenuId(null); router.push(`/teachers/${teacher.id}`); }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-sm transition-colors hover:bg-muted"
                    >
                      <Eye className="size-4" />
                      View
                    </button>
                    {can(PERMISSIONS.TEACHER_UPDATE) && (
                      <button
                        onClick={() => { setOpenMenuId(null); router.push(`/teachers/${teacher.id}/edit`); }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-sm transition-colors hover:bg-muted"
                      >
                        <Pencil className="size-4" />
                        Edit
                      </button>
                    )}
                    {can(PERMISSIONS.TEACHER_DELETE) && (
                      <button
                        onClick={() => { setOpenMenuId(null); setDeleteTarget(teacher); }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-sm text-destructive transition-colors hover:bg-destructive/10"
                      >
                        <Trash2 className="size-4" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Teachers"
        description="Manage your school's teaching staff"
        breadcrumbs={[{ label: 'Teachers' }]}
        action={
          can(PERMISSIONS.TEACHER_CREATE)
            ? {
                label: 'Add Teacher',
                icon: <Plus className="size-4" />,
                onClick: () => router.push('/teachers/new'),
                permission: PERMISSIONS.TEACHER_CREATE,
              }
            : undefined
        }
      />

      <DataTable
        columns={columns}
        data={paginated}
        totalCount={totalCount}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={handleLimitChange}
        searchValue={search}
        onSearchChange={handleSearchChange}
        searchPlaceholder="Search teachers by name..."
        isLoading={isLoading}
        emptyMessage="No teachers found."
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete Teacher"
        description={
          deleteTarget
            ? `Are you sure you want to delete ${deleteTarget.first_name} ${deleteTarget.last_name}? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        variant="destructive"
        isLoading={deleteTeacher.isPending}
        onConfirm={() => {
          if (deleteTarget) {
            deleteTeacher.mutate(deleteTarget.id, {
              onSuccess: () => setDeleteTarget(null),
            });
          }
        }}
      />
    </div>
  );
}
