'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, Eye, Pencil, Trash2, Bus, MapPin, Users } from 'lucide-react';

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

import { useBuses, useCreateBus, useUpdateBus, useDeleteBus, useAllBuses } from '@/hooks/useBuses';
import { useRoutes, useCreateRoute, useUpdateRoute, useDeleteRoute } from '@/hooks/useRoutes';
import { useBusStaff, useCreateBusStaff, useUpdateBusStaff, useDeleteBusStaff } from '@/hooks/useBusStaff';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import type { BusItem, CreateBusPayload } from '@/lib/api/buses';
import type { RouteItem, CreateRoutePayload } from '@/lib/api/routes';
import type { BusStaffItem, CreateBusStaffPayload } from '@/lib/api/bus-staff';

// ─── Tab Config ───────────────────────────────────────────────────────────────

const TABS = [
  { key: 'buses', label: 'Buses', icon: Bus },
  { key: 'routes', label: 'Routes', icon: MapPin },
  { key: 'staff', label: 'Staff', icon: Users },
] as const;

type TabKey = (typeof TABS)[number]['key'];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(dateStr?: string) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// ─── Zod Schemas ─────────────────────────────────────────────────────────────

const busSchema = z.object({
  vehicle_reg_number: z.string().min(1, 'Vehicle registration number is required'),
});
type BusFormData = z.infer<typeof busSchema>;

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

// ─── Row Actions ──────────────────────────────────────────────────────────────

interface RowActionsProps<T> {
  item: T;
  detailPath: string;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: (item: T) => void;
  onDelete: (item: T) => void;
}

function RowActions<T>({ item, detailPath, canEdit, canDelete, onEdit, onDelete }: RowActionsProps<T>) {
  const router = useRouter();
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => router.push(detailPath)}
        title="View"
      >
        <Eye className="size-4" />
      </Button>
      {canEdit && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onEdit(item)}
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
          onClick={() => onDelete(item)}
          title="Delete"
        >
          <Trash2 className="size-4" />
        </Button>
      )}
    </div>
  );
}

// ─── Bus Form ─────────────────────────────────────────────────────────────────

interface BusFormProps {
  defaultValues?: Partial<BusFormData>;
  onSubmit: (data: BusFormData) => void;
  isSubmitting: boolean;
  submitLabel: string;
}

function BusForm({ defaultValues, onSubmit, isSubmitting, submitLabel }: BusFormProps) {
  const { register, handleSubmit, reset, formState: { errors } } = useForm<BusFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(busSchema) as any,
    defaultValues,
  });

  useEffect(() => { reset(defaultValues); }, [defaultValues, reset]);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 p-4">
      <FormField
        label="Vehicle Registration Number"
        required
        registration={register('vehicle_reg_number')}
        placeholder="e.g. MH01AB1234"
        error={errors.vehicle_reg_number?.message}
      />
      <div className="mt-2 flex justify-end gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}

// ─── Route Form ───────────────────────────────────────────────────────────────

interface RouteFormProps {
  defaultValues?: Partial<RouteFormData>;
  onSubmit: (data: RouteFormData) => void;
  isSubmitting: boolean;
  submitLabel: string;
}

function RouteForm({ defaultValues, onSubmit, isSubmitting, submitLabel }: RouteFormProps) {
  const { register, handleSubmit, reset, control, formState: { errors } } = useForm<RouteFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(routeSchema) as any,
    defaultValues,
  });

  useEffect(() => { reset(defaultValues); }, [defaultValues, reset]);

  const distanceUnitOptions = [
    { value: 'km', label: 'Kilometers (km)' },
    { value: 'miles', label: 'Miles' },
  ];

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 p-4">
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
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}

// ─── Staff Form ───────────────────────────────────────────────────────────────

interface StaffFormProps {
  defaultValues?: Partial<StaffFormData>;
  onSubmit: (data: StaffFormData) => void;
  isSubmitting: boolean;
  submitLabel: string;
}

