'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Pencil, Trash2, MapPin, Bus } from 'lucide-react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { PageHeader } from '@/components/molecules/PageHeader';
import { FormField } from '@/components/molecules/FormField';
import { FormSelect } from '@/components/molecules/FormSelect';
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
import { useRoute, useUpdateRoute, useDeleteRoute } from '@/hooks/useRoutes';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';

// ─── Helpers ─────────────────────────────────────────────────────────────────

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

const routeSchema = z.object({
  starting_point: z.string().min(1, 'Starting point is required'),
  ending_point: z.string().min(1, 'Ending point is required'),
  route_distance: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : Number(v)),
    z.number().positive('Must be positive').optional(),
  ),
  route_distance_in: z.string().optional(),
});
type RouteFormData = z.infer<typeof routeSchema>;

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function RouteDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { can } = usePermission();

  const routeId = Number(params.id);
  const [showEditSheet, setShowEditSheet] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const { data: route, isLoading } = useRoute(routeId);
  const updateRoute = useUpdateRoute();
  const deleteRoute = useDeleteRoute();

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<RouteFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(routeSchema) as any,
  });

  function openEdit() {
    reset({
      starting_point: route?.starting_point ?? '',
      ending_point: route?.ending_point ?? '',
      route_distance: route?.route_distance,
      route_distance_in: route?.route_distance_in ?? '',
    });
    setShowEditSheet(true);
  }

  function handleUpdate(data: RouteFormData) {
    updateRoute.mutate(
      {
        id: routeId,
        data: {
          starting_point: data.starting_point,
          ending_point: data.ending_point,
          route_distance: data.route_distance,
          route_distance_in: data.route_distance_in || undefined,
        },
      },
      { onSuccess: () => setShowEditSheet(false) },
    );
  }

  const distanceUnitOptions = [
    { value: 'km', label: 'Kilometers (km)' },
    { value: 'miles', label: 'Miles' },
  ];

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

  if (!route) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <MapPin className="mb-4 size-12 text-muted-foreground/40" />
        <h2 className="text-lg font-semibold">Route not found</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This route may have been deleted or does not exist.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => router.push('/transport?tab=routes')}>
          Back to Transport
        </Button>
      </div>
    );
  }

  const routeTitle = `${route.starting_point} → ${route.ending_point}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title={routeTitle}
        breadcrumbs={[
          { label: 'Transport', href: '/transport' },
          { label: 'Routes', href: '/transport?tab=routes' },
          { label: routeTitle },
        ]}
      />

      {/* Route Info Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Route Details</CardTitle>
            <div className="flex items-center gap-2">
              {can(PERMISSIONS.ROUTE_UPDATE) && (
                <Button variant="outline" size="sm" onClick={openEdit}>
                  <Pencil className="mr-1.5 size-3.5" />
                  Edit
                </Button>
              )}
              {can(PERMISSIONS.ROUTE_DELETE) && (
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
            <InfoRow label="Starting Point" value={route.starting_point} />
            <InfoRow label="Ending Point" value={route.ending_point} />
            <InfoRow
              label="Distance"
              value={
                route.route_distance
                  ? `${route.route_distance} ${route.route_distance_in ?? 'km'}`
                  : undefined
              }
            />
          </dl>
        </CardContent>
      </Card>

      {/* Assigned Buses Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Assigned Buses</CardTitle>
        </CardHeader>
        <CardContent>
          {route.bus_routes && route.bus_routes.length > 0 ? (
            <div className="space-y-2">
              {route.bus_routes.map((br) => (
                <div
                  key={br.id}
                  className="flex items-center justify-between rounded-lg border border-border px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex size-8 items-center justify-center rounded-full bg-green-100 text-green-700">
                      <Bus className="size-4" />
                    </div>
                    <p className="text-sm font-medium font-mono">
                      {br.bus?.vehicle_reg_number ?? `Bus #${br.bus_id}`}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    Bus #{br.bus_id}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No buses assigned to this route yet.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Edit Sheet */}
      <Sheet open={showEditSheet} onOpenChange={setShowEditSheet}>
        <SheetContent side="right" className="sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Edit Route</SheetTitle>
            <SheetDescription>Update the route details below.</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleSubmit(handleUpdate)} className="flex flex-col gap-4 p-4">
            <FormField
              label="Starting Point"
              required
              registration={register('starting_point')}
              placeholder="e.g. City Centre"
              error={errors.starting_point?.message}
            />
            <FormField
              label="Ending Point"
              required
              registration={register('ending_point')}
              placeholder="e.g. School Gate"
              error={errors.ending_point?.message}
            />
            <FormField
              label="Route Distance"
              type="number"
              registration={register('route_distance')}
              placeholder="e.g. 12"
              error={errors.route_distance?.message}
            />
            <Controller
              name="route_distance_in"
              control={control}
              render={({ field }) => (
                <FormSelect
                  label="Distance Unit"
                  name="route_distance_in"
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  options={distanceUnitOptions}
                  placeholder="Select unit..."
                  error={errors.route_distance_in?.message}
                />
              )}
            />
            <div className="mt-2 flex justify-end gap-2">
              <Button type="submit" disabled={updateRoute.isPending}>
                {updateRoute.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Delete Route"
        description={`Are you sure you want to delete the route "${routeTitle}"? This action cannot be undone.`}
        confirmLabel="Delete Route"
        variant="destructive"
        isLoading={deleteRoute.isPending}
        onConfirm={() => {
          deleteRoute.mutate(routeId, {
            onSuccess: () => router.push('/transport?tab=routes'),
          });
        }}
      />
    </div>
  );
}
