'use client';

import { useRouter, useParams } from 'next/navigation';
import { Pencil, FileText } from 'lucide-react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useFeeTemplate } from '@/hooks/useFeeTemplates';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="text-sm text-foreground">{value ?? <span className="text-muted-foreground">—</span>}</dd>
    </div>
  );
}

function formatDate(dateStr?: string) {
  if (!dateStr) return undefined;
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
}

export default function FeeTemplateDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { can } = usePermission();

  const templateId = Number(params.id);
  const { data: template, isLoading } = useFeeTemplate(templateId);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-8 w-72" />
        </div>
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }

  if (!template) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <FileText className="mb-4 size-12 text-muted-foreground/40" />
        <h2 className="text-lg font-semibold">Template not found</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This fee template may have been deleted or does not exist.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => router.push('/fees/templates')}>
          Back to Fee Templates
        </Button>
      </div>
    );
  }

  const totalAmount = (template.components ?? []).reduce((sum, c) => sum + c.amount, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={template.name}
        breadcrumbs={[
          { label: 'Fee Templates', href: '/fees/templates' },
          { label: template.name },
        ]}
      />

      {/* ── Header actions ── */}
      <div className="flex items-center justify-end gap-2">
        {can(PERMISSIONS.FEE_TEMPLATE_UPDATE) && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push(`/fees/templates/${templateId}/edit`)}
          >
            <Pencil className="mr-1.5 size-3.5" />
            Edit
          </Button>
        )}
      </div>

      {/* ── Template Info ── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Template Info</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <InfoRow label="Name" value={template.name} />
            <InfoRow label="Academic Year" value={template.academic_year} />
            <InfoRow label="Created" value={formatDate(template.created_at)} />
            <InfoRow label="Last Updated" value={formatDate(template.updated_at)} />
            {template.description && (
              <div className="col-span-2 sm:col-span-4 flex flex-col gap-0.5">
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Description</dt>
                <dd className="text-sm text-foreground">{template.description}</dd>
              </div>
            )}
          </dl>
        </CardContent>
      </Card>

      {/* ── Fee Components ── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Fee Components</CardTitle>
        </CardHeader>
        <CardContent>
          {(template.components ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No components defined.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="pb-2 text-left font-medium text-muted-foreground">Component</th>
                    <th className="pb-2 text-right font-medium text-muted-foreground">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {template.components.map((component) => (
                    <tr key={component.id}>
                      <td className="py-2.5 text-foreground">{component.name}</td>
                      <td className="py-2.5 text-right font-mono">{formatCurrency(component.amount)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-border">
                    <td className="pt-2.5 font-semibold">Total</td>
                    <td className="pt-2.5 text-right font-mono font-semibold text-primary">
                      {formatCurrency(totalAmount)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Installments ── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Installments</CardTitle>
        </CardHeader>
        <CardContent>
          {(template.installments ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No installments defined.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="pb-2 text-left font-medium text-muted-foreground">Label</th>
                    <th className="pb-2 text-left font-medium text-muted-foreground">Due Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {template.installments.map((installment) => (
                    <tr key={installment.id}>
                      <td className="py-2.5 text-foreground">{installment.label}</td>
                      <td className="py-2.5 text-muted-foreground">{formatDate(installment.due_date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
