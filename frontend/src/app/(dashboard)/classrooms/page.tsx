'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, Eye, Pencil, Trash2, MoreHorizontal } from 'lucide-react';

import { DataTable } from '@/components/organisms/DataTable';
import type { FilterConfig } from '@/components/molecules/DataTableFilters';
import { PageHeader } from '@/components/molecules/PageHeader';
import { FormField } from '@/components/molecules/FormField';
import { FormSelect } from '@/components/molecules/FormSelect';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';

import {
  useClassrooms,
  useCreateClassroom,
  useUpdateClassroom,
  useDeleteClassroom,
} from '@/hooks/useClassrooms';
import { useTeachers } from '@/hooks/useTeachers';
import { usePermission } from '@/hooks/usePermission';
import { useDebounce } from '@/hooks/useDebounce';
import { PERMISSIONS } from '@/lib/permissions';
import {
  createClassroomSchema,
  type CreateClassroomFormData,
} from '@/lib/validators/classroom';
import type { Classroom } from '@/types/models';

// ─── Academic year options ────────────────────────────────────────────────────

const CURRENT_YEAR = new Date().getFullYear();
const ACADEMIC_YEAR_OPTIONS = Array.from({ length: 5 }, (_, i) => {
  const start = CURRENT_YEAR - 1 + i;
  const label = `${start}-${start + 1}`;
  return { value: label, label };
});

// ─── Row action menu ──────────────────────────────────────────────────────────

