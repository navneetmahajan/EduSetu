'use client';

import { useState, useMemo, useEffect } from 'react';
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
import { useEvents, useCreateEvent, useUpdateEvent, useDeleteEvent } from '@/hooks/useEvents';
import { useAllClassrooms } from '@/hooks/useClassrooms';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import type { SchoolEvent, EventAudience } from '@/lib/api/events';

// ─── Constants ────────────────────────────────────────────────────────────────

const AUDIENCE_VALUES: EventAudience[] = [
  'EVERYONE',
  'ALL_STUDENTS',
  'ALL_TEACHERS',
  'ALL_PARENTS',
  'SPECIFIC_CLASS',
  'SPECIFIC_SECTION',
];

const AUDIENCE_LABELS: Record<EventAudience, string> = {
  EVERYONE: 'Everyone',
  ALL_STUDENTS: 'All Students',
  ALL_TEACHERS: 'All Teachers',
  ALL_PARENTS: 'All Parents',
  SPECIFIC_CLASS: 'Specific Class',
  SPECIFIC_SECTION: 'Specific Section',
};

const AUDIENCE_COLORS: Record<EventAudience, string> = {
  EVERYONE: 'bg-green-100 text-green-700',
  ALL_STUDENTS: 'bg-blue-100 text-blue-700',
  ALL_TEACHERS: 'bg-purple-100 text-purple-700',
  ALL_PARENTS: 'bg-orange-100 text-orange-700',
  SPECIFIC_CLASS: 'bg-teal-100 text-teal-700',
  SPECIFIC_SECTION: 'bg-cyan-100 text-cyan-700',
};

const CLASS_SPECIFIC_AUDIENCES: EventAudience[] = ['SPECIFIC_CLASS', 'SPECIFIC_SECTION'];

// ─── Zod schema ───────────────────────────────────────────────────────────────

const eventSchema = z
  .object({
    title: z.string().min(1, { message: 'Title is required' }),
    description: z.string().optional(),
    event_date: z.string().min(1, { message: 'Event date is required' }),
    is_all_day: z.boolean(),
    start_time: z.string().optional(),
    end_time: z.string().optional(),
    audience: z.enum([
      'EVERYONE',
      'ALL_STUDENTS',
      'ALL_TEACHERS',
      'ALL_PARENTS',
      'SPECIFIC_CLASS',
      'SPECIFIC_SECTION',
    ] as const, { message: 'Audience is required' }),
    classroom_id: z.number().optional(),
  })
  .refine(
    (d) => {
      if (!d.is_all_day && d.start_time && d.end_time) {
        return d.end_time >= d.start_time;
      }
      return true;
    },
    { message: 'End time must be on or after start time', path: ['end_time'] },
  );

type EventFormData = z.infer<typeof eventSchema>;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(dateStr?: string) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatTimeRange(event: SchoolEvent): string {
  if (event.is_all_day) return 'All Day';
  if (event.start_time && event.end_time) return `${event.start_time} – ${event.end_time}`;
  if (event.start_time) return event.start_time;
  return '—';
}

// ─── Row Actions ──────────────────────────────────────────────────────────────

interface RowActionsProps {
  event: SchoolEvent;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: (event: SchoolEvent) => void;
  onDelete: (event: SchoolEvent) => void;
}

function RowActions({ event, canEdit, canDelete, onEdit, onDelete }: RowActionsProps) {
  const router = useRouter();

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => router.push(`/events/${event.id}`)}
        title="View"
      >
        <Eye className="size-4" />
      </Button>
      {canEdit && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onEdit(event)}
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
          onClick={() => onDelete(event)}
          title="Delete"
        >
          <Trash2 className="size-4" />
        </Button>
      )}
    </div>
  );
}

// ─── Event Form ───────────────────────────────────────────────────────────────

interface EventFormProps {
  defaultValues?: Partial<EventFormData>;
  onSubmit: (data: EventFormData) => void;
  isSubmitting: boolean;
  submitLabel: string;
}

