'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Pencil, Trash2, Users, Bus } from 'lucide-react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { PageHeader } from '@/components/molecules/PageHeader';
import { FormField } from '@/components/molecules/FormField';
import { FormSelect } from '@/components/molecules/FormSelect';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { useBusStaffMember, useUpdateBusStaff, useDeleteBusStaff } from '@/hooks/useBusStaff';
import { useAllBuses } from '@/hooks/useBuses';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import type { CreateBusStaffPayload } from '@/lib/api/bus-staff';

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

const staffSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER'], { message: 'Gender is required' }),
  user_id: z.preprocess(
    (v) => (v === '' ? undefined : Number(v)),
    z.number({ error: 'User ID is required' }).int().positive('Must be a valid user ID'),
  ),
  bus_route_id: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : Number(v)),
    z.number().int().positive().optional(),
  ),
  license_number: z.string().min(1, 'License number is required'),
  license_expiry: z.string().optional(),
  staff_type: z.string().optional(),
  joining_date: z.string().optional(),
  address_city: z.string().min(1, 'City is required'),
  address_state: z.string().min(1, 'State is required'),
  address_pincode: z.string().min(1, 'Pincode is required'),
  address_country: z.string().min(1, 'Country is required'),
  address_street: z.string().optional(),
  address_landmark: z.string().optional(),
});
type StaffFormData = z.infer<typeof staffSchema>;

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function StaffDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { can } = usePermission();

  const staffId = Number(params.id);
  const [showEditSheet, setShowEditSheet] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const { data: staff, isLoading } = useBusStaffMember(staffId);
  const updateBusStaff = useUpdateBusStaff();
  const deleteBusStaff = useDeleteBusStaff();
  const { data: allBusesData } = useAllBuses();

  const allBuses = allBusesData?.data ?? [];
  const busRouteOptions = allBuses.flatMap((bus) =>
    bus.bus_routes.map((br) => ({
      value: String(br.id),
      label: `Bus ${bus.vehicle_reg_number} → ${br.route?.starting_point ?? '?'} to ${br.route?.ending_point ?? '?'}`,
    }))
  );

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<StaffFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(staffSchema) as any,
  });

  function openEdit() {
    reset({
      name: staff?.name ?? '',
      gender: (staff?.gender as 'MALE' | 'FEMALE' | 'OTHER') ?? 'MALE',
      user_id: staff?.user_id,
      bus_route_id: staff?.bus_route_id,
      license_number: staff?.license_number ?? '',
      license_expiry: staff?.license_expiry?.slice(0, 10) ?? '',
      staff_type: staff?.staff_type ?? '',
      joining_date: staff?.joining_date?.slice(0, 10) ?? '',
      address_city: staff?.address?.city ?? '',
      address_state: staff?.address?.state ?? '',
      address_pincode: staff?.address?.pincode ?? '',
      address_country: staff?.address?.country ?? 'India',
      address_street: staff?.address?.street ?? '',
      address_landmark: staff?.address?.landmark ?? '',
    });
    setShowEditSheet(true);
  }

  function handleUpdate(data: StaffFormData) {
    const payload: CreateBusStaffPayload = {
      name: data.name,
      gender: data.gender,
      user_id: data.user_id as number,
      bus_route_id: data.bus_route_id,
      license_number: data.license_number,
      license_expiry: data.license_expiry || undefined,
      staff_type: data.staff_type || undefined,
      joining_date: data.joining_date || undefined,
      address: {
        street: data.address_street || undefined,
        landmark: data.address_landmark || undefined,
        city: data.address_city,
        state: data.address_state,
        pincode: data.address_pincode,
        country: data.address_country,
      },
    };
    updateBusStaff.mutate(
      { id: staffId, data: payload },
      { onSuccess: () => setShowEditSheet(false) },
    );
  }

  const genderOptions = [
    { value: 'MALE', label: 'Male' },
    { value: 'FEMALE', label: 'Female' },
    { value: 'OTHER', label: 'Other' },
  ];

  const staffTypeOptions = [
    { value: 'DRIVER', label: 'Driver' },
    { value: 'ATTENDANT', label: 'Attendant' },
  ];

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-8 w-64" />
        </div>
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    );
  }

  if (!staff) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Users className="mb-4 size-12 text-muted-foreground/40" />
        <h2 className="text-lg font-semibold">Staff member not found</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This staff member may have been deleted or does not exist.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => router.push('/transport?tab=staff')}>
          Back to Transport
        </Button>
      </div>
    );
  }

  const genderLabel = staff.gender
    ? staff.gender.charAt(0) + staff.gender.slice(1).toLowerCase()
    : '—';

  return (
    <div className="space-y-6">
      <PageHeader
        title={staff.name}
        breadcrumbs={[
          { label: 'Transport', href: '/transport' },
          { label: 'Staff', href: '/transport?tab=staff' },
          { label: staff.name },
        ]}
      />

      {/* Staff Info Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Staff Details</CardTitle>
            <div className="flex items-center gap-2">
              {can(PERMISSIONS.BUS_STAFF_UPDATE) && (
                <Button variant="outline" size="sm" onClick={openEdit}>
                  <Pencil className="mr-1.5 size-3.5" />
                  Edit
                </Button>
              )}
              {can(PERMISSIONS.BUS_STAFF_DELETE) && (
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
            <InfoRow label="Name" value={staff.name} />
            <InfoRow label="Gender" value={genderLabel} />
            <InfoRow
              label="Staff Type"
              value={
                staff.staff_type ? (
                  <Badge variant="outline" className="text-xs capitalize">
                    {staff.staff_type.toLowerCase()}
                  </Badge>
                ) : undefined
              }
            />
            <InfoRow label="License Number" value={<span className="font-mono">{staff.license_number}</span>} />
            <InfoRow label="License Expiry" value={formatDate(staff.license_expiry)} />
            <InfoRow label="Joining Date" value={formatDate(staff.joining_date)} />
          </dl>
        </CardContent>
      </Card>

      {/* Address Card */}
      {staff.address && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Address</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-6 sm:grid-cols-3">
              {staff.address.street && <InfoRow label="Street" value={staff.address.street} />}
              {staff.address.landmark && <InfoRow label="Landmark" value={staff.address.landmark} />}
              <InfoRow label="City" value={staff.address.city} />
              <InfoRow label="State" value={staff.address.state} />
              <InfoRow label="Pincode" value={staff.address.pincode} />
              <InfoRow label="Country" value={staff.address.country} />
            </dl>
          </CardContent>
        </Card>
      )}

      {/* Bus-Route Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Assigned Bus Route</CardTitle>
        </CardHeader>
        <CardContent>
          {staff.bus_route ? (
            <div className="flex items-center gap-3 rounded-lg border border-border px-4 py-3">
              <div className="flex size-8 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                <Bus className="size-4" />
              </div>
              <div>
                <p className="text-sm font-medium">
                  Bus {staff.bus_route.bus.vehicle_reg_number} on{' '}
                  {staff.bus_route.route.starting_point} → {staff.bus_route.route.ending_point}
                </p>
                <p className="text-xs text-muted-foreground">
                  Bus Route #{staff.bus_route.id}
                </p>
              </div>
            </div>
          ) : (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No bus route assigned to this staff member.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Edit Sheet */}
      <Sheet open={showEditSheet} onOpenChange={setShowEditSheet}>
        <SheetContent side="right" className="sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Edit Staff Member</SheetTitle>
            <SheetDescription>Update the staff member details below.</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleSubmit(handleUpdate)} className="flex flex-col gap-4 p-4">
            <FormField
              label="Name"
              required
              registration={register('name')}
              placeholder="e.g. Ramesh Kumar"
              error={errors.name?.message}
            />
            <Controller
              name="gender"
              control={control}
              render={({ field }) => (
                <FormSelect
                  label="Gender"
                  name="gender"
                  required
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  options={genderOptions}
                  placeholder="Select gender..."
                  error={errors.gender?.message}
                />
              )}
            />
            <Controller
              name="staff_type"
              control={control}
              render={({ field }) => (
                <FormSelect
                  label="Staff Type"
                  name="staff_type"
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  options={staffTypeOptions}
                  placeholder="Select staff type..."
                  error={errors.staff_type?.message}
                />
              )}
            />
            <FormField
              label="User ID"
              type="number"
              required
              registration={register('user_id')}
              placeholder="e.g. 42"
              error={errors.user_id?.message}
            />
            <Controller
              name="bus_route_id"
              control={control}
              render={({ field }) => (
                <FormSelect
                  label="Assigned Bus Route"
                  name="bus_route_id"
                  value={field.value !== undefined ? String(field.value) : ''}
                  onChange={(val) => field.onChange(val ? Number(val) : undefined)}
                  options={busRouteOptions}
                  placeholder="Select bus route..."
                  error={errors.bus_route_id?.message}
                />
              )}
            />
            <FormField
              label="License Number"
              required
              registration={register('license_number')}
              placeholder="e.g. DL-0120110012345"
              error={errors.license_number?.message}
            />
            <FormField
              label="License Expiry"
              type="date"
              registration={register('license_expiry')}
              error={errors.license_expiry?.message}
            />
            <FormField
              label="Joining Date"
              type="date"
              registration={register('joining_date')}
              error={errors.joining_date?.message}
            />

            <div className="border-t pt-4">
              <p className="mb-3 text-sm font-medium text-muted-foreground">Address</p>
              <div className="flex flex-col gap-4">
                <FormField
                  label="Street"
                  registration={register('address_street')}
                  placeholder="e.g. 12 Main Road"
                  error={errors.address_street?.message}
                />
                <FormField
                  label="Landmark"
                  registration={register('address_landmark')}
                  placeholder="e.g. Near Bus Stand"
                  error={errors.address_landmark?.message}
                />
                <FormField
                  label="City"
                  required
                  registration={register('address_city')}
                  placeholder="e.g. Mumbai"
                  error={errors.address_city?.message}
                />
                <FormField
                  label="State"
                  required
                  registration={register('address_state')}
                  placeholder="e.g. Maharashtra"
                  error={errors.address_state?.message}
                />
                <FormField
                  label="Pincode"
                  required
                  registration={register('address_pincode')}
                  placeholder="e.g. 400001"
                  error={errors.address_pincode?.message}
                />
                <FormField
                  label="Country"
                  required
                  registration={register('address_country')}
                  placeholder="e.g. India"
                  error={errors.address_country?.message}
                />
              </div>
            </div>

            <div className="mt-2 flex justify-end gap-2">
              <Button type="submit" disabled={updateBusStaff.isPending}>
                {updateBusStaff.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Delete Staff Member"
        description={`Are you sure you want to delete "${staff.name}"? This action cannot be undone.`}
        confirmLabel="Delete Staff"
        variant="destructive"
        isLoading={deleteBusStaff.isPending}
        onConfirm={() => {
          deleteBusStaff.mutate(staffId, {
            onSuccess: () => router.push('/transport?tab=staff'),
          });
        }}
      />
    </div>
  );
}