function StaffForm({ defaultValues, onSubmit, isSubmitting, submitLabel }: StaffFormProps) {
  const { register, handleSubmit, reset, control, formState: { errors } } = useForm<StaffFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(staffSchema) as any,
    defaultValues: { address_country: 'India', ...defaultValues },
  });

  useEffect(() => {
    reset({ address_country: 'India', ...defaultValues });
  }, [defaultValues, reset]);

  const { data: allBusesData } = useAllBuses();
  const allBuses = allBusesData?.data ?? [];

  const busRouteOptions = allBuses.flatMap((bus) =>
    bus.bus_routes.map((br) => ({
      value: String(br.id),
      label: `Bus ${bus.vehicle_reg_number} → ${br.route?.starting_point ?? '?'} to ${br.route?.ending_point ?? '?'}`,
    }))
  );

  const genderOptions = [
    { value: 'MALE', label: 'Male' },
    { value: 'FEMALE', label: 'Female' },
    { value: 'OTHER', label: 'Other' },
  ];

  const staffTypeOptions = [
    { value: 'DRIVER', label: 'Driver' },
    { value: 'ATTENDANT', label: 'Attendant' },
  ];

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 p-4">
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
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}

// ─── Buses Tab ────────────────────────────────────────────────────────────────

function BusesTab() {
  const { can } = usePermission();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingBus, setEditingBus] = useState<BusItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BusItem | null>(null);

  const params = {
    page,
    limit,
    ...(search ? { vehicle_reg_number: search } : {}),
  };

  const { data, isLoading } = useBuses(params);
  const createBus = useCreateBus();
  const updateBus = useUpdateBus();
  const deleteBus = useDeleteBus();

  const buses: BusItem[] = data?.data ?? [];
  const totalCount = data?.meta?.totalCount ?? 0;

  function openCreate() { setEditingBus(null); setSheetOpen(true); }
  function openEdit(bus: BusItem) { setEditingBus(bus); setSheetOpen(true); }
  function handleSheetClose(open: boolean) { setSheetOpen(open); if (!open) setEditingBus(null); }

  function handleCreate(data: BusFormData) {
    const payload: CreateBusPayload = { vehicle_reg_number: data.vehicle_reg_number };
    createBus.mutate(payload, { onSuccess: () => setSheetOpen(false) });
  }

  function handleUpdate(data: BusFormData) {
    if (!editingBus) return;
    updateBus.mutate(
      { id: editingBus.id, data: { vehicle_reg_number: data.vehicle_reg_number } },
      { onSuccess: () => { setSheetOpen(false); setEditingBus(null); } },
    );
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    deleteBus.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
  }

  const editDefaults: Partial<BusFormData> | undefined = editingBus
    ? { vehicle_reg_number: editingBus.vehicle_reg_number }
    : undefined;

  const columns = useMemo<ColumnDef<BusItem, unknown>[]>(
    () => [
      {
        accessorKey: 'vehicle_reg_number',
        header: 'Vehicle Reg Number',
        cell: ({ row }) => (
          <span className="font-medium font-mono">{row.original.vehicle_reg_number}</span>
        ),
      },
      {
        id: 'routes_count',
        header: 'Routes',
        cell: ({ row }) => {
          const count = row.original.bus_routes?.length ?? 0;
          return (
            <Badge variant="outline" className="text-xs">
              {count} {count === 1 ? 'route' : 'routes'}
            </Badge>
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
            item={row.original}
            detailPath={`/transport/buses/${row.original.id}`}
            canEdit={can(PERMISSIONS.BUS_UPDATE)}
            canDelete={can(PERMISSIONS.BUS_DELETE)}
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
    <>
      <div className="flex justify-end">
        {can(PERMISSIONS.BUS_CREATE) && (
          <Button onClick={openCreate} size="sm">
            <Plus className="mr-1 size-4" />
            New Bus
          </Button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={buses}
        totalCount={totalCount}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search by registration number..."
        isLoading={isLoading}
        emptyMessage="No buses found. Add one to get started."
      />

      <Sheet open={sheetOpen} onOpenChange={handleSheetClose}>
        <SheetContent side="right" className="sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{editingBus ? 'Edit Bus' : 'New Bus'}</SheetTitle>
            <SheetDescription>
              {editingBus ? 'Update the bus details below.' : 'Add a new bus to the school fleet.'}
            </SheetDescription>
          </SheetHeader>
          <BusForm
            key={editingBus?.id ?? 'create'}
            defaultValues={editDefaults}
            onSubmit={editingBus ? handleUpdate : handleCreate}
            isSubmitting={createBus.isPending || updateBus.isPending}
            submitLabel={editingBus ? 'Save Changes' : 'Add Bus'}
          />
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete Bus"
        description={`Are you sure you want to delete bus "${deleteTarget?.vehicle_reg_number ?? 'this bus'}"? This action cannot be undone.`}
        confirmLabel="Delete Bus"
        variant="destructive"
        isLoading={deleteBus.isPending}
        onConfirm={handleDeleteConfirm}
      />
    </>
  );
}

// ─── Routes Tab ───────────────────────────────────────────────────────────────

function RoutesTab() {
  const { can } = usePermission();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingRoute, setEditingRoute] = useState<RouteItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RouteItem | null>(null);

  const params = {
    page,
    limit,
    ...(filterValues.starting_point ? { starting_point: filterValues.starting_point } : {}),
    ...(filterValues.ending_point ? { ending_point: filterValues.ending_point } : {}),
  };

  const { data, isLoading } = useRoutes(params);
  const createRoute = useCreateRoute();
  const updateRoute = useUpdateRoute();
  const deleteRoute = useDeleteRoute();

  const routes: RouteItem[] = data?.data ?? [];
  const totalCount = data?.meta?.totalCount ?? 0;

  function handleFilterChange(key: string, value: string) {
    setFilterValues((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }

  function openCreate() { setEditingRoute(null); setSheetOpen(true); }
  function openEdit(route: RouteItem) { setEditingRoute(route); setSheetOpen(true); }
  function handleSheetClose(open: boolean) { setSheetOpen(open); if (!open) setEditingRoute(null); }

  function handleCreate(data: RouteFormData) {
    const payload: CreateRoutePayload = {
      starting_point: data.starting_point,
      ending_point: data.ending_point,
      route_distance: data.route_distance,
      route_distance_in: data.route_distance_in || undefined,
    };
    createRoute.mutate(payload, { onSuccess: () => setSheetOpen(false) });
  }

  function handleUpdate(data: RouteFormData) {
    if (!editingRoute) return;
    updateRoute.mutate(
      {
        id: editingRoute.id,
        data: {
          starting_point: data.starting_point,
          ending_point: data.ending_point,
          route_distance: data.route_distance,
          route_distance_in: data.route_distance_in || undefined,
        },
      },
      { onSuccess: () => { setSheetOpen(false); setEditingRoute(null); } },
    );
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    deleteRoute.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
  }

  const editDefaults: Partial<RouteFormData> | undefined = editingRoute
    ? {
        starting_point: editingRoute.starting_point,
        ending_point: editingRoute.ending_point,
        route_distance: editingRoute.route_distance,
        route_distance_in: editingRoute.route_distance_in ?? '',
      }
    : undefined;

  const filters: FilterConfig[] = [];

  const columns = useMemo<ColumnDef<RouteItem, unknown>[]>(
    () => [
      {
        accessorKey: 'starting_point',
        header: 'Starting Point',
        cell: ({ row }) => (
          <span className="font-medium">{row.original.starting_point}</span>
        ),
      },
      {
        accessorKey: 'ending_point',
        header: 'Ending Point',
        cell: ({ row }) => row.original.ending_point,
      },
      {
        id: 'distance',
        header: 'Distance',
        cell: ({ row }) => {
          const { route_distance, route_distance_in } = row.original;
          if (!route_distance) return <span className="text-muted-foreground">—</span>;
          return `${route_distance} ${route_distance_in ?? 'km'}`;
        },
      },
      {
        id: 'buses_count',
        header: 'Buses',
        cell: ({ row }) => {
          const count = row.original.bus_routes?.length ?? 0;
          return (
            <Badge variant="outline" className="text-xs">
              {count} {count === 1 ? 'bus' : 'buses'}
            </Badge>
          );
        },
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            item={row.original}
            detailPath={`/transport/routes/${row.original.id}`}
            canEdit={can(PERMISSIONS.ROUTE_UPDATE)}
            canDelete={can(PERMISSIONS.ROUTE_DELETE)}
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
    <>
      <div className="flex justify-end">
        {can(PERMISSIONS.ROUTE_CREATE) && (
          <Button onClick={openCreate} size="sm">
            <Plus className="mr-1 size-4" />
            New Route
          </Button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={routes}
        totalCount={totalCount}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search routes..."
        filters={filters}
        filterValues={filterValues}
        onFilterChange={handleFilterChange}
        isLoading={isLoading}
        emptyMessage="No routes found. Add one to get started."
      />

      <Sheet open={sheetOpen} onOpenChange={handleSheetClose}>
        <SheetContent side="right" className="sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{editingRoute ? 'Edit Route' : 'New Route'}</SheetTitle>
            <SheetDescription>
              {editingRoute ? 'Update the route details below.' : 'Add a new bus route.'}
            </SheetDescription>
          </SheetHeader>
          <RouteForm
            key={editingRoute?.id ?? 'create'}
            defaultValues={editDefaults}
            onSubmit={editingRoute ? handleUpdate : handleCreate}
            isSubmitting={createRoute.isPending || updateRoute.isPending}
            submitLabel={editingRoute ? 'Save Changes' : 'Add Route'}
          />
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete Route"
        description={`Are you sure you want to delete the route "${deleteTarget ? `${deleteTarget.starting_point} → ${deleteTarget.ending_point}` : 'this route'}"? This action cannot be undone.`}
        confirmLabel="Delete Route"
        variant="destructive"
        isLoading={deleteRoute.isPending}
        onConfirm={handleDeleteConfirm}
      />
    </>
  );
}

// ─── Staff Tab ────────────────────────────────────────────────────────────────

function StaffTab() {
  const { can } = usePermission();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({ staff_type: '' });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<BusStaffItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BusStaffItem | null>(null);

  const params = {
    page,
    limit,
    ...(search ? { name: search } : {}),
    ...(filterValues.staff_type ? { staff_type: filterValues.staff_type } : {}),
  };

  const { data, isLoading } = useBusStaff(params);
  const createBusStaff = useCreateBusStaff();
  const updateBusStaff = useUpdateBusStaff();
  const deleteBusStaff = useDeleteBusStaff();

  const staffList: BusStaffItem[] = data?.data ?? [];
  const totalCount = data?.meta?.totalCount ?? 0;

  function handleFilterChange(key: string, value: string) {
    setFilterValues((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }

  function openCreate() { setEditingStaff(null); setSheetOpen(true); }
  function openEdit(staff: BusStaffItem) { setEditingStaff(staff); setSheetOpen(true); }
  function handleSheetClose(open: boolean) { setSheetOpen(open); if (!open) setEditingStaff(null); }

  function buildStaffPayload(data: StaffFormData): CreateBusStaffPayload {
    return {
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
  }

  function handleCreate(data: StaffFormData) {
    createBusStaff.mutate(buildStaffPayload(data), { onSuccess: () => setSheetOpen(false) });
  }

  function handleUpdate(data: StaffFormData) {
    if (!editingStaff) return;
    updateBusStaff.mutate(
      { id: editingStaff.id, data: buildStaffPayload(data) },
      { onSuccess: () => { setSheetOpen(false); setEditingStaff(null); } },
    );
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    deleteBusStaff.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
  }

  const editDefaults: Partial<StaffFormData> | undefined = editingStaff
    ? {
        name: editingStaff.name,
        gender: editingStaff.gender as 'MALE' | 'FEMALE' | 'OTHER',
        user_id: editingStaff.user_id,
        bus_route_id: editingStaff.bus_route_id,
        license_number: editingStaff.license_number,
        license_expiry: editingStaff.license_expiry?.slice(0, 10) ?? '',
        staff_type: editingStaff.staff_type ?? '',
        joining_date: editingStaff.joining_date?.slice(0, 10) ?? '',
        address_city: editingStaff.address?.city ?? '',
        address_state: editingStaff.address?.state ?? '',
        address_pincode: editingStaff.address?.pincode ?? '',
        address_country: editingStaff.address?.country ?? 'India',
        address_street: editingStaff.address?.street ?? '',
        address_landmark: editingStaff.address?.landmark ?? '',
      }
    : undefined;

  const staffTypeFilterOptions = [
    { value: 'DRIVER', label: 'Driver' },
    { value: 'ATTENDANT', label: 'Attendant' },
  ];

  const filters: FilterConfig[] = [
    { key: 'staff_type', label: 'All Types', options: staffTypeFilterOptions },
  ];

  const columns = useMemo<ColumnDef<BusStaffItem, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => (
          <span className="font-medium">{row.original.name}</span>
        ),
      },
      {
        id: 'staff_type',
        header: 'Staff Type',
        cell: ({ row }) => {
          const t = row.original.staff_type;
          if (!t) return <span className="text-muted-foreground">—</span>;
          return (
            <Badge variant="outline" className="text-xs capitalize">
              {t.toLowerCase()}
            </Badge>
          );
        },
      },
      {
        accessorKey: 'license_number',
        header: 'License Number',
        cell: ({ row }) => (
          <span className="font-mono text-sm">{row.original.license_number}</span>
        ),
      },
      {
        id: 'license_expiry',
        header: 'License Expiry',
        cell: ({ row }) => formatDate(row.original.license_expiry),
      },
      {
        id: 'route_info',
        header: 'Route',
        cell: ({ row }) => {
          const br = row.original.bus_route;
          if (!br) return <span className="text-muted-foreground">—</span>;
          return (
            <span className="text-xs text-muted-foreground">
              {br.bus.vehicle_reg_number}: {br.route.starting_point} → {br.route.ending_point}
            </span>
          );
        },
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            item={row.original}
            detailPath={`/transport/staff/${row.original.id}`}
            canEdit={can(PERMISSIONS.BUS_STAFF_UPDATE)}
            canDelete={can(PERMISSIONS.BUS_STAFF_DELETE)}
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
    <>
      <div className="flex justify-end">
        {can(PERMISSIONS.BUS_STAFF_CREATE) && (
          <Button onClick={openCreate} size="sm">
            <Plus className="mr-1 size-4" />
            New Staff
          </Button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={staffList}
        totalCount={totalCount}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search staff by name..."
        filters={filters}
        filterValues={filterValues}
        onFilterChange={handleFilterChange}
        isLoading={isLoading}
        emptyMessage="No bus staff found. Add one to get started."
      />

      <Sheet open={sheetOpen} onOpenChange={handleSheetClose}>
        <SheetContent side="right" className="sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{editingStaff ? 'Edit Staff' : 'New Staff'}</SheetTitle>
            <SheetDescription>
              {editingStaff ? 'Update the staff member details below.' : 'Add a new bus staff member.'}
            </SheetDescription>
          </SheetHeader>
          <StaffForm
            key={editingStaff?.id ?? 'create'}
            defaultValues={editDefaults}
            onSubmit={editingStaff ? handleUpdate : handleCreate}
            isSubmitting={createBusStaff.isPending || updateBusStaff.isPending}
            submitLabel={editingStaff ? 'Save Changes' : 'Add Staff'}
          />
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete Staff Member"
        description={`Are you sure you want to delete "${deleteTarget?.name ?? 'this staff member'}"? This action cannot be undone.`}
        confirmLabel="Delete Staff"
        variant="destructive"
        isLoading={deleteBusStaff.isPending}
        onConfirm={handleDeleteConfirm}
      />
    </>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function TransportPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const rawTab = searchParams.get('tab') as TabKey | null;
  const activeTab: TabKey = rawTab && TABS.some((t) => t.key === rawTab) ? rawTab : 'buses';

  const handleTabChange = useCallback(
    (tab: TabKey) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('tab', tab);
      router.replace(`/transport?${params.toString()}`);
    },
    [router, searchParams],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transport"
        description="Manage school buses, routes, and transport staff."
        breadcrumbs={[{ label: 'Transport' }]}
      />

      {/* Tab Navigation */}
      <div className="border-b border-border">
        <nav className="-mb-px flex gap-1" aria-label="Transport tabs">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => handleTabChange(key)}
              className={`
                flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors
                ${activeTab === key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'}
              `}
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="space-y-4">
        {activeTab === 'buses' && <BusesTab />}
        {activeTab === 'routes' && <RoutesTab />}
        {activeTab === 'staff' && <StaffTab />}
      </div>
    </div>
  );
}
