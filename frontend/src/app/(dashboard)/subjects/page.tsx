'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, Eye, Pencil, Trash2 } from 'lucide-react';

import { DataTable } from '@/components/organisms/DataTable';
import type { FilterConfig } from '@/components/molecules/DataTableFilters';
import { PageHeader } from '@/components/molecules/PageHeader';
import { FormSelect } from '@/components/molecules/FormSelect';
import { FormField } from '@/components/molecules/FormField';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';

import {
  useSubjects,
  useSubjectCatalogs,
  useCreateSubject,
  useUpdateSubject,
  useDeleteSubject,
} from '@/hooks/useSubjects';
import { useAllClassrooms } from '@/hooks/useClassrooms';
import { useTeachers } from '@/hooks/useTeachers';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import { createSubjectSchema, type CreateSubjectFormData } from '@/lib/validators/subject';
import type { Subject } from '@/types/models';

// ─── Row actions ──────────────────────────────────────────────────────────────

interface RowActionsProps {
  subject: Subject;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: (subject: Subject) => void;
  onDelete: (subject: Subject) => void;
}

function RowActions({ subject, canEdit, canDelete, onEdit, onDelete }: RowActionsProps) {
  const router = useRouter();

  return (
    <div className="relative flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => router.push(`/subjects/${subject.id}`)}
        title="View"
      >
        <Eye className="size-4" />
      </Button>
      {canEdit && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onEdit(subject)}
          title="Edit"
        >
          <Pencil className="size-4" />
        </Button>
      )}
      {canDelete && (
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-destructive hover:text-destructive"
          onClick={() => onDelete(subject)}
          title="Delete"
        >
          <Trash2 className="size-4" />
        </Button>
      )}
    </div>
  );
}

// ─── Subject Form ─────────────────────────────────────────────────────────────

interface SubjectFormProps {
  defaultValues?: Partial<CreateSubjectFormData>;
  onSubmit: (data: CreateSubjectFormData) => void;
  isSubmitting: boolean;
  catalogOptions: { value: string; label: string }[];
  classroomOptions: { value: string; label: string }[];
  teacherOptions: { value: string; label: string }[];
  submitLabel: string;
}