interface RowActionsProps {
  canEdit: boolean;
  canDelete: boolean;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function RowActions({ canEdit, canDelete, onView, onEdit, onDelete }: RowActionsProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Open actions"
      >
        <MoreHorizontal className="size-4" />
      </Button>

      {open && (
        <>
          {/* Backdrop to close menu */}
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-1 w-36 rounded-lg border border-border bg-background shadow-md py-1 text-sm">
            <button
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-muted/50 transition-colors"
              onClick={() => { setOpen(false); onView(); }}
            >
              <Eye className="size-3.5 text-muted-foreground" />
              View
            </button>
            {canEdit && (
              <button
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-muted/50 transition-colors"
                onClick={() => { setOpen(false); onEdit(); }}
              >
                <Pencil className="size-3.5 text-muted-foreground" />
                Edit
              </button>
            )}
            {canDelete && (
              <button
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-destructive hover:bg-destructive/10 transition-colors"
                onClick={() => { setOpen(false); onDelete(); }}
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
}

// ─── Classroom form (used inside Sheet) ──────────────────────────────────────

interface ClassroomFormProps {
  defaultValues?: Partial<CreateClassroomFormData>;
  isEditing: boolean;
  isSubmitting: boolean;
  teacherOptions: { value: string; label: string }[];
  onSubmit: (data: CreateClassroomFormData) => void;
  onCancel: () => void;
}

function ClassroomForm({
  defaultValues,
  isEditing,
  isSubmitting,
  teacherOptions,
  onSubmit,
  onCancel,
}: ClassroomFormProps) {
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<CreateClassroomFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(createClassroomSchema) as any,
    defaultValues: {
      name: '',
      section: '',
      room_number: '',
      academic_year: '',
      class_teacher_id: undefined,
      ...defaultValues,
    },
  });

  // Reset form whenever defaultValues change (switching create ↔ edit)
  useEffect(() => {
    reset({
      name: '',
      section: '',
      room_number: '',
      academic_year: '',
      class_teacher_id: undefined,
      ...defaultValues,
    });
  }, [defaultValues, reset]);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 px-4 pb-4">
      <FormField
        label="Class Name"
        required
        registration={register('name')}
        placeholder="e.g. Grade 10"
        error={errors.name?.message}
      />

      <FormField
        label="Section"
        required
        registration={register('section')}
        placeholder="e.g. A"
        error={errors.section?.message}
      />

      <FormField
        label="Room Number"
        required
        registration={register('room_number')}
        placeholder="e.g. 101"
        error={errors.room_number?.message}
      />

      <FormField
        label="Academic Year"
        required
        registration={register('academic_year')}
        placeholder="2024-2025"
        error={errors.academic_year?.message}
      />

      <Controller
        control={control}
        name="class_teacher_id"
        render={({ field }) => (
          <FormSelect
            label="Class Teacher"
            required
            name="class_teacher_id"
            value={field.value ? String(field.value) : ''}
            onChange={(val) => field.onChange(val ? Number(val) : undefined)}
            options={teacherOptions}
            placeholder="Select a teacher"
            error={errors.class_teacher_id?.message}
          />
        )}
      />

      <div className="flex gap-2 pt-2">
        <Button type="submit" disabled={isSubmitting} className="flex-1">
          {isSubmitting ? (isEditing ? 'Saving...' : 'Creating...') : (isEditing ? 'Save Changes' : 'Create Classroom')}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function ClassroomsPage() {
  const router = useRouter();
  const { can } = usePermission();

  // ── Table state ──
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});

  const debouncedSearch = useDebounce(search, 350);

  // ── Sheet state ──
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingClassroom, setEditingClassroom] = useState<Classroom | null>(null);

  // ── Delete state ──
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // ── Data ──
  const { data: classroomData, isLoading } = useClassrooms({
    page,
    limit,
    name: debouncedSearch || undefined,
    academic_year: filterValues['academic_year'] || undefined,
  });

  const { data: teachersData } = useTeachers();

  const createClassroom = useCreateClassroom();
  const updateClassroom = useUpdateClassroom();
  const deleteClassroom = useDeleteClassroom();

  // ── Derived data ──
  const classrooms = classroomData?.data ?? [];
  const meta = classroomData?.meta;
  const totalCount = meta?.totalCount ?? 0;

  // Teachers are returned as Teacher[] (not paginated)
  const teacherOptions = useMemo(
    () =>
      (Array.isArray(teachersData) ? teachersData : []).map((t) => ({
        value: String(t.id),
        label: `${t.first_name} ${t.last_name}`,
      })),
    [teachersData]
  );

  // ── Permissions ──
  const canCreate = can(PERMISSIONS.CLASSROOM_CREATE);
  const canEdit = can(PERMISSIONS.CLASSROOM_UPDATE);
  const canDelete = can(PERMISSIONS.CLASSROOM_DELETE);

  // ── Handlers ──
  const handleOpenCreate = useCallback(() => {
    setEditingClassroom(null);
    setSheetOpen(true);
  }, []);

  const handleOpenEdit = useCallback((classroom: Classroom) => {
    setEditingClassroom(classroom);
    setSheetOpen(true);
  }, []);

  const handleSheetOpenChange = useCallback((open: boolean) => {
    setSheetOpen(open);
    if (!open) setEditingClassroom(null);
  }, []);

  const handleSubmit = useCallback(
    (data: CreateClassroomFormData) => {
      if (editingClassroom) {
        updateClassroom.mutate(
          { id: editingClassroom.id, data },
          {
            onSuccess: () => {
              setSheetOpen(false);
              setEditingClassroom(null);
            },
          }
        );
      } else {
        createClassroom.mutate(data, {
          onSuccess: () => {
            setSheetOpen(false);
          },
        });
      }
    },
    [editingClassroom, createClassroom, updateClassroom]
  );

  const handleConfirmDelete = useCallback(() => {
    if (deletingId == null) return;
    deleteClassroom.mutate(deletingId, {
      onSuccess: () => setDeletingId(null),
      onError: () => setDeletingId(null),
    });
  }, [deletingId, deleteClassroom]);

  const handleFilterChange = useCallback((key: string, value: string) => {
    setFilterValues((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }, []);

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  // ── Filters config ──
  const filters: FilterConfig[] = [
    {
      key: 'academic_year',
      label: 'Academic Year',
      options: ACADEMIC_YEAR_OPTIONS,
    },
  ];

  // ── Columns ──
  const columns: ColumnDef<Classroom, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => (
          <span className="font-medium">{row.original.name}</span>
        ),
      },
      {
        accessorKey: 'section',
        header: 'Section',
      },
      {
        accessorKey: 'academic_year',
        header: 'Academic Year',
      },
      {
        id: 'class_teacher',
        header: 'Class Teacher',
        cell: ({ row }) => {
          const t = row.original.class_teacher;
          return t ? `${t.first_name} ${t.last_name}` : 'N/A';
        },
      },
      {
        id: 'student_count',
        header: 'Students',
        cell: ({ row }) => (
          <span className="tabular-nums">
            {row.original.student_count ?? '—'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            canEdit={canEdit}
            canDelete={canDelete}
            onView={() => router.push(`/classrooms/${row.original.id}`)}
            onEdit={() => handleOpenEdit(row.original)}
            onDelete={() => setDeletingId(row.original.id)}
          />
        ),
      },
    ],
    [canEdit, canDelete, router, handleOpenEdit]
  );

  // ── Sheet default values ──
  const sheetDefaultValues = useMemo<Partial<CreateClassroomFormData> | undefined>(() => {
    if (!editingClassroom) return undefined;
    return {
      name: editingClassroom.name,
      section: editingClassroom.section,
      room_number: editingClassroom.room_number,
      academic_year: editingClassroom.academic_year,
      class_teacher_id: editingClassroom.class_teacher_id,
    };
  }, [editingClassroom]);

  const isSubmitting = createClassroom.isPending || updateClassroom.isPending;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Classrooms"
        description="Manage classrooms, sections, and class teachers."
        action={
          canCreate
            ? {
                label: 'Add Classroom',
                onClick: handleOpenCreate,
                icon: <Plus className="mr-1.5 size-4" />,
                permission: PERMISSIONS.CLASSROOM_CREATE,
              }
            : undefined
        }
      />

      <DataTable
        columns={columns}
        data={classrooms}
        totalCount={totalCount}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        searchValue={search}
        onSearchChange={handleSearchChange}
        searchPlaceholder="Search by class name..."
        filters={filters}
        filterValues={filterValues}
        onFilterChange={handleFilterChange}
        isLoading={isLoading}
        emptyMessage="No classrooms found. Add one to get started."
      />

      {/* Create / Edit Sheet */}
      <Sheet open={sheetOpen} onOpenChange={handleSheetOpenChange}>
        <SheetContent side="right" className="sm:max-w-md overflow-y-auto">
          <SheetHeader className="mb-2">
            <SheetTitle>
              {editingClassroom ? 'Edit Classroom' : 'Add Classroom'}
            </SheetTitle>
            <SheetDescription>
              {editingClassroom
                ? 'Update the classroom details below.'
                : 'Fill in the details to create a new classroom.'}
            </SheetDescription>
          </SheetHeader>

          <ClassroomForm
            key={editingClassroom?.id ?? 'create'}
            defaultValues={sheetDefaultValues}
            isEditing={!!editingClassroom}
            isSubmitting={isSubmitting}
            teacherOptions={teacherOptions}
            onSubmit={handleSubmit}
            onCancel={() => handleSheetOpenChange(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={deletingId != null}
        onOpenChange={(open) => { if (!open) setDeletingId(null); }}
        title="Delete Classroom"
        description="Are you sure you want to delete this classroom? This action cannot be undone and may affect enrolled students."
        confirmLabel="Delete"
        onConfirm={handleConfirmDelete}
        isLoading={deleteClassroom.isPending}
        variant="destructive"
      />
    </div>
  );
}
