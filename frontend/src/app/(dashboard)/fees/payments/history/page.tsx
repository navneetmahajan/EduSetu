'use client';

import { useState, useMemo } from 'react';
import { Trash2 } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';

import { DataTable } from '@/components/organisms/DataTable';
import type { FilterConfig } from '@/components/molecules/DataTableFilters';
import { PageHeader } from '@/components/molecules/PageHeader';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { useFeePayments, useDeleteFeePayment } from '@/hooks/useFeePayments';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import type { FeePayment, PaymentMode } from '@/lib/api/feePayments';

// ─── Constants ────────────────────────────────────────────────────────────────

const PAYMENT_MODE_STYLES: Record<PaymentMode, string> = {
  CASH: 'bg-green-100 text-green-700',
  UPI: 'bg-blue-100 text-blue-700',
  BANK_TRANSFER: 'bg-purple-100 text-purple-700',
  CHEQUE: 'bg-orange-100 text-orange-700',
  OTHER: 'bg-muted text-muted-foreground',
};

const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  CASH: 'Cash',
  UPI: 'UPI',
  BANK_TRANSFER: 'Bank Transfer',
  CHEQUE: 'Cheque',
  OTHER: 'Other',
};

const PAYMENT_MODE_FILTER_OPTIONS: { value: string; label: string }[] = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'CHEQUE', label: 'Cheque' },
  { value: 'OTHER', label: 'Other' },
];

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PaymentHistoryPage() {
  const { can } = usePermission();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({
    payment_mode: '',
  });

  const [deleteTarget, setDeleteTarget] = useState<FeePayment | null>(null);

  const params = {
    page,
    limit,
    ...(filterValues.payment_mode
      ? { payment_mode: filterValues.payment_mode as PaymentMode }
      : {}),
  };

  const { data, isLoading } = useFeePayments(params);
  const deletePayment = useDeleteFeePayment();

  const payments: FeePayment[] = data?.data ?? [];
  const totalCount = data?.meta?.totalCount ?? 0;

  const filters: FilterConfig[] = [
    { key: 'payment_mode', label: 'All Modes', options: PAYMENT_MODE_FILTER_OPTIONS },
  ];

  function handleFilterChange(key: string, value: string) {
    setFilterValues((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }

  const columns = useMemo<ColumnDef<FeePayment, unknown>[]>(
    () => [
      {
        accessorKey: 'payment_date',
        header: 'Date',
        cell: ({ row }) => (
          <span className="tabular-nums text-sm">
            {new Date(row.original.payment_date).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}
          </span>
        ),
      },
      {
        id: 'student',
        header: 'Student',
        cell: ({ row }) => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const assignment = (row.original as any).assignment;
          const student = assignment?.student;
          if (!student) return <span className="text-muted-foreground">—</span>;
          return (
            <span className="font-medium">
              {student.first_name} {student.last_name}
            </span>
          );
        },
      },
      {
        id: 'template',
        header: 'Template',
        cell: ({ row }) => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const assignment = (row.original as any).assignment;
          const name = assignment?.template?.name;
          return name ? (
            <span>{name}</span>
          ) : (
            <span className="text-muted-foreground">—</span>
          );
        },
      },
      {
        accessorKey: 'amount_paid',
        header: 'Amount Paid',
        cell: ({ row }) => (
          <span className="tabular-nums font-semibold">
            ₹{row.original.amount_paid.toLocaleString('en-IN')}
          </span>
        ),
      },
      {
        accessorKey: 'payment_mode',
        header: 'Payment Mode',
        cell: ({ row }) => {
          const mode = row.original.payment_mode;
          return (
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                PAYMENT_MODE_STYLES[mode] ?? 'bg-muted text-muted-foreground'
              }`}
            >
              {PAYMENT_MODE_LABELS[mode] ?? mode}
            </span>
          );
        },
      },
      {
        accessorKey: 'receipt_number',
        header: 'Receipt #',
        cell: ({ row }) => (
          <span className="font-mono text-sm text-muted-foreground">
            {row.original.receipt_number || '—'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) =>
          can(PERMISSIONS.FEE_PAYMENT_DELETE) ? (
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-destructive hover:text-destructive"
              onClick={() => setDeleteTarget(row.original)}
              title="Delete"
            >
              <Trash2 className="size-4" />
            </Button>
          ) : null,
      },
    ],
    [can],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment History"
        breadcrumbs={[
          { label: 'Fee Payments', href: '/fees/payments' },
          { label: 'History' },
        ]}
      />

      <DataTable
        columns={columns}
        data={payments}
        totalCount={totalCount}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search payments..."
        filters={filters}
        filterValues={filterValues}
        onFilterChange={handleFilterChange}
        isLoading={isLoading}
        emptyMessage="No payment records found."
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete Payment Record"
        description={
          deleteTarget
            ? `Are you sure you want to delete the payment of ₹${deleteTarget.amount_paid.toLocaleString('en-IN')}? This action cannot be undone.`
            : 'Are you sure you want to delete this payment record?'
        }
        confirmLabel="Delete Payment"
        variant="destructive"
        isLoading={deletePayment.isPending}
        onConfirm={() => {
          if (!deleteTarget) return;
          deletePayment.mutate(deleteTarget.id, {
            onSuccess: () => setDeleteTarget(null),
          });
        }}
      />
    </div>
  );
}