function SubjectForm({
  defaultValues,
  onSubmit,
  isSubmitting,
  catalogOptions,
  classroomOptions,
  teacherOptions,
  submitLabel,
}: SubjectFormProps) {
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<CreateSubjectFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(createSubjectSchema) as any,
    defaultValues,
  });

  // Sync defaultValues when switching between create/edit
  useEffect(() => {
    reset(defaultValues ?? {});
  }, [defaultValues, reset]);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 p-4">
      <Controller
        name="subject_catalog_id"
        control={control}
        render={({ field }) => (
          <FormSelect
            label="Subject"
            name="subject_catalog_id"
            required
            value={field.value != null ? String(field.value) : ''}
            onChange={(val) => field.onChange(Number(val))}
            options={catalogOptions}
            placeholder="Select subject..."
            error={errors.subject_catalog_id?.message}
          />
        )}
      />

      <Controller
        name="class_id"
        control={control}
        render={({ field }) => (
          <FormSelect
            label="Classroom"
            name="class_id"
            required
            value={field.value != null ? String(field.value) : ''}
            onChange={(val) => field.onChange(Number(val))}
            options={classroomOptions}
            placeholder="Select classroom..."
            error={errors.class_id?.message}
          />
        )}
      />

      <Controller
        name="teacher_id"
        control={control}
        render={({ field }) => (
          <FormSelect
            label="Teacher"
            name="teacher_id"
            required
            value={field.value != null ? String(field.value) : ''}
            onChange={(val) => field.onChange(Number(val))}
            options={teacherOptions}
            placeholder="Select teacher..."
            error={errors.teacher_id?.message}
          />
        )}
      />

      <FormField
        label="Passing Marks"
        type="number"
        required
        registration={register('passing_marks')}
        placeholder="e.g. 35"
        error={errors.passing_marks?.message}
      />

      <div className="mt-2 flex justify-end gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SubjectsPage() {
  const { can } = usePermission();

  // Pagination + filter state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [filterClassId, setFilterClassId] = useState('');
  const [filterTeacherId, setFilterTeacherId] = useState('');

  // Sheet + delete dialog state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Subject | null>(null);

  // Data queries
  const { data: subjectsData, isLoading } = useSubjects({
    page,
    limit,
    ...(filterClassId ? { class_id: Number(filterClassId) } : {}),
    ...(filterTeacherId ? { teacher_id: Number(filterTeacherId) } : {}),
  });

  const { data: catalogs } = useSubjectCatalogs();
  const { data: classroomsData } = useAllClassrooms();
  const { data: teachers } = useTeachers();

  // Mutations
  const createSubject = useCreateSubject();
  const updateSubject = useUpdateSubject();
  const deleteSubject = useDeleteSubject();

  // Dropdown options (memoised to avoid recomputing on every render)
  const catalogOptions = useMemo(
    () =>
      (catalogs ?? []).map((c) => ({
        value: String(c.id),
        label: `${c.name} (${c.code})`,
      })),
    [catalogs],
  );

  const classroomOptions = useMemo(
    () =>
      (classroomsData?.data ?? []).map((c) => ({
        value: String(c.id),
        label: `${c.name} ${c.section}`,
      })),
    [classroomsData],
  );

  const teacherOptions = useMemo(
    () =>
      (teachers ?? []).map((t) => ({
        value: String(t.id),
        label: `${t.first_name} ${t.last_name}`,
      })),
    [teachers],
  );

  // Classroom lookup map for display in table
  const classroomMap = useMemo(() => {
    const map: Record<number, string> = {};
    for (const c of classroomsData?.data ?? []) {
      map[c.id] = `${c.name} ${c.section}`;
    }
    return map;
  }, [classroomsData]);

  // Filter configs for DataTable
  const filters: FilterConfig[] = [
    {
      key: 'class_id',
      label: 'All Classrooms',
      options: classroomOptions,
    },
    {
      key: 'teacher_id',
      label: 'All Teachers',
      options: teacherOptions,
    },
  ];

  const filterValues: Record<string, string> = {
    class_id: filterClassId,
    teacher_id: filterTeacherId,
  };

  function handleFilterChange(key: string, value: string) {
    setPage(1);
    if (key === 'class_id') setFilterClassId(value);
    if (key === 'teacher_id') setFilterTeacherId(value);
  }

  // Sheet helpers
  function openCreate() {
    setEditingSubject(null);
    setSheetOpen(true);
  }

  function openEdit(subject: Subject) {
    setEditingSubject(subject);
    setSheetOpen(true);
  }

  function handleSheetClose(open: boolean) {
    setSheetOpen(open);
    if (!open) setEditingSubject(null);
  }

  // Form submission
  function handleCreate(data: CreateSubjectFormData) {
    createSubject.mutate(data, {
      onSuccess: () => {
        setSheetOpen(false);
      },
    });
  }

  function handleUpdate(data: CreateSubjectFormData) {
    if (!editingSubject) return;
    updateSubject.mutate(
      { id: editingSubject.id, data },
      {
        onSuccess: () => {
          setSheetOpen(false);
          setEditingSubject(null);
        },
      },
    );
  }

  // Delete helpers
  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    deleteSubject.mutate(deleteTarget.id, {
      onSuccess: () => setDeleteTarget(null),
    });
  }

  // Default values for the form (edit mode)
  const editDefaults: Partial<CreateSubjectFormData> | undefined = editingSubject
    ? {
        subject_catalog_id: editingSubject.subject_catalog?.id,
        class_id: editingSubject.class_id,
        teacher_id: editingSubject.teacher_id,
        passing_marks: editingSubject.passing_marks,
      }
    : undefined;

  // Column definitions
  const columns: ColumnDef<Subject, unknown>[] = [
    {
      id: 'subject_name',
      header: 'Subject',
      cell: ({ row }) => (
        <span className="font-medium">
          {row.original.subject_catalog?.name ?? '—'}
        </span>
      ),
    },
    {
      id: 'classroom',
      header: 'Classroom',
      cell: ({ row }) => classroomMap[row.original.class_id] ?? `Class #${row.original.class_id}`,
    },
    {
      id: 'teacher',
      header: 'Teacher',
      cell: ({ row }) => {
        const t = row.original.teacher;
        if (!t?.user) return <span className="text-muted-foreground">N/A</span>;
        return `${t.user.first_name} ${t.user.last_name}`;
      },
    },
    {
      id: 'passing_marks',
      header: 'Passing Marks',
      cell: ({ row }) =>
        row.original.passing_marks != null ? row.original.passing_marks : '—',
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => (
        <RowActions
          subject={row.original}
          canEdit={can(PERMISSIONS.SUBJECT_UPDATE)}
          canDelete={can(PERMISSIONS.SUBJECT_DELETE)}
          onEdit={openEdit}
          onDelete={setDeleteTarget}
        />
      ),
    },
  ];

  const subjects = subjectsData?.data ?? [];
  const totalCount = subjectsData?.meta?.totalCount ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subjects"
        description="Manage subjects assigned to classrooms and teachers."
        action={
          can(PERMISSIONS.SUBJECT_CREATE)
            ? {
                label: 'Add Subject',
                onClick: openCreate,
                icon: <Plus className="mr-1 size-4" />,
              }
            : undefined
        }
      />

      <DataTable
        columns={columns}
        data={subjects}
        totalCount={totalCount}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search subjects..."
        filters={filters}
        filterValues={filterValues}
        onFilterChange={handleFilterChange}
        isLoading={isLoading}
        emptyMessage="No subjects found. Add one to get started."
      />

      {/* Create / Edit Sheet */}
      <Sheet open={sheetOpen} onOpenChange={handleSheetClose}>
        <SheetContent side="right" className="sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{editingSubject ? 'Edit Subject' : 'Add Subject'}</SheetTitle>
            <SheetDescription>
              {editingSubject
                ? 'Update the subject details below.'
                : 'Fill in the details to assign a subject to a classroom.'}
            </SheetDescription>
          </SheetHeader>

          <SubjectForm
            key={editingSubject?.id ?? 'create'}
            defaultValues={editDefaults}
            onSubmit={editingSubject ? handleUpdate : handleCreate}
            isSubmitting={createSubject.isPending || updateSubject.isPending}
            catalogOptions={catalogOptions}
            classroomOptions={classroomOptions}
            teacherOptions={teacherOptions}
            submitLabel={editingSubject ? 'Save Changes' : 'Create Subject'}
          />
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete Subject"
        description={`Are you sure you want to delete "${deleteTarget?.subject_catalog?.name ?? 'this subject'}"? This action cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={handleDeleteConfirm}
        isLoading={deleteSubject.isPending}
      />
    </div>
  );
}
