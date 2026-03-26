'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, Eye, Zap, Trash2 } from 'lucide-react';

import { DataTable } from '@/components/organisms/DataTable';
import { PageHeader } from '@/components/molecules/PageHeader';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  useTimetables,
  useDeleteTimetable,
  useActivateTimetable,
} from '@/hooks/useTimetable';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import type { Timetable, DayOfWeek } from '@/lib/api/timetable';

// ─── Constants ───────────────────────────────────────────────────────────────

const DAY_SHORT: Record<DayOfWeek, string> = {
  MONDAY: 'Mon',
  TUESDAY: 'Tue',
  WEDNESDAY: 'Wed',
  THURSDAY: 'Thu',
  FRIDAY: 'Fri',
  SATURDAY: 'Sat',
  SUNDAY: 'Sun',
};

// ─── Row Actions ─────────────────────────────────────────────────────────────

interface RowActionsProps {
  timetable: Timetable;
  canDelete: boolean;
  canActivate: boolean;
  onDelete: (t: Timetable) => void;
  onActivate: (t: Timetable) => void;
}

function RowActions({ timetable, canDelete, canActivate, onDelete, onActivate }: RowActionsProps) {
  const router = useRouter();

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => router.push(`/timetable/${timetable.id}`)}
        title="View"
      >
        <Eye className="size-4" />
      </Button>
      {canActivate && !timetable.is_active && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onActivate(timetable)}
          title="Activate"
        >
          <Zap className="size-4" />
        </Button>
      )}
      {canDelete && (
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-destructive hover:text-destructive"
          onClick={() => onDelete(timetable)}
          title="Delete"
        >
          <Trash2 className="size-4" />
        </Button>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function TimetablePage() {
  const router = useRouter();
  const { can } = usePermission();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<Timetable | null>(null);
  const [activateTarget, setActivateTarget] = useState<Timetable | null>(null);

  const { data, isLoading } = useTimetables({ page, limit });
  const deleteTimetable = useDeleteTimetable();
  const activateTimetable = useActivateTimetable();

  // Handle both paginated and plain array responses
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const paginatedData = data as any;
  const timetables: Timetable[] = Array.isArray(data) ? data : paginatedData?.data ?? [];
  const totalCount = Array.isArray(data)
    ? data.length
    : (paginatedData?.meta?.totalCount ?? paginatedData?.meta?.total ?? 0);

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    deleteTimetable.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
  }

  function handleActivateConfirm() {
    if (!activateTarget) return;
    activateTimetable.mutate(activateTarget.id, { onSuccess: () => setActivateTarget(null) });
  }

  const columns = useMemo<ColumnDef<Timetable, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => (
          <span className="font-medium">{row.original.name}</span>
        ),
      },
      {
        accessorKey: 'academic_year',
        header: 'Academic Year',
        cell: ({ row }) => (
          <Badge variant="outline" className="font-mono text-xs">
            {row.original.academic_year}
          </Badge>
        ),
      },
      {
        id: 'working_days',
        header: 'Working Days',
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {row.original.working_days.map((day) => (
              <span
                key={day}
                className="inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700"
              >
                {DAY_SHORT[day]}
              </span>
            ))}
          </div>
        ),
      },
      {
        id: 'periods',
        header: 'Periods',
        cell: ({ row }) => {
          const count = row.original.periods?.length ?? 0;
          return (
            <span className="inline-flex items-center rounded-full bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-700">
              {count} {count === 1 ? 'period' : 'periods'}
            </span>
          );
        },
      },
      {
        id: 'is_active',
        header: 'Status',
        cell: ({ row }) =>
          row.original.is_active ? (
            <span className="inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
              Active
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">
              Inactive
            </span>
          ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            timetable={row.original}
            canDelete={can(PERMISSIONS.TIMETABLE_DELETE)}
            canActivate={can(PERMISSIONS.TIMETABLE_UPDATE)}
            onDelete={setDeleteTarget}
            onActivate={setActivateTarget}
          />
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [can],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timetable"
        description="Manage school timetables and classroom schedules."
        action={
          can(PERMISSIONS.TIMETABLE_CREATE)
            ? {
                label: 'New Timetable',
                onClick: () => router.push('/timetable/new'),
                icon: <Plus className="mr-1 size-4" />,
              }
            : undefined
        }
      />

      <DataTable
        columns={columns}
        data={timetables}
        totalCount={totalCount}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search timetables..."
        isLoading={isLoading}
        emptyMessage="No timetables found. Create one to get started."
      />

      {/* Activate Confirmation */}
      <ConfirmDialog
        open={!!activateTarget}
        onOpenChange={(open) => { if (!open) setActivateTarget(null); }}
        title="Activate Timetable"
        description={`Activate "${activateTarget?.name ?? 'this timetable'}"? All other timetables will be deactivated.`}
        confirmLabel="Activate"
        isLoading={activateTimetable.isPending}
        onConfirm={handleActivateConfirm}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete Timetable"
        description={`Are you sure you want to delete "${deleteTarget?.name ?? 'this timetable'}"? This action cannot be undone.`}
        confirmLabel="Delete Timetable"
        variant="destructive"
        isLoading={deleteTimetable.isPending}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
