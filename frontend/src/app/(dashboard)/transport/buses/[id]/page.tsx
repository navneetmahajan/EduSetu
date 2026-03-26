'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Pencil, Trash2, Bus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { PageHeader } from '@/components/molecules/PageHeader';
import { FormField } from '@/components/molecules/FormField';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { useBus, useUpdateBus, useDeleteBus } from '@/hooks/useBuses';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(dateStr?: string) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="text-sm text-foreground">
        {value ?? <span className="text-muted-foreground">—</span>}
      </dd>
    </div>
  );
}

// ─── Schema ───────────────────────────────────────────────────────────────────

const busSchema = z.object({
  vehicle_reg_number: z.string().min(1, 'Vehicle registration number is required'),
});
type BusFormData = z.infer<typeof busSchema>;

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function BusDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { can } = usePermission();

  const busId = Number(params.id);
  const [showEditSheet, setShowEditSheet] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const { data: bus, isLoading } = useBus(busId);
  const updateBus = useUpdateBus();
  const deleteBus = useDeleteBus();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BusFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(busSchema) as any,
  });

  function openEdit() {
    reset({ vehicle_reg_number: bus?.vehicle_reg_number ?? '' });
    setShowEditSheet(true);
  }

  function handleUpdate(data: BusFormData) {
    updateBus.mutate(
      { id: busId, data: { vehicle_reg_number: data.vehicle_reg_number } },
      { onSuccess: () => setShowEditSheet(false) },
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-8 w-64" />
        </div>
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (!bus) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Bus className="mb-4 size-12 text-muted-foreground/40" />
        <h2 className="text-lg font-semibold">Bus not found</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This bus may have been deleted or does not exist.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => router.push('/transport?tab=buses')}>
          Back to Transport
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={bus.vehicle_reg_number}
        breadcrumbs={[
          { label: 'Transport', href: '/transport' },
          { label: 'Buses', href: '/transport?tab=buses' },
          { label: bus.vehicle_reg_number },
        ]}
      />

      {/* Bus Info Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Bus Details</CardTitle>
            <div className="flex items-center gap-2">
              {can(PERMISSIONS.BUS_UPDATE) && (
                <Button variant="outline" size="sm" onClick={openEdit}>
                  <Pencil className="mr-1.5 size-3.5" />
                  Edit
                </Button>
              )}
              {can(PERMISSIONS.BUS_DELETE) && (
                <Button variant="destructive" size="sm" onClick={() => setShowDeleteDialog(true)}>
                  <Trash2 className="mr-1.5 size-3.5" />
                  Delete
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-6 sm:grid-cols-3">
            <InfoRow label="Vehicle Reg Number" value={<span className="font-mono">{bus.vehicle_reg_number}</span>} />
            <InfoRow label="Created At" value={formatDate(bus.created_at)} />
            <InfoRow label="Last Updated" value={formatDate(bus.updated_at)} />
          </dl>
        </CardContent>
      </Card>

      {/* Assigned Routes Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Assigned Routes</CardTitle>
        </CardHeader>
        <CardContent>
          {bus.bus_routes && bus.bus_routes.length > 0 ? (
            <div className="space-y-2">
              {bus.bus_routes.map((br) => (
                <div
                  key={br.id}
                  className="flex items-center justify-between rounded-lg border border-border px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex size-8 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                      <Bus className="size-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">
                        {br.route?.starting_point ?? '?'} → {br.route?.ending_point ?? '?'}
                      </p>
                      {br.route?.route_distance && (
                        <p className="text-xs text-muted-foreground">
                          {br.route.route_distance} {br.route.route_distance_in ?? 'km'}
                        </p>
                      )}
                    </div>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    Route #{br.route_id}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No routes assigned to this bus yet.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Edit Sheet */}
      <Sheet open={showEditSheet} onOpenChange={setShowEditSheet}>
        <SheetContent side="right" className="sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Edit Bus</SheetTitle>
            <SheetDescription>Update the bus registration details.</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleSubmit(handleUpdate)} className="flex flex-col gap-4 p-4">
            <FormField
              label="Vehicle Registration Number"
              required
              registration={register('vehicle_reg_number')}
              placeholder="e.g. MH01AB1234"
              error={errors.vehicle_reg_number?.message}
            />
            <div className="mt-2 flex justify-end gap-2">
              <Button type="submit" disabled={updateBus.isPending}>
                {updateBus.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Delete Bus"
        description={`Are you sure you want to delete bus "${bus.vehicle_reg_number}"? This action cannot be undone.`}
        confirmLabel="Delete Bus"
        variant="destructive"
        isLoading={deleteBus.isPending}
        onConfirm={() => {
          deleteBus.mutate(busId, {
            onSuccess: () => router.push('/transport?tab=buses'),
          });
        }}
      />
    </div>
  );
}
