'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, Eye, Pencil, Trash2 } from 'lucide-react';

import { DataTable } from '@/components/organisms/DataTable';
import type { FilterConfig } from '@/components/molecules/DataTableFilters';
import { PageHeader } from '@/components/molecules/PageHeader';
import { FormField } from '@/components/molecules/FormField';
import { FormSelect } from '@/components/molecules/FormSelect';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { useExams, useCreateExam, useUpdateExam, useDeleteExam } from '@/hooks/useExams';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import type { Exam, ExamType } from '@/lib/api/exams';

// ─── Constants ────────────────────────────────────────────────────────────────

const EXAM_TYPES: ExamType[] = ['UNIT_TEST', 'MID_TERM', 'FINAL', 'QUARTERLY'];

const EXAM_TYPE_LABELS: Record<ExamType, string> = {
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

const CURRENT_YEAR = new Date().getFullYear();
const ACADEMIC_YEARS = Array.from({ length: 5 }, (_, i) => {
  const y = CURRENT_YEAR - 1 + i;
  return { value: `${y}-${y + 1}`, label: `${y}-${y + 1}` };
});

// ─── Zod schema ───────────────────────────────────────────────────────────────

const examSchema = z
  .object({
    name: z.string().min(1, { message: 'Name is required' }),
    exam_type: z.enum(['UNIT_TEST', 'MID_TERM', 'FINAL', 'QUARTERLY'], {
      message: 'Exam type is required',
    }),
    academic_year: z
      .string()
      .regex(/^\d{4}-\d{4}$/, { message: 'Format must be YYYY-YYYY (e.g. 2024-2025)' }),
    start_date: z.string().min(1, { message: 'Start date is required' }),
    end_date: z.string().min(1, { message: 'End date is required' }),
  })
  .refine((d) => !d.start_date || !d.end_date || d.end_date >= d.start_date, {
    message: 'End date must be on or after start date',
    path: ['end_date'],
  });

type ExamFormData = z.infer<typeof examSchema>;

// ─── Row actions ──────────────────────────────────────────────────────────────

interface RowActionsProps {
  exam: Exam;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: (exam: Exam) => void;
  onDelete: (exam: Exam) => void;
}

function RowActions({ exam, canEdit, canDelete, onEdit, onDelete }: RowActionsProps) {
  const router = useRouter();

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => router.push(`/exams/${exam.id}`)}
        title="View"
      >
        <Eye className="size-4" />
      </Button>
      {canEdit && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onEdit(exam)}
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
          onClick={() => onDelete(exam)}
          title="Delete"
        >
          <Trash2 className="size-4" />
        </Button>
      )}
    </div>
  );
}

// ─── Exam Form ────────────────────────────────────────────────────────────────

interface ExamFormProps {
  defaultValues?: Partial<ExamFormData>;
  onSubmit: (data: ExamFormData) => void;
  isSubmitting: boolean;
  submitLabel: string;
}

function ExamForm({ defaultValues, onSubmit, isSubmitting, submitLabel }: ExamFormProps) {
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<ExamFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(examSchema) as any,
    defaultValues,
  });

  useEffect(() => {
    reset(defaultValues ?? {});
  }, [defaultValues, reset]);

  const examTypeOptions = EXAM_TYPES.map((t) => ({
    value: t,
    label: EXAM_TYPE_LABELS[t],
  }));

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 p-4">
      <FormField
        label="Exam Name"
        required
        registration={register('name')}
        placeholder="e.g. Term 1 Exam"
        error={errors.name?.message}
      />

      <Controller
        name="exam_type"
        control={control}
        render={({ field }) => (
          <FormSelect
            label="Exam Type"
            name="exam_type"
            required
            value={field.value ?? ''}
            onChange={(val) => field.onChange(val as ExamType)}
            options={examTypeOptions}
            placeholder="Select type..."
            error={errors.exam_type?.message}
          />
        )}
      />

      <Controller
        name="academic_year"
        control={control}
        render={({ field }) => (
          <FormSelect
            label="Academic Year"
            name="academic_year"
            required
            value={field.value ?? ''}
            onChange={field.onChange}
            options={ACADEMIC_YEARS}
            placeholder="Select year..."
            error={errors.academic_year?.message}
          />
        )}
      />

      <FormField
        label="Start Date"
        type="date"
        required
        registration={register('start_date')}
        error={errors.start_date?.message}
      />

      <FormField
        label="End Date"
        type="date"
        required
        registration={register('end_date')}
        error={errors.end_date?.message}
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

