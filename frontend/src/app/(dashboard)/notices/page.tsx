'use client';

import { useState, useMemo, useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, Pencil, Trash2 } from 'lucide-react';

import { DataTable } from '@/components/organisms/DataTable';
import type { FilterConfig } from '@/components/molecules/DataTableFilters';
import { PageHeader } from '@/components/molecules/PageHeader';
import { FormField } from '@/components/molecules/FormField';
import { FormSelect } from '@/components/molecules/FormSelect';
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
  useNotices,
  useCreateNotice,
  useUpdateNotice,
  useDeleteNotice,
} from '@/hooks/useNotices';
import { usePermission } from '@/hooks/usePermission';
import { useAuthStore } from '@/stores/authStore';
import { PERMISSIONS } from '@/lib/permissions';
import type { NoticeItem } from '@/lib/api/notices';
import type { NoticeAudience } from '@/types/models';

// ─── Constants ────────────────────────────────────────────────────────────────

const AUDIENCE_VALUES: NoticeAudience[] = [
  'EVERYONE',
  'ALL_STUDENTS',
  'ALL_TEACHERS',
  'ALL_PARENTS',
  'SPECIFIC_CLASS',
  'SPECIFIC_SECTION',
];

const AUDIENCE_LABELS: Record<NoticeAudience, string> = {
  EVERYONE: 'Everyone',
  ALL_STUDENTS: 'All Students',
  ALL_TEACHERS: 'All Teachers',
  ALL_PARENTS: 'All Parents',
  SPECIFIC_CLASS: 'Specific Class',
  SPECIFIC_SECTION: 'Specific Section',
};

const AUDIENCE_COLORS: Record<NoticeAudience, string> = {
  EVERYONE: 'bg-green-100 text-green-700',
  ALL_STUDENTS: 'bg-blue-100 text-blue-700',
  ALL_TEACHERS: 'bg-purple-100 text-purple-700',
  ALL_PARENTS: 'bg-orange-100 text-orange-700',
  SPECIFIC_CLASS: 'bg-teal-100 text-teal-700',
  SPECIFIC_SECTION: 'bg-cyan-100 text-cyan-700',
};

// ─── Zod schema ───────────────────────────────────────────────────────────────

const noticeSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  message: z.string().min(1, 'Message is required'),
  audience: z.enum(
    [
      'EVERYONE',
      'ALL_STUDENTS',
      'ALL_TEACHERS',
      'ALL_PARENTS',
      'SPECIFIC_CLASS',
      'SPECIFIC_SECTION',
    ] as const,
    { message: 'Audience is required' },
  ),
});

type NoticeFormData = z.infer<typeof noticeSchema>;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(dateStr?: string) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// ─── Row Actions ──────────────────────────────────────────────────────────────

interface RowActionsProps {
  notice: NoticeItem;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: (notice: NoticeItem) => void;
  onDelete: (notice: NoticeItem) => void;
}

function RowActions({ notice, canEdit, canDelete, onEdit, onDelete }: RowActionsProps) {
  return (
    <div className="flex items-center gap-1">
      {canEdit && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onEdit(notice)}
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
          onClick={() => onDelete(notice)}
          title="Delete"
        >
          <Trash2 className="size-4" />
        </Button>
      )}
    </div>
  );
}

// ─── Notice Form ──────────────────────────────────────────────────────────────

interface NoticeFormProps {
  defaultValues?: Partial<NoticeFormData>;
  onSubmit: (data: NoticeFormData) => void;
  isSubmitting: boolean;
  submitLabel: string;
}

function NoticeForm({ defaultValues, onSubmit, isSubmitting, submitLabel }: NoticeFormProps) {
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<NoticeFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(noticeSchema) as any,
    defaultValues: {
      audience: 'EVERYONE',
      ...defaultValues,
    },
  });

  useEffect(() => {
    reset({
      audience: 'EVERYONE',
      ...defaultValues,
    });
  }, [defaultValues, reset]);

  const audienceOptions = AUDIENCE_VALUES.map((a) => ({
    value: a,
    label: AUDIENCE_LABELS[a],
  }));

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 p-4">
      <FormField
        label="Title"
        required
        registration={register('title')}
        placeholder="e.g. School closed tomorrow"
        error={errors.title?.message}
      />

      <FormField
        label="Message"
        type="textarea"
        required
        registration={register('message')}
        placeholder="Notice details..."
        error={errors.message?.message}
      />

      <Controller
        name="audience"
        control={control}
        render={({ field }) => (
          <FormSelect
            label="Audience"
            name="audience"
            required
            value={field.value ?? ''}
            onChange={(val) => field.onChange(val as NoticeAudience)}
            options={audienceOptions}
            placeholder="Select audience..."
            error={errors.audience?.message}
          />
        )}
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