function EventForm({ defaultValues, onSubmit, isSubmitting, submitLabel }: EventFormProps) {
  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<EventFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(eventSchema) as any,
    defaultValues: {
      is_all_day: true,
      audience: 'EVERYONE',
      ...defaultValues,
    },
  });

  useEffect(() => {
    reset({
      is_all_day: true,
      audience: 'EVERYONE',
      ...defaultValues,
    });
  }, [defaultValues, reset]);

  const isAllDay = watch('is_all_day');
  const audience = watch('audience');
  const isClassSpecific = CLASS_SPECIFIC_AUDIENCES.includes(audience as EventAudience);

  const { data: classroomsData } = useAllClassrooms();
  const classrooms = classroomsData?.data ?? [];

  const audienceOptions = AUDIENCE_VALUES.map((a) => ({
    value: a,
    label: AUDIENCE_LABELS[a],
  }));

  const classroomOptions = classrooms.map((c) => ({
    value: String(c.id),
    label: `${c.name} - ${c.section}`,
  }));

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 p-4">
      <FormField
        label="Title"
        required
        registration={register('title')}
        placeholder="e.g. Annual Sports Day"
        error={errors.title?.message}
      />

      <FormField
        label="Description"
        type="textarea"
        registration={register('description')}
        placeholder="Optional details about this event..."
        error={errors.description?.message}
      />

      <FormField
        label="Event Date"
        type="date"
        required
        registration={register('event_date')}
        error={errors.event_date?.message}
      />

      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id="is_all_day"
          {...register('is_all_day')}
          className="h-4 w-4 rounded border-input accent-primary"
          onChange={(e) => {
            setValue('is_all_day', e.target.checked);
            if (e.target.checked) {
              setValue('start_time', undefined);
              setValue('end_time', undefined);
            }
          }}
        />
        <label htmlFor="is_all_day" className="text-sm font-medium leading-none">
          All Day Event
        </label>
      </div>

      {!isAllDay && (
        <>
          <FormField
            label="Start Time"
            type="time"
            registration={register('start_time')}
            error={errors.start_time?.message}
          />
          <FormField
            label="End Time"
            type="time"
            registration={register('end_time')}
            error={errors.end_time?.message}
          />
        </>
      )}

      <Controller
        name="audience"
        control={control}
        render={({ field }) => (
          <FormSelect
            label="Audience"
            name="audience"
            required
            value={field.value ?? ''}
            onChange={(val) => {
              field.onChange(val as EventAudience);
              if (!CLASS_SPECIFIC_AUDIENCES.includes(val as EventAudience)) {
                setValue('classroom_id', undefined);
              }
            }}
            options={audienceOptions}
            placeholder="Select audience..."
            error={errors.audience?.message}
          />
        )}
      />

      {isClassSpecific && (
        <Controller
          name="classroom_id"
          control={control}
          render={({ field }) => (
            <FormSelect
              label="Classroom"
              name="classroom_id"
              value={field.value !== undefined ? String(field.value) : ''}
              onChange={(val) => field.onChange(val ? Number(val) : undefined)}
              options={classroomOptions}
              placeholder="Select classroom..."
              error={errors.classroom_id?.message}
            />
          )}
        />
      )}

      <div className="mt-2 flex justify-end gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function EventsPage() {
  const { can } = usePermission();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({
    audience: '',
  });

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<SchoolEvent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SchoolEvent | null>(null);

  const params = {
    page,
    limit,
    ...(filterValues.audience ? { audience: filterValues.audience as EventAudience } : {}),
  };

  const { data, isLoading } = useEvents(params);
  const createEvent = useCreateEvent();
  const updateEvent = useUpdateEvent();
  const deleteEvent = useDeleteEvent();

  const events: SchoolEvent[] = data?.data ?? [];
  const totalCount = data?.meta?.totalCount ?? 0;

  const audienceFilterOptions = AUDIENCE_VALUES.map((a) => ({
    value: a,
    label: AUDIENCE_LABELS[a],
  }));

  const filters: FilterConfig[] = [
    { key: 'audience', label: 'All Audiences', options: audienceFilterOptions },
  ];

  function handleFilterChange(key: string, value: string) {
    setFilterValues((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }

  function openCreate() {
    setEditingEvent(null);
    setSheetOpen(true);
  }

  function openEdit(event: SchoolEvent) {
    setEditingEvent(event);
    setSheetOpen(true);
  }

  function handleSheetClose(open: boolean) {
    setSheetOpen(open);
    if (!open) setEditingEvent(null);
  }

  function handleCreate(data: EventFormData) {
    const payload = {
      ...data,
      description: data.description || undefined,
      start_time: data.is_all_day ? undefined : data.start_time || undefined,
      end_time: data.is_all_day ? undefined : data.end_time || undefined,
      classroom_id: CLASS_SPECIFIC_AUDIENCES.includes(data.audience) ? data.classroom_id : undefined,
    };
    createEvent.mutate(payload, { onSuccess: () => setSheetOpen(false) });
  }

  function handleUpdate(data: EventFormData) {
    if (!editingEvent) return;
    const payload = {
      ...data,
      description: data.description || undefined,
      start_time: data.is_all_day ? undefined : data.start_time || undefined,
      end_time: data.is_all_day ? undefined : data.end_time || undefined,
      classroom_id: CLASS_SPECIFIC_AUDIENCES.includes(data.audience) ? data.classroom_id : undefined,
    };
    updateEvent.mutate(
      { id: editingEvent.id, data: payload },
      {
        onSuccess: () => {
          setSheetOpen(false);
          setEditingEvent(null);
        },
      },
    );
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    deleteEvent.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
  }

  const editDefaults: Partial<EventFormData> | undefined = editingEvent
    ? {
        title: editingEvent.title,
        description: editingEvent.description ?? '',
        event_date: editingEvent.event_date?.slice(0, 10),
        is_all_day: editingEvent.is_all_day,
        start_time: editingEvent.start_time ?? '',
        end_time: editingEvent.end_time ?? '',
        audience: editingEvent.audience,
        classroom_id: editingEvent.classroom_id,
      }
    : undefined;

  const columns = useMemo<ColumnDef<SchoolEvent, unknown>[]>(
    () => [
      {
        accessorKey: 'title',
        header: 'Title',
        cell: ({ row }) => (
          <span className="font-medium">{row.original.title}</span>
        ),
      },
      {
        accessorKey: 'event_date',
        header: 'Date',
        cell: ({ row }) => formatDate(row.original.event_date),
      },
      {
        id: 'time',
        header: 'Time',
        cell: ({ row }) => {
          const timeStr = formatTimeRange(row.original);
          return (
            <span className={timeStr === 'All Day' ? 'text-xs text-muted-foreground italic' : 'text-sm'}>
              {timeStr}
            </span>
          );
        },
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
        id: 'classroom',
        header: 'Classroom',
        cell: ({ row }) => {
          const cls = row.original.classroom;
          if (!cls) return <span className="text-muted-foreground">—</span>;
          return (
            <Badge variant="outline" className="text-xs">
              {cls.name} – {cls.section}
            </Badge>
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
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            event={row.original}
            canEdit={can(PERMISSIONS.EVENT_UPDATE)}
            canDelete={can(PERMISSIONS.EVENT_DELETE)}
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
        title="Events"
        description="Manage school events and announcements."
        breadcrumbs={[{ label: 'Events' }]}
        action={
          can(PERMISSIONS.EVENT_CREATE)
            ? {
                label: 'New Event',
                onClick: openCreate,
                icon: <Plus className="mr-1 size-4" />,
              }
            : undefined
        }
      />

      <DataTable
        columns={columns}
        data={events}
        totalCount={totalCount}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search events..."
        filters={filters}
        filterValues={filterValues}
        onFilterChange={handleFilterChange}
        isLoading={isLoading}
        emptyMessage="No events found. Create one to get started."
      />

      {/* Create / Edit Sheet */}
      <Sheet open={sheetOpen} onOpenChange={handleSheetClose}>
        <SheetContent side="right" className="sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{editingEvent ? 'Edit Event' : 'New Event'}</SheetTitle>
            <SheetDescription>
              {editingEvent
                ? 'Update the event details below.'
                : 'Fill in the details to create a new school event.'}
            </SheetDescription>
          </SheetHeader>

          <EventForm
            key={editingEvent?.id ?? 'create'}
            defaultValues={editDefaults}
            onSubmit={editingEvent ? handleUpdate : handleCreate}
            isSubmitting={createEvent.isPending || updateEvent.isPending}
            submitLabel={editingEvent ? 'Save Changes' : 'Create Event'}
          />
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete Event"
        description={`Are you sure you want to delete "${deleteTarget?.title ?? 'this event'}"? This action cannot be undone.`}
        confirmLabel="Delete Event"
        variant="destructive"
        isLoading={deleteEvent.isPending}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