export default function ExamsPage() {
  const { can } = usePermission();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({
    exam_type: '',
    academic_year: '',
  });

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Exam | null>(null);

  const params = {
    page,
    limit,
    ...(filterValues.exam_type ? { exam_type: filterValues.exam_type as ExamType } : {}),
    ...(filterValues.academic_year ? { academic_year: filterValues.academic_year } : {}),
  };

  const { data, isLoading } = useExams(params);
  const createExam = useCreateExam();
  const updateExam = useUpdateExam();
  const deleteExam = useDeleteExam();

  // Handle both paginated and plain array responses
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const paginatedData = data as any;
  const exams: Exam[] = Array.isArray(data) ? data : paginatedData?.data ?? [];
  const totalCount = Array.isArray(data)
    ? data.length
    : (paginatedData?.meta?.total ?? paginatedData?.meta?.totalCount ?? 0);

  const examTypeOptions = EXAM_TYPES.map((t) => ({ value: t, label: EXAM_TYPE_LABELS[t] }));

  const filters: FilterConfig[] = [
    { key: 'exam_type', label: 'All Types', options: examTypeOptions },
    { key: 'academic_year', label: 'All Years', options: ACADEMIC_YEARS },
  ];

  function handleFilterChange(key: string, value: string) {
    setFilterValues((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }

  function openCreate() {
    setEditingExam(null);
    setSheetOpen(true);
  }

  function openEdit(exam: Exam) {
    setEditingExam(exam);
    setSheetOpen(true);
  }

  function handleSheetClose(open: boolean) {
    setSheetOpen(open);
    if (!open) setEditingExam(null);
  }

  function handleCreate(data: ExamFormData) {
    createExam.mutate(data, { onSuccess: () => setSheetOpen(false) });
  }

  function handleUpdate(data: ExamFormData) {
    if (!editingExam) return;
    updateExam.mutate(
      { id: editingExam.id, data },
      { onSuccess: () => { setSheetOpen(false); setEditingExam(null); } },
    );
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    deleteExam.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
  }

  const editDefaults: Partial<ExamFormData> | undefined = editingExam
    ? {
        name: editingExam.name,
        exam_type: editingExam.exam_type,
        academic_year: editingExam.academic_year,
        start_date: editingExam.start_date?.slice(0, 10),
        end_date: editingExam.end_date?.slice(0, 10),
      }
    : undefined;

  const columns = useMemo<ColumnDef<Exam, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      },
      {
        accessorKey: 'exam_type',
        header: 'Type',
        cell: ({ row }) => {
          const type = row.original.exam_type;
          return (
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${EXAM_TYPE_COLORS[type]}`}
            >
              {EXAM_TYPE_LABELS[type]}
            </span>
          );
        },
      },
      {
        accessorKey: 'academic_year',
        header: 'Academic Year',
        cell: ({ row }) => (
          <Badge variant="outline" className="text-xs font-mono">
            {row.original.academic_year}
          </Badge>
        ),
      },
      {
        accessorKey: 'start_date',
        header: 'Start Date',
        cell: ({ row }) =>
          row.original.start_date
            ? new Date(row.original.start_date).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })
            : '—',
      },
      {
        accessorKey: 'end_date',
        header: 'End Date',
        cell: ({ row }) =>
          row.original.end_date
            ? new Date(row.original.end_date).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })
            : '—',
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            exam={row.original}
            canEdit={can(PERMISSIONS.EXAM_UPDATE)}
            canDelete={can(PERMISSIONS.EXAM_DELETE)}
            onEdit={openEdit}
            onDelete={setDeleteTarget}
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
        title="Exams"
        description="Manage exam schedules across academic years."
        action={
          can(PERMISSIONS.EXAM_CREATE)
            ? {
                label: 'Add Exam',
                onClick: openCreate,
                icon: <Plus className="mr-1 size-4" />,
              }
            : undefined
        }
      />

      <DataTable
        columns={columns}
        data={exams}
        totalCount={totalCount}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search exams..."
        filters={filters}
        filterValues={filterValues}
        onFilterChange={handleFilterChange}
        isLoading={isLoading}
        emptyMessage="No exams found. Create one to get started."
      />

      {/* Create / Edit Sheet */}
      <Sheet open={sheetOpen} onOpenChange={handleSheetClose}>
        <SheetContent side="right" className="sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{editingExam ? 'Edit Exam' : 'Add Exam'}</SheetTitle>
            <SheetDescription>
              {editingExam
                ? 'Update the exam details below.'
                : 'Fill in the details to create a new exam.'}
            </SheetDescription>
          </SheetHeader>

          <ExamForm
            key={editingExam?.id ?? 'create'}
            defaultValues={editDefaults}
            onSubmit={editingExam ? handleUpdate : handleCreate}
            isSubmitting={createExam.isPending || updateExam.isPending}
            submitLabel={editingExam ? 'Save Changes' : 'Create Exam'}
          />
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete Exam"
        description={`Are you sure you want to delete "${deleteTarget?.name ?? 'this exam'}"? This action cannot be undone.`}
        confirmLabel="Delete Exam"
        variant="destructive"
        isLoading={deleteExam.isPending}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
