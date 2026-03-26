'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCircle, XCircle, Eye } from 'lucide-react';

import { DataTable } from '@/components/organisms/DataTable';
import type { FilterConfig } from '@/components/molecules/DataTableFilters';
import { PageHeader } from '@/components/molecules/PageHeader';
import { Button } from '@/components/ui/button';
import { useSchools } from '@/hooks/useSchools';
import type { SchoolWithCounts, SchoolType, SubscriptionPlan } from '@/types/models';

// ─── Constants ────────────────────────────────────────────────────────────────

const SCHOOL_TYPE_LABELS: Record<SchoolType, string> = {
  K12: 'K-12',
  COACHING: 'Coaching',
  COLLEGE: 'College',
  PRESCHOOL: 'Preschool',
};

const SCHOOL_TYPE_COLORS: Record<SchoolType, string> = {
  K12: 'bg-blue-100 text-blue-700',
  COACHING: 'bg-purple-100 text-purple-700',
  COLLEGE: 'bg-teal-100 text-teal-700',
  PRESCHOOL: 'bg-orange-100 text-orange-700',
};

const PLAN_COLORS: Record<SubscriptionPlan, string> = {
  FREE_TRIAL: 'bg-yellow-100 text-yellow-700',
  PRO: 'bg-green-100 text-green-700',
};

const PLAN_LABELS: Record<SubscriptionPlan, string> = {
  FREE_TRIAL: 'Free Trial',
  PRO: 'Pro',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(dateStr?: string) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PlatformSchoolsPage() {
  const router = useRouter();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({
    school_type: '',
    is_active: '',
  });

  const params = {
    page,
    limit,
    ...(search ? { name: search } : {}),
    ...(filterValues.school_type ? { school_type: filterValues.school_type } : {}),
    ...(filterValues.is_active ? { is_active: filterValues.is_active } : {}),
  };

  const { data, isLoading } = useSchools(params);
  const schools: SchoolWithCounts[] = data?.data ?? [];
  const totalCount = data?.meta?.totalCount ?? 0;

  function handleFilterChange(key: string, value: string) {
    setFilterValues((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }

  const filters: FilterConfig[] = [
    {
      key: 'school_type',
      label: 'All Types',
      options: [
        { value: 'K12', label: 'K-12' },
        { value: 'COACHING', label: 'Coaching' },
        { value: 'COLLEGE', label: 'College' },
        { value: 'PRESCHOOL', label: 'Preschool' },
      ],
    },
    {
      key: 'is_active',
      label: 'All Statuses',
      options: [
        { value: 'true', label: 'Active' },
        { value: 'false', label: 'Inactive' },
      ],
    },
  ];

  const columns = useMemo<ColumnDef<SchoolWithCounts, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'School Name',
        cell: ({ row }) => (
          <span className="font-medium">{row.original.name}</span>
        ),
      },
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">{row.original.code}</span>
        ),
      },
      {
        accessorKey: 'school_type',
        header: 'Type',
        cell: ({ row }) => {
          const type = row.original.school_type;
          return (
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${SCHOOL_TYPE_COLORS[type] ?? 'bg-muted text-muted-foreground'}`}>
              {SCHOOL_TYPE_LABELS[type] ?? type}
            </span>
          );
        },
      },
      {
        accessorKey: 'subscription_plan',
        header: 'Plan',
        cell: ({ row }) => {
          const plan = row.original.subscription_plan;
          return (
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${PLAN_COLORS[plan] ?? 'bg-muted text-muted-foreground'}`}>
              {PLAN_LABELS[plan] ?? plan}
            </span>
          );
        },
      },
      {
        id: 'students',
        header: 'Students',
        cell: ({ row }) => (
          <span className="text-sm">{row.original._count?.students ?? '—'}</span>
        ),
      },
      {
        id: 'teachers',
        header: 'Teachers',
        cell: ({ row }) => (
          <span className="text-sm">{row.original._count?.teachers ?? '—'}</span>
        ),
      },
      {
        accessorKey: 'is_active',
        header: 'Status',
        cell: ({ row }) =>
          row.original.is_active ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700">
              <CheckCircle className="h-3.5 w-3.5" /> Active
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600">
              <XCircle className="h-3.5 w-3.5" /> Inactive
            </span>
          ),
      },
      {
        accessorKey: 'created_at',
        header: 'Created At',
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">{formatDate(row.original.created_at)}</span>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => router.push(`/platform/schools/${row.original.id}`)}
            title="View school"
          >
            <Eye className="size-4" />
          </Button>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [router],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Schools"
        description="View and manage all schools on the platform."
        breadcrumbs={[
          { label: 'Platform', href: '/platform' },
          { label: 'Schools' },
        ]}
      />

      <DataTable
        columns={columns}
        data={schools}
        totalCount={totalCount}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search schools by name..."
        filters={filters}
        filterValues={filterValues}
        onFilterChange={handleFilterChange}
        isLoading={isLoading}
        emptyMessage="No schools found."
      />
    </div>
  );
}
