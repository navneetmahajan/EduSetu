'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, Eye, Trash2 } from 'lucide-react';

import { DataTable } from '@/components/organisms/DataTable';
import { PageHeader } from '@/components/molecules/PageHeader';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useFeeTemplates, useDeleteFeeTemplate } from '@/hooks/useFeeTemplates';
import { usePermission } from '@/hooks/usePermission';
import { useDebounce } from '@/hooks/useDebounce';
import { PERMISSIONS } from '@/lib/permissions';
import type { FeeTemplate } from '@/lib/api/feeTemplates';

export default function FeeTemplatesPage() {
  const router = useRouter();
  const { can } = usePermission();

  // Pagination & filter state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState('');
  const [academicYear] = useState('');

  // Delete dialog state
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleteName, setDeleteName] = useState('');

  const debouncedSearch = useDebounce(search, 300);

  const params: Record<string, unknown> = { page, limit };
  if (debouncedSearch) params.name = debouncedSearch;
  if (academicYear) params.academic_year = academicYear;

  const { data, isLoading } = useFeeTemplates(params);
  const deleteFeeTemplate = useDeleteFeeTemplate();

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  function openDelete(template: FeeTemplate) {
    setDeleteId(template.id);
    setDeleteName(template.name);
  }

  const columns: ColumnDef<FeeTemplate, unknown>[] = [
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
      id: 'components',
      header: 'Components',
      cell: ({ row }) => {
        const count = row.original.components?.length ?? 0;
        return (
          <span className="inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
            {count} {count === 1 ? 'component' : 'components'}
          </span>
        );
      },
    },
    {
      id: 'installments',
      header: 'Installments',
      cell: ({ row }) => {
        const count = row.original.installments?.length ?? 0;
        return (
          <span className="inline-flex items-center rounded-full bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-700">
            {count} {count === 1 ? 'installment' : 'installments'}
          </span>
        );
      },
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => {
        const template = row.original;
        return (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => router.push(`/fees/templates/${template.id}`)}
              title="View"
            >
              <Eye className="size-4" />
            </Button>
            {can(PERMISSIONS.FEE_TEMPLATE_DELETE) && (
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-destructive hover:text-destructive"
                onClick={() => openDelete(template)}
                title="Delete"
              >
                <Trash2 className="size-4" />
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const templates = data?.data ?? [];
  const totalCount = data?.meta?.totalCount ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fee Templates"
        breadcrumbs={[{ label: 'Fee Templates' }]}
        action={{
          label: 'New Template',
          onClick: () => router.push('/fees/templates/new'),
          permission: PERMISSIONS.FEE_TEMPLATE_CREATE,
          icon: <Plus className="mr-1.5 size-4" />,
        }}
      />

      <DataTable
        columns={columns}
        data={templates}
        totalCount={totalCount}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        searchValue={search}
        onSearchChange={handleSearchChange}
        searchPlaceholder="Search by name..."
        isLoading={isLoading}
        emptyMessage="No fee templates found. Create one to get started."
      />

      <ConfirmDialog
        open={deleteId !== null}
        onOpenChange={(open) => { if (!open) { setDeleteId(null); setDeleteName(''); } }}
        title="Delete Fee Template"
        description={`Are you sure you want to delete "${deleteName}"? This action cannot be undone and will affect any assignments using this template.`}
        confirmLabel="Delete Template"
        variant="destructive"
        isLoading={deleteFeeTemplate.isPending}
        onConfirm={() => {
          if (deleteId !== null) {
            deleteFeeTemplate.mutate(deleteId, { onSuccess: () => { setDeleteId(null); setDeleteName(''); } });
          }
        }}
      />
    </div>
  );
}