export default function NoticesPage() {
  const { can } = usePermission();
  const isPlatformAdmin = useAuthStore((s) => s.isPlatformAdmin);
  const isOwner = useAuthStore((s) => s.isOwner);
  const showAudienceFilter = isPlatformAdmin || isOwner;

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({
    audience: '',
  });

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState<NoticeItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NoticeItem | null>(null);

  const params = {
    ...(filterValues.audience ? { audience: filterValues.audience as NoticeAudience } : {}),
  };

  const { data: notices, isLoading } = useNotices(params);
  const createNotice = useCreateNotice();
  const updateNotice = useUpdateNotice();
  const deleteNotice = useDeleteNotice();

  const noticeList: NoticeItem[] = notices ?? [];
  const totalCount = noticeList.length;

  const audienceFilterOptions = AUDIENCE_VALUES.map((a) => ({
    value: a,
    label: AUDIENCE_LABELS[a],
  }));

  const filters: FilterConfig[] = showAudienceFilter
    ? [{ key: 'audience', label: 'All Audiences', options: audienceFilterOptions }]
    : [];

  function handleFilterChange(key: string, value: string) {
    setFilterValues((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }

  function openCreate() {
    setEditingNotice(null);
    setSheetOpen(true);
  }

  function openEdit(notice: NoticeItem) {
    setEditingNotice(notice);
    setSheetOpen(true);
  }

  function handleSheetClose(open: boolean) {
    setSheetOpen(open);
    if (!open) setEditingNotice(null);
  }

  function handleCreate(data: NoticeFormData) {
    createNotice.mutate(data, { onSuccess: () => setSheetOpen(false) });
  }

  function handleUpdate(data: NoticeFormData) {
    if (!editingNotice) return;
    updateNotice.mutate(
      { id: editingNotice.id, data },
      {
        onSuccess: () => {
          setSheetOpen(false);
          setEditingNotice(null);
        },
      },
    );
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    deleteNotice.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
  }

  const editDefaults: Partial<NoticeFormData> | undefined = editingNotice
    ? {
        title: editingNotice.title,
        message: editingNotice.message,
        audience: editingNotice.audience,
      }
    : undefined;

  const columns = useMemo<ColumnDef<NoticeItem, unknown>[]>(
    () => [
      {
        accessorKey: 'title',
        header: 'Title',
        cell: ({ row }) => (
          <span className="font-medium">{row.original.title}</span>
        ),
      },
      {
        accessorKey: 'audience',
        header: 'Audience',
        cell: ({ row }) => {
          const audience = row.original.audience;
          return (
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${AUDIENCE_COLORS[audience]}`}
            >
              {AUDIENCE_LABELS[audience]}
            </span>
          );
        },
      },
      {
        id: 'creator',
        header: 'Created By',
        cell: ({ row }) => {
          const creator = row.original.creator;
          if (!creator) return <span className="text-muted-foreground">—</span>;
          return (
            <span className="text-sm">
              {creator.first_name} {creator.last_name}
            </span>
          );
        },
      },
      {
        accessorKey: 'created_at',
        header: 'Created At',
        cell: ({ row }) => formatDate(row.original.created_at),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            notice={row.original}
            canEdit={can(PERMISSIONS.NOTICE_UPDATE)}
            canDelete={can(PERMISSIONS.NOTICE_DELETE)}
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
        title="Notices"
        description="Manage school notices and announcements."
        breadcrumbs={[{ label: 'Notices' }]}
        action={
          can(PERMISSIONS.NOTICE_CREATE)
            ? {
                label: 'New Notice',
                onClick: openCreate,
                icon: <Plus className="mr-1 size-4" />,
              }
            : undefined
        }
      />

      <DataTable
        columns={columns}
        data={noticeList}
        totalCount={totalCount}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => {
          setLimit(l);
          setPage(1);
        }}
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search notices..."
        filters={filters}
        filterValues={filterValues}
        onFilterChange={handleFilterChange}
        isLoading={isLoading}
        emptyMessage="No notices found. Create one to get started."
      />

      {/* Create / Edit Sheet */}
      <Sheet open={sheetOpen} onOpenChange={handleSheetClose}>
        <SheetContent side="right" className="sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{editingNotice ? 'Edit Notice' : 'New Notice'}</SheetTitle>
            <SheetDescription>
              {editingNotice
                ? 'Update the notice details below.'
                : 'Fill in the details to create a new notice.'}
            </SheetDescription>
          </SheetHeader>

          <NoticeForm
            key={editingNotice?.id ?? 'create'}
            defaultValues={editDefaults}
            onSubmit={editingNotice ? handleUpdate : handleCreate}
            isSubmitting={createNotice.isPending || updateNotice.isPending}
            submitLabel={editingNotice ? 'Save Changes' : 'Create Notice'}
          />
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Notice"
        description={`Are you sure you want to delete "${deleteTarget?.title ?? 'this notice'}"? This action cannot be undone.`}
        confirmLabel="Delete Notice"
        variant="destructive"
        isLoading={deleteNotice.isPending}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
