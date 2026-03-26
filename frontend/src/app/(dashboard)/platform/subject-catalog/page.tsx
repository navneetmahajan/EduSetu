'use client';

import { useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, Pencil, Trash2 } from 'lucide-react';

import { DataTable } from '@/components/organisms/DataTable';
import { PageHeader } from '@/components/molecules/PageHeader';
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
  useSubjectCatalogs,
  useCreateSubjectCatalog,
  useUpdateSubjectCatalog,
  useDeleteSubjectCatalog,
} from '@/hooks/useSubjectCatalog';
import type { SubjectCatalogItem } from '@/lib/api/subject-catalog';

// ─── Zod Schema ───────────────────────────────────────────────────────────────

const catalogSchema = z.object({
  name: z.string().min(1, { message: 'Name is required' }),
  code: z
    .string()
    .min(1, { message: 'Code is required' })
    .transform((v) => v.toUpperCase()),
  description: z.string().optional(),
});

type CatalogFormData = z.infer<typeof catalogSchema>;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(dateStr?: string) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// ─── Catalog Form ─────────────────────────────────────────────────────────────

interface CatalogFormProps {
  defaultValues?: Partial<CatalogFormData>;
  onSubmit: (data: CatalogFormData) => void;
  isSubmitting: boolean;
  submitLabel: string;
}

function CatalogForm({ defaultValues, onSubmit, isSubmitting, submitLabel }: CatalogFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CatalogFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(catalogSchema) as any,
    defaultValues: defaultValues ?? {},
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 p-4">
      <FormField
        label="Name"
        required
        registration={register('name')}
        placeholder="e.g. Mathematics"
        error={errors.name?.message}
      />

      <FormField
        label="Code"
        required
        registration={register('code')}
        placeholder="e.g. MATH"
        error={errors.code?.message}
      />

      <FormField
        label="Description"
        type="textarea"
        registration={register('description')}
        placeholder="Optional description..."
        error={errors.description?.message}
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

export default function SubjectCatalogPage() {
  const [search, setSearch] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SubjectCatalogItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SubjectCatalogItem | null>(null);

  const { data: rawItems = [], isLoading } = useSubjectCatalogs();
  const createCatalog = useCreateSubjectCatalog();
  const updateCatalog = useUpdateSubjectCatalog();
  const deleteCatalog = useDeleteSubjectCatalog();

  // Client-side filtering (catalog is small, backend returns flat array)
  const items = useMemo(() => {
    if (!search) return rawItems;
    const q = search.toLowerCase();
    return rawItems.filter(
      (item) =>
        item.name.toLowerCase().includes(q) || item.code.toLowerCase().includes(q),
    );
  }, [rawItems, search]);

  function openCreate() {
    setEditingItem(null);
    setSheetOpen(true);
  }

  function openEdit(item: SubjectCatalogItem) {
    setEditingItem(item);
    setSheetOpen(true);
  }

  function handleSheetClose(open: boolean) {
    setSheetOpen(open);
    if (!open) setEditingItem(null);
  }

  function handleCreate(data: CatalogFormData) {
    createCatalog.mutate(
      { name: data.name, code: data.code, description: data.description || undefined },
      { onSuccess: () => setSheetOpen(false) },
    );
  }

  function handleUpdate(data: CatalogFormData) {
    if (!editingItem) return;
    updateCatalog.mutate(
      {
        id: editingItem.id,
        data: { name: data.name, code: data.code, description: data.description || undefined },
      },
      {
        onSuccess: () => {
          setSheetOpen(false);
          setEditingItem(null);
        },
      },
    );
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    deleteCatalog.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
  }

  const editDefaults: Partial<CatalogFormData> | undefined = editingItem
    ? {
        name: editingItem.name,
        code: editingItem.code,
        description: editingItem.description ?? '',
      }
    : undefined;

  const columns = useMemo<ColumnDef<SubjectCatalogItem, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      },
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => (
          <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">
            {row.original.code}
          </span>
        ),
      },
      {
        accessorKey: 'description',
        header: 'Description',
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {row.original.description ?? '—'}
          </span>
        ),
      },
      {
        accessorKey: 'created_at',
        header: 'Created At',
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {formatDate(row.original.created_at)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => openEdit(row.original)}
              title="Edit"
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-destructive hover:text-destructive"
              onClick={() => setDeleteTarget(row.original)}
              title="Delete"
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subject Catalog"
        description="Manage platform-wide subject definitions used across all schools."
        breadcrumbs={[
          { label: 'Platform', href: '/platform' },
          { label: 'Subject Catalog' },
        ]}
        action={{
          label: 'New Subject',
          onClick: openCreate,
          icon: <Plus className="mr-1 size-4" />,
        }}
      />

      <DataTable
        columns={columns}
        data={items}
        totalCount={items.length}
        page={1}
        limit={items.length || 1}
        onPageChange={() => {}}
        onLimitChange={() => {}}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by name or code..."
        isLoading={isLoading}
        emptyMessage="No subjects found. Create one to get started."
      />

      {/* Create / Edit Sheet */}
      <Sheet open={sheetOpen} onOpenChange={handleSheetClose}>
        <SheetContent side="right" className="sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{editingItem ? 'Edit Subject' : 'New Subject'}</SheetTitle>
            <SheetDescription>
              {editingItem
                ? 'Update the subject catalog entry below.'
                : 'Add a new subject to the platform catalog.'}
            </SheetDescription>
          </SheetHeader>

          <CatalogForm
            key={editingItem?.id ?? 'create'}
            defaultValues={editDefaults}
            onSubmit={editingItem ? handleUpdate : handleCreate}
            isSubmitting={createCatalog.isPending || updateCatalog.isPending}
            submitLabel={editingItem ? 'Save Changes' : 'Create Subject'}
          />
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete Subject"
        description={`Are you sure you want to delete "${deleteTarget?.name ?? 'this subject'}"? This action cannot be undone.`}
        confirmLabel="Delete Subject"
        variant="destructive"
        isLoading={deleteCatalog.isPending}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
