# Phase A: Core School Setup Pages — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Students, Teachers, Classrooms, Subjects CRUD pages with shared DataTable infrastructure

**Architecture:** Server-side paginated DataTable organism → per-module API layer + React Query hooks → page components. Complex entities (Students, Teachers) get dedicated form pages + tabbed detail views. Simple entities (Classrooms, Subjects) get slide-out sheet forms + simple detail pages.

**Tech Stack:** Next.js 14 (App Router), React 18, @tanstack/react-table, @tanstack/react-query, react-hook-form + zod, shadcn/ui (@base-ui primitives), Tailwind CSS, lucide-react, sonner

**Spec:** `docs/superpowers/specs/2026-03-19-phase-a-core-crud-pages-design.md`

---

## Chunk 1: Pre-requisites & Shared Infrastructure

### Task 1: Fix Middleware Cookie/Token Mismatch

The middleware checks `request.cookies.get('accessToken')` but the auth flow stores tokens in `sessionStorage` only. This will redirect authenticated users to `/login` on every server-side navigation.

**Files:**
- Modify: `frontend/src/middleware.ts`

- [ ] **Step 1: Simplify middleware — remove server-side auth check entirely**

Since tokens live in `sessionStorage` (client-side only), the middleware CANNOT verify auth. We use a two-part approach:
- Middleware: only handles redirect-away from auth pages (using a cookie hint)
- AuthProvider: handles redirect-to-login for unauthenticated users (client-side)

```typescript
// frontend/src/middleware.ts
import { NextRequest, NextResponse } from 'next/server';

const PUBLIC_PAGES = ['/login', '/register'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublicPage = PUBLIC_PAGES.some((p) => pathname.startsWith(p));

  // Auth hint cookie set by authStore on login — tells middleware user is logged in
  const hasAuthHint = request.cookies.get('edusetu-auth-hint')?.value;

  // Redirect authenticated users away from auth pages
  if (hasAuthHint && isPublicPage) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  // All other routes pass through — client-side AuthProvider handles protection
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|icons).*)'],
};
```

- [ ] **Step 2: Set auth hint cookie in authStore**

Add cookie set/clear in `authStore.ts`:

In `setAuth` action, add at the end:
```typescript
if (typeof document !== 'undefined') {
  document.cookie = 'edusetu-auth-hint=1; path=/; SameSite=Lax';
}
```

In `clearAuth` action, add at the end:
```typescript
if (typeof document !== 'undefined') {
  document.cookie = 'edusetu-auth-hint=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
}
```

- [ ] **Step 3: Add client-side auth guard in AuthProvider**

The existing `AuthProvider` only calls `initialize()`. Add redirect logic:

```tsx
// frontend/src/components/providers/AuthProvider.tsx
'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';

const PUBLIC_PATHS = ['/login', '/register'];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const initialize = useAuthStore((state) => state.initialize);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    initialize();
  }, [initialize]);

  useEffect(() => {
    const isPublic = PUBLIC_PATHS.some((p) => pathname.startsWith(p));
    if (!isAuthenticated && !isPublic) {
      router.push(`/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [isAuthenticated, pathname, router]);

  return <>{children}</>;
}
```

- [ ] **Step 4: Verify by running dev server and navigating**

Run: `cd frontend && npm run dev`
Navigate to `/students` while logged in → should NOT redirect to `/login`

- [ ] **Step 5: Commit**

```bash
git add frontend/src/middleware.ts frontend/src/stores/authStore.ts frontend/src/components/providers/AuthProvider.tsx
git commit -m "fix: replace cookie-based middleware auth with client-side guard"
```

---

### Task 2: Fix Teacher Type in models.ts

The backend teacher `show` endpoint returns `first_name`, `last_name`, `department`, `qualification`, `type`, `address` directly on the Teacher object (NOT nested under `user`). The `list` endpoint includes the `user` relation. The frontend type must match both shapes.

**Files:**
- Modify: `frontend/src/types/models.ts`

- [ ] **Step 1: Update Teacher interface**

```typescript
export interface Teacher {
  id: number;
  school_id: number;
  user_id: number;
  first_name: string;
  middle_name?: string;
  last_name: string;
  type: TeacherType;
  department: string;
  qualification?: string;
  gender: Gender;
  joining_date?: string;
  is_deleted: boolean;
  created_at: string;
  user?: Pick<User, 'id' | 'first_name' | 'last_name' | 'email' | 'mobile_number'>;
  address?: Address;
}
```

- [ ] **Step 2: Update Classroom interface** (add missing fields)

```typescript
export interface Classroom {
  id: number;
  school_id: number;
  name: string;
  section: string;
  room_number: string;
  academic_year: string;
  class_teacher_id: number;
  class_teacher?: Pick<Teacher, 'id' | 'first_name' | 'last_name'>;
  student_count?: number;
  is_deleted: boolean;
  created_at: string;
}
```

- [ ] **Step 3: Update Student interface** (add missing fields)

```typescript
export interface Student {
  id: number;
  school_id: number;
  classroom_id: number;
  admission_number: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  gender: Gender;
  date_of_birth: string;
  blood_group?: string;
  bus_id?: number;
  admission_date?: string;
  joining_date?: string;
  is_deleted: boolean;
  created_at: string;
  classroom?: Pick<Classroom, 'id' | 'name' | 'section'>;
  address?: Address;
}
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/types/models.ts
git commit -m "fix: update Teacher, Classroom, Student types to match backend API"
```

---

### Task 3: Build Shared Molecules (PageHeader, FormField, FormSelect, FormSection, ConfirmDialog)

**Files:**
- Create: `frontend/src/components/molecules/PageHeader.tsx`
- Create: `frontend/src/components/molecules/FormField.tsx`
- Create: `frontend/src/components/molecules/FormSelect.tsx`
- Create: `frontend/src/components/molecules/FormSection.tsx`
- Create: `frontend/src/components/molecules/ConfirmDialog.tsx`

- [ ] **Step 1: Create PageHeader**

```tsx
// frontend/src/components/molecules/PageHeader.tsx
'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePermission } from '@/hooks/usePermission';
import type { Permission } from '@/lib/permissions';

interface Breadcrumb {
  label: string;
  href?: string;
}

interface PageHeaderProps {
  title: string;
  description?: string;
  breadcrumbs?: Breadcrumb[];
  action?: {
    label: string;
    onClick: () => void;
    permission?: Permission;
    icon?: React.ReactNode;
  };
}

export function PageHeader({ title, description, breadcrumbs, action }: PageHeaderProps) {
  const { can } = usePermission();

  const showAction = action && (!action.permission || can(action.permission));

  return (
    <div className="mb-6">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav className="mb-2 flex items-center gap-1 text-sm text-muted-foreground">
          {breadcrumbs.map((crumb, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3" />}
              {crumb.href ? (
                <Link href={crumb.href} className="hover:text-foreground transition-colors">
                  {crumb.label}
                </Link>
              ) : (
                <span className="text-foreground">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
        {showAction && (
          <Button onClick={action.onClick}>
            {action.icon}
            {action.label}
          </Button>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create FormField**

```tsx
// frontend/src/components/molecules/FormField.tsx
'use client';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import type { UseFormRegisterReturn } from 'react-hook-form';

interface FormFieldProps {
  label: string;
  error?: string;
  required?: boolean;
  registration: UseFormRegisterReturn;
  type?: string;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

export function FormField({
  label,
  error,
  required,
  registration,
  type = 'text',
  placeholder,
  className,
  disabled,
}: FormFieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={registration.name}>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      <Input
        id={registration.name}
        type={type}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={!!error}
        {...registration}
      />
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
```

- [ ] **Step 3: Create FormSelect**

```tsx
// frontend/src/components/molecules/FormSelect.tsx
'use client';

import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface Option {
  value: string;
  label: string;
}

interface FormSelectProps {
  label: string;
  error?: string;
  required?: boolean;
  name: string;
  value?: string;
  onChange: (value: string) => void;
  options: Option[];
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

export function FormSelect({
  label,
  error,
  required,
  name,
  value,
  onChange,
  options,
  placeholder = 'Select...',
  className,
  disabled,
}: FormSelectProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={name}>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      <select
        id={name}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className={cn(
          'flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors',
          'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
          'disabled:cursor-not-allowed disabled:opacity-50',
          error && 'border-destructive',
        )}
      >
        <option value="" disabled>{placeholder}</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
```

- [ ] **Step 4: Create FormSection**

```tsx
// frontend/src/components/molecules/FormSection.tsx
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface FormSectionProps {
  title: string;
  children: React.ReactNode;
}

export function FormSection({ title, children }: FormSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 5: Create ConfirmDialog**

```tsx
// frontend/src/components/molecules/ConfirmDialog.tsx
'use client';

import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { Button } from '@/components/ui/button';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  isLoading?: boolean;
  variant?: 'destructive' | 'default';
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  onConfirm,
  isLoading,
  variant = 'destructive',
}: ConfirmDialogProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/40" />
        <DialogPrimitive.Popup className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl bg-background p-6 shadow-lg ring-1 ring-foreground/10">
          <DialogPrimitive.Title className="text-base font-semibold">
            {title}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-2 text-sm text-muted-foreground">
            {description}
          </DialogPrimitive.Description>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              variant={variant}
              onClick={() => {
                onConfirm();
                onOpenChange(false);
              }}
              disabled={isLoading}
            >
              {isLoading ? 'Deleting...' : confirmLabel}
            </Button>
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
```

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/molecules/
git commit -m "feat: add shared form molecules (PageHeader, FormField, FormSelect, FormSection, ConfirmDialog)"
```

---

### Task 4: Build DataTable Organism

**Files:**
- Create: `frontend/src/components/molecules/DataTablePagination.tsx`
- Create: `frontend/src/components/molecules/DataTableFilters.tsx`
- Create: `frontend/src/components/organisms/DataTable.tsx`

- [ ] **Step 1: Create DataTablePagination**

```tsx
// frontend/src/components/molecules/DataTablePagination.tsx
'use client';

import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface DataTablePaginationProps {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  limit: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}

export function DataTablePagination({
  currentPage,
  totalPages,
  totalCount,
  limit,
  onPageChange,
  onLimitChange,
}: DataTablePaginationProps) {
  const start = (currentPage - 1) * limit + 1;
  const end = Math.min(currentPage * limit, totalCount);

  return (
    <div className="flex items-center justify-between px-2 py-3">
      <div className="text-sm text-muted-foreground">
        Showing {start}-{end} of {totalCount}
      </div>
      <div className="flex items-center gap-2">
        <select
          value={limit}
          onChange={(e) => onLimitChange(Number(e.target.value))}
          className="h-7 rounded-md border border-input bg-transparent px-2 text-xs"
        >
          {[10, 20, 50].map((val) => (
            <option key={val} value={val}>{val} / page</option>
          ))}
        </select>
        <div className="flex gap-1">
          <Button
            variant="outline"
            size="icon-sm"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
          >
            <ChevronLeft />
          </Button>
          <span className="flex items-center px-2 text-sm">
            {currentPage} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="icon-sm"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create DataTableFilters**

```tsx
// frontend/src/components/molecules/DataTableFilters.tsx
'use client';

import { Input } from '@/components/ui/input';
import { Search } from 'lucide-react';

export interface FilterConfig {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

interface DataTableFiltersProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filters?: FilterConfig[];
  filterValues?: Record<string, string>;
  onFilterChange?: (key: string, value: string) => void;
}

export function DataTableFilters({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  filters = [],
  filterValues = {},
  onFilterChange,
}: DataTableFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 mb-4">
      <div className="relative flex-1 min-w-[200px] max-w-sm">
        <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="pl-8"
        />
      </div>
      {filters.map((filter) => (
        <select
          key={filter.key}
          value={filterValues[filter.key] ?? ''}
          onChange={(e) => onFilterChange?.(filter.key, e.target.value)}
          className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
        >
          <option value="">{filter.label}</option>
          {filter.options.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Create DataTable organism**

```tsx
// frontend/src/components/organisms/DataTable.tsx
'use client';

import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
} from '@tanstack/react-table';
import { Skeleton } from '@/components/ui/skeleton';
import { DataTablePagination } from '@/components/molecules/DataTablePagination';
import { DataTableFilters, type FilterConfig } from '@/components/molecules/DataTableFilters';

interface DataTableProps<T> {
  columns: ColumnDef<T, unknown>[];
  data: T[];
  totalCount: number;
  page: number;
  limit: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filters?: FilterConfig[];
  filterValues?: Record<string, string>;
  onFilterChange?: (key: string, value: string) => void;
  isLoading?: boolean;
  emptyMessage?: string;
}

export function DataTable<T>({
  columns,
  data,
  totalCount,
  page,
  limit,
  onPageChange,
  onLimitChange,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  filters,
  filterValues,
  onFilterChange,
  isLoading,
  emptyMessage = 'No records found.',
}: DataTableProps<T>) {
  const totalPages = Math.ceil(totalCount / limit) || 1;

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    pageCount: totalPages,
  });

  return (
    <div>
      <DataTableFilters
        searchValue={searchValue}
        onSearchChange={onSearchChange}
        searchPlaceholder={searchPlaceholder}
        filters={filters}
        filterValues={filterValues}
        onFilterChange={onFilterChange}
      />

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id} className="border-b bg-muted/50">
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className="px-4 py-2.5 text-left font-medium text-muted-foreground"
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b">
                  {columns.map((_, j) => (
                    <td key={j} className="px-4 py-3">
                      <Skeleton className="h-4 w-full" />
                    </td>
                  ))}
                </tr>
              ))
            ) : table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center text-muted-foreground">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="border-b transition-colors hover:bg-muted/30">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalCount > 0 && (
        <DataTablePagination
          currentPage={page}
          totalPages={totalPages}
          totalCount={totalCount}
          limit={limit}
          onPageChange={onPageChange}
          onLimitChange={onLimitChange}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/molecules/DataTablePagination.tsx frontend/src/components/molecules/DataTableFilters.tsx frontend/src/components/organisms/DataTable.tsx
git commit -m "feat: add reusable DataTable organism with pagination, search, and filters"
```

---

## Chunk 2: API Layers (all modules) then Pages

> **IMPORTANT: Task execution order.** All API layers (Tasks 5-5d) must be created BEFORE any page components, because pages import hooks from other modules (e.g., students list imports `useClassrooms` for the filter dropdown).

### Task 5: Students API Layer + Hooks + Validators

**Files:**
- Create: `frontend/src/lib/api/students.ts`
- Create: `frontend/src/hooks/useStudents.ts`
- Create: `frontend/src/lib/validators/student.ts`

- [ ] **Step 1: Create students API**

```typescript
// frontend/src/lib/api/students.ts
import { get, post, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';
import type { Student } from '@/types/models';

export interface StudentListParams {
  page?: number;
  limit?: number;
  name?: string;
  classroom_id?: number;
  gender?: string;
}

export interface CreateStudentPayload {
  first_name: string;
  last_name: string;
  middle_name?: string;
  gender: string;
  date_of_birth: string;
  blood_group?: string;
  classroom_id: number;
  admission_number: string;
  bus_id?: number;
  admission_date?: string;
  joining_date?: string;
  address: {
    street?: string;
    landmark?: string;
    city: string;
    state: string;
    pincode: string;
    country?: string;
  };
}

export type UpdateStudentPayload = Partial<CreateStudentPayload>;

export const studentApi = {
  list: (params: StudentListParams = {}) =>
    get<PaginatedData<Student>>('/student/', { params }),

  get: (id: number) =>
    get<Student>(`/student/${id}`),

  create: (data: CreateStudentPayload) =>
    post<Student>('/student/', data),

  update: (id: number, data: UpdateStudentPayload) =>
    put<Student>(`/student/${id}`, data),

  delete: (id: number) =>
    del<void>(`/student/${id}`),
};
```

- [ ] **Step 2: Create students hooks**

```typescript
// frontend/src/hooks/useStudents.ts
'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { studentApi, type StudentListParams } from '@/lib/api/students';
import { STALE_TIMES } from '@/lib/constants';

export function useStudents(params: StudentListParams = {}) {
  return useQuery({
    queryKey: ['students', 'list', params],
    queryFn: () => studentApi.list(params),
    staleTime: STALE_TIMES.medium,
  });
}

export function useStudent(id: number) {
  return useQuery({
    queryKey: ['students', 'detail', id],
    queryFn: () => studentApi.get(id),
    staleTime: STALE_TIMES.medium,
    enabled: !!id,
  });
}

export function useCreateStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: studentApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students', 'list'] });
      toast.success('Student created successfully');
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useUpdateStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof studentApi.update>[1] }) =>
      studentApi.update(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['students', 'list'] });
      queryClient.invalidateQueries({ queryKey: ['students', 'detail', id] });
      toast.success('Student updated successfully');
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useDeleteStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: studentApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students', 'list'] });
      toast.success('Student deleted');
    },
    onError: (error: Error) => toast.error(error.message),
  });
}
```

- [ ] **Step 3: Create student validator**

```typescript
// frontend/src/lib/validators/student.ts
import { z } from 'zod';

const addressSchema = z.object({
  street: z.string().max(255).optional(),
  landmark: z.string().max(255).optional(),
  city: z.string().min(1, 'City is required').max(100),
  state: z.string().min(1, 'State is required').max(100),
  pincode: z.string().regex(/^\d{6}$/, 'Pincode must be exactly 6 digits'),
  country: z.string().max(100).optional(),
});

export const createStudentSchema = z.object({
  first_name: z.string().min(1, 'First name is required').trim(),
  last_name: z.string().min(1, 'Last name is required').trim(),
  middle_name: z.string().trim().optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER'], { required_error: 'Gender is required' }),
  date_of_birth: z.string().min(1, 'Date of birth is required'),
  blood_group: z.string().optional(),
  classroom_id: z.coerce.number({ required_error: 'Classroom is required' }).int().positive(),
  admission_number: z.string().min(1, 'Admission number is required').trim(),
  bus_id: z.coerce.number().int().positive().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  admission_date: z.string().optional(),
  joining_date: z.string().optional(),
  address: addressSchema,
});

export const updateStudentSchema = createStudentSchema.partial();

export type CreateStudentFormData = z.infer<typeof createStudentSchema>;
export type UpdateStudentFormData = z.infer<typeof updateStudentSchema>;
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/lib/api/students.ts frontend/src/hooks/useStudents.ts frontend/src/lib/validators/student.ts
git commit -m "feat: add students API layer, React Query hooks, and Zod validators"
```

---

### Task 5b: Classrooms API Layer + Hooks + Validators (needed by Students pages)

Must exist before Students pages — the students list page imports `useClassrooms` for the classroom filter dropdown.

**Files:**
- Create: `frontend/src/lib/api/classrooms.ts`
- Create: `frontend/src/hooks/useClassrooms.ts`
- Create: `frontend/src/lib/validators/classroom.ts`

- [ ] **Step 1: Create classrooms API, hooks, and validator**

Use the code from Task 10 Steps 1-3. The validator must enforce `room_number` (required) and `academic_year` (YYYY-YYYY format).

**Important:** When loading classrooms for a dropdown (not a paginated list), pass `limit: 1000` to avoid silent truncation to 20 items. Add a convenience function:

```typescript
// In frontend/src/hooks/useClassrooms.ts
export function useAllClassrooms() {
  return useQuery({
    queryKey: ['classrooms', 'all'],
    queryFn: () => classroomApi.list({ limit: 1000 }),
    staleTime: STALE_TIMES.medium,
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/lib/api/classrooms.ts frontend/src/hooks/useClassrooms.ts frontend/src/lib/validators/classroom.ts
git commit -m "feat: add classrooms API layer, hooks, and validators"
```

---

### Task 5c: Teachers API Layer + Hooks + Validators (needed by Classrooms and Subjects pages)

**Files:**
- Create: `frontend/src/lib/api/teachers.ts`
- Create: `frontend/src/hooks/useTeachers.ts`
- Create: `frontend/src/lib/validators/teacher.ts`

- [ ] **Step 1: Create teachers API, hooks, and validator**

Use the code from Task 9 Steps 1-3. Note: teacher list returns `Teacher[]` (NOT paginated). The `useTeachers` hook returns a flat array.

- [ ] **Step 2: Commit**

```bash
git add frontend/src/lib/api/teachers.ts frontend/src/hooks/useTeachers.ts frontend/src/lib/validators/teacher.ts
git commit -m "feat: add teachers API layer, hooks, and validators"
```

---

### Task 5d: Subjects API Layer + Hooks + Validators + Users API (for teacher form)

**Files:**
- Create: `frontend/src/lib/api/subjects.ts`
- Create: `frontend/src/hooks/useSubjects.ts`
- Create: `frontend/src/lib/validators/subject.ts`
- Create: `frontend/src/lib/api/users.ts`
- Create: `frontend/src/hooks/useUsers.ts`

- [ ] **Step 1: Create subjects API, hooks, and validator**

Use the code from Task 11 Steps 1-3. Include `subjectCatalogApi.list()` and `useSubjectCatalogs()`.

- [ ] **Step 2: Create users API and hook (for teacher form user_id dropdown)**

The teacher create form requires a `user_id` dropdown. We need to fetch users.

```typescript
// frontend/src/lib/api/users.ts
import { get } from '@/lib/api/client';
import type { User } from '@/types/models';

export const userApi = {
  list: () => get<User[]>('/user/'),
};
```

```typescript
// frontend/src/hooks/useUsers.ts
'use client';

import { useQuery } from '@tanstack/react-query';
import { userApi } from '@/lib/api/users';
import { STALE_TIMES } from '@/lib/constants';

export function useUsers() {
  return useQuery({
    queryKey: ['users', 'list'],
    queryFn: userApi.list,
    staleTime: STALE_TIMES.medium,
  });
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/lib/api/subjects.ts frontend/src/hooks/useSubjects.ts frontend/src/lib/validators/subject.ts frontend/src/lib/api/users.ts frontend/src/hooks/useUsers.ts
git commit -m "feat: add subjects and users API layers, hooks, and validators"
```

---

### Task 6: Students List Page

**Files:**
- Create: `frontend/src/app/(dashboard)/students/page.tsx`

- [ ] **Step 1: Create students list page**

```tsx
// frontend/src/app/(dashboard)/students/page.tsx
'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { type ColumnDef } from '@tanstack/react-table';
import { MoreHorizontal, Plus } from 'lucide-react';
import { PageHeader } from '@/components/molecules/PageHeader';
import { DataTable } from '@/components/organisms/DataTable';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { useStudents, useDeleteStudent } from '@/hooks/useStudents';
import { useAllClassrooms } from '@/hooks/useClassrooms';
import { useDebounce } from '@/hooks/useDebounce';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import { PAGINATION_DEFAULTS } from '@/lib/constants';
import type { Student } from '@/types/models';

export default function StudentsPage() {
  const router = useRouter();
  const { can } = usePermission();

  const [page, setPage] = useState(PAGINATION_DEFAULTS.page);
  const [limit, setLimit] = useState(PAGINATION_DEFAULTS.limit);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);

  const debouncedSearch = useDebounce(search, 300);
  const { data, isLoading } = useStudents({
    page,
    limit,
    name: debouncedSearch || undefined,
    classroom_id: filters.classroom_id ? Number(filters.classroom_id) : undefined,
    gender: filters.gender || undefined,
  });
  const { data: classroomsData } = useAllClassrooms();
  const deleteMutation = useDeleteStudent();

  const handleFilterChange = useCallback((key: string, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }, []);

  const columns: ColumnDef<Student, unknown>[] = [
    {
      accessorKey: 'first_name',
      header: 'Name',
      cell: ({ row }) => {
        const s = row.original;
        const initials = `${s.first_name[0]}${s.last_name?.[0] ?? ''}`.toUpperCase();
        return (
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
              {initials}
            </div>
            <span className="font-medium">{s.first_name} {s.last_name}</span>
          </div>
        );
      },
    },
    {
      accessorKey: 'classroom',
      header: 'Classroom',
      cell: ({ row }) => {
        const c = row.original.classroom;
        return c ? `${c.name}-${c.section}` : '—';
      },
    },
    { accessorKey: 'admission_number', header: 'Adm. No' },
    {
      accessorKey: 'gender',
      header: 'Gender',
      cell: ({ getValue }) => {
        const g = getValue() as string;
        return g ? g.charAt(0) + g.slice(1).toLowerCase() : '—';
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => {
        const student = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {can(PERMISSIONS.STUDENT_READ) && (
                <DropdownMenuItem onClick={() => router.push(`/students/${student.id}`)}>
                  View
                </DropdownMenuItem>
              )}
              {can(PERMISSIONS.STUDENT_UPDATE) && (
                <DropdownMenuItem onClick={() => router.push(`/students/${student.id}/edit`)}>
                  Edit
                </DropdownMenuItem>
              )}
              {can(PERMISSIONS.STUDENT_DELETE) && (
                <DropdownMenuItem onClick={() => setDeleteTarget(student)}>
                  Delete
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  const classroomOptions = (classroomsData?.data ?? []).map((c) => ({
    value: String(c.id),
    label: `${c.name}-${c.section}`,
  }));

  return (
    <>
      <PageHeader
        title="Students"
        description="Manage student records"
        breadcrumbs={[{ label: 'Students' }]}
        action={{
          label: 'Add Student',
          onClick: () => router.push('/students/new'),
          permission: PERMISSIONS.STUDENT_CREATE,
          icon: <Plus className="size-4" />,
        }}
      />

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        totalCount={data?.meta?.totalCount ?? 0}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search by name..."
        filters={[
          { key: 'classroom_id', label: 'All Classes', options: classroomOptions },
          { key: 'gender', label: 'All Genders', options: [
            { value: 'MALE', label: 'Male' },
            { value: 'FEMALE', label: 'Female' },
            { value: 'OTHER', label: 'Other' },
          ]},
        ]}
        filterValues={filters}
        onFilterChange={handleFilterChange}
        isLoading={isLoading}
        emptyMessage="No students found. Add your first student to get started."
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Student"
        description={`Are you sure you want to delete ${deleteTarget?.first_name} ${deleteTarget?.last_name}? This action cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        isLoading={deleteMutation.isPending}
      />
    </>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/app/\(dashboard\)/students/page.tsx
git commit -m "feat: add students list page with DataTable, filters, and pagination"
```

---

### Task 7: Student Create & Edit Pages

**Files:**
- Create: `frontend/src/app/(dashboard)/students/new/page.tsx`
- Create: `frontend/src/app/(dashboard)/students/[id]/edit/page.tsx`

- [ ] **Step 1: Create student form page (used by both create and edit)**

```tsx
// frontend/src/app/(dashboard)/students/new/page.tsx
'use client';

import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { PageHeader } from '@/components/molecules/PageHeader';
import { FormField } from '@/components/molecules/FormField';
import { FormSelect } from '@/components/molecules/FormSelect';
import { FormSection } from '@/components/molecules/FormSection';
import { Button } from '@/components/ui/button';
import { useCreateStudent } from '@/hooks/useStudents';
import { useAllClassrooms } from '@/hooks/useClassrooms';
import { createStudentSchema, type CreateStudentFormData } from '@/lib/validators/student';

export default function NewStudentPage() {
  const router = useRouter();
  const createMutation = useCreateStudent();
  const { data: classroomsData } = useAllClassrooms();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CreateStudentFormData>({
    resolver: zodResolver(createStudentSchema),
    defaultValues: {
      address: { country: 'India' },
    },
  });

  const onSubmit = (data: CreateStudentFormData) => {
    createMutation.mutate(data, {
      onSuccess: () => router.push('/students'),
    });
  };

  const classroomOptions = (classroomsData?.data ?? []).map((c) => ({
    value: String(c.id),
    label: `${c.name}-${c.section}`,
  }));

  return (
    <>
      <PageHeader
        title="Add New Student"
        breadcrumbs={[
          { label: 'Students', href: '/students' },
          { label: 'Add New Student' },
        ]}
      />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 max-w-3xl">
        <FormSection title="Personal Information">
          <FormField label="First Name" required registration={register('first_name')} error={errors.first_name?.message} />
          <FormField label="Last Name" required registration={register('last_name')} error={errors.last_name?.message} />
          <FormField label="Middle Name" registration={register('middle_name')} error={errors.middle_name?.message} />
          <FormSelect
            label="Gender"
            required
            name="gender"
            value={watch('gender')}
            onChange={(v) => setValue('gender', v as 'MALE' | 'FEMALE' | 'OTHER', { shouldValidate: true })}
            options={[
              { value: 'MALE', label: 'Male' },
              { value: 'FEMALE', label: 'Female' },
              { value: 'OTHER', label: 'Other' },
            ]}
            error={errors.gender?.message}
          />
          <FormField label="Date of Birth" required type="date" registration={register('date_of_birth')} error={errors.date_of_birth?.message} />
          <FormField label="Blood Group" registration={register('blood_group')} placeholder="e.g., B+" error={errors.blood_group?.message} />
        </FormSection>

        <FormSection title="Academic Details">
          <FormSelect
            label="Classroom"
            required
            name="classroom_id"
            value={watch('classroom_id')?.toString()}
            onChange={(v) => setValue('classroom_id', Number(v), { shouldValidate: true })}
            options={classroomOptions}
            error={errors.classroom_id?.message}
          />
          <FormField label="Admission Number" required registration={register('admission_number')} error={errors.admission_number?.message} />
          <FormField label="Admission Date" type="date" registration={register('admission_date')} error={errors.admission_date?.message} />
          <FormField label="Joining Date" type="date" registration={register('joining_date')} error={errors.joining_date?.message} />
        </FormSection>

        <FormSection title="Address">
          <FormField label="Street" registration={register('address.street')} error={errors.address?.street?.message} />
          <FormField label="Landmark" registration={register('address.landmark')} error={errors.address?.landmark?.message} />
          <FormField label="City" required registration={register('address.city')} error={errors.address?.city?.message} />
          <FormField label="State" required registration={register('address.state')} error={errors.address?.state?.message} />
          <FormField label="Pincode" required registration={register('address.pincode')} placeholder="6 digits" error={errors.address?.pincode?.message} />
        </FormSection>

        <div className="flex gap-2 justify-end">
          <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? 'Saving...' : 'Save Student'}
          </Button>
        </div>
      </form>
    </>
  );
}
```

- [ ] **Step 2: Create student edit page**

```tsx
// frontend/src/app/(dashboard)/students/[id]/edit/page.tsx
'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { PageHeader } from '@/components/molecules/PageHeader';
import { FormField } from '@/components/molecules/FormField';
import { FormSelect } from '@/components/molecules/FormSelect';
import { FormSection } from '@/components/molecules/FormSection';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useStudent, useUpdateStudent } from '@/hooks/useStudents';
import { useAllClassrooms } from '@/hooks/useClassrooms';
import { createStudentSchema, type CreateStudentFormData } from '@/lib/validators/student';

export default function EditStudentPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const studentId = Number(id);
  const { data: student, isLoading } = useStudent(studentId);
  const updateMutation = useUpdateStudent();
  const { data: classroomsData } = useAllClassrooms();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<CreateStudentFormData>({
    resolver: zodResolver(createStudentSchema),
  });

  useEffect(() => {
    if (student) {
      reset({
        first_name: student.first_name,
        last_name: student.last_name,
        middle_name: student.middle_name ?? '',
        gender: student.gender,
        date_of_birth: student.date_of_birth?.split('T')[0] ?? '',
        blood_group: student.blood_group ?? '',
        classroom_id: student.classroom_id,
        admission_number: student.admission_number,
        bus_id: student.bus_id ?? undefined,
        admission_date: student.admission_date?.split('T')[0] ?? '',
        joining_date: student.joining_date?.split('T')[0] ?? '',
        address: student.address ? {
          street: student.address.street ?? '',
          landmark: student.address.landmark ?? '',
          city: student.address.city,
          state: student.address.state,
          pincode: student.address.pincode,
          country: student.address.country ?? 'India',
        } : { city: '', state: '', pincode: '', country: 'India' },
      });
    }
  }, [student, reset]);

  if (isLoading) {
    return <div className="space-y-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-64 w-full max-w-3xl" /></div>;
  }

  const onSubmit = (data: CreateStudentFormData) => {
    updateMutation.mutate({ id: studentId, data }, {
      onSuccess: () => router.push(`/students/${studentId}`),
    });
  };

  const classroomOptions = (classroomsData?.data ?? []).map((c) => ({
    value: String(c.id),
    label: `${c.name}-${c.section}`,
  }));

  return (
    <>
      <PageHeader
        title={`Edit ${student?.first_name ?? 'Student'}`}
        breadcrumbs={[
          { label: 'Students', href: '/students' },
          { label: student?.first_name ?? '...', href: `/students/${studentId}` },
          { label: 'Edit' },
        ]}
      />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 max-w-3xl">
        <FormSection title="Personal Information">
          <FormField label="First Name" required registration={register('first_name')} error={errors.first_name?.message} />
          <FormField label="Last Name" required registration={register('last_name')} error={errors.last_name?.message} />
          <FormField label="Middle Name" registration={register('middle_name')} error={errors.middle_name?.message} />
          <FormSelect label="Gender" required name="gender" value={watch('gender')} onChange={(v) => setValue('gender', v as 'MALE' | 'FEMALE' | 'OTHER', { shouldValidate: true })} options={[ { value: 'MALE', label: 'Male' }, { value: 'FEMALE', label: 'Female' }, { value: 'OTHER', label: 'Other' } ]} error={errors.gender?.message} />
          <FormField label="Date of Birth" required type="date" registration={register('date_of_birth')} error={errors.date_of_birth?.message} />
          <FormField label="Blood Group" registration={register('blood_group')} error={errors.blood_group?.message} />
        </FormSection>
        <FormSection title="Academic Details">
          <FormSelect label="Classroom" required name="classroom_id" value={watch('classroom_id')?.toString()} onChange={(v) => setValue('classroom_id', Number(v), { shouldValidate: true })} options={classroomOptions} error={errors.classroom_id?.message} />
          <FormField label="Admission Number" required registration={register('admission_number')} error={errors.admission_number?.message} />
          <FormField label="Admission Date" type="date" registration={register('admission_date')} error={errors.admission_date?.message} />
          <FormField label="Joining Date" type="date" registration={register('joining_date')} error={errors.joining_date?.message} />
        </FormSection>
        <FormSection title="Address">
          <FormField label="Street" registration={register('address.street')} error={errors.address?.street?.message} />
          <FormField label="Landmark" registration={register('address.landmark')} error={errors.address?.landmark?.message} />
          <FormField label="City" required registration={register('address.city')} error={errors.address?.city?.message} />
          <FormField label="State" required registration={register('address.state')} error={errors.address?.state?.message} />
          <FormField label="Pincode" required registration={register('address.pincode')} placeholder="6 digits" error={errors.address?.pincode?.message} />
        </FormSection>
        <div className="flex gap-2 justify-end">
          <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/app/\(dashboard\)/students/new/page.tsx frontend/src/app/\(dashboard\)/students/\[id\]/edit/page.tsx
git commit -m "feat: add student create and edit form pages"
```

---

### Task 8: Student Detail Page (Tabbed)

**Files:**
- Create: `frontend/src/app/(dashboard)/students/[id]/page.tsx`

- [ ] **Step 1: Create student detail page with tabs**

```tsx
// frontend/src/app/(dashboard)/students/[id]/page.tsx
'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Pencil, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/molecules/PageHeader';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useStudent, useDeleteStudent } from '@/hooks/useStudents';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import { cn } from '@/lib/utils';

const TABS = ['Overview', 'Attendance', 'Marks', 'Fees', 'Parents'] as const;
type Tab = (typeof TABS)[number];

export default function StudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { can } = usePermission();
  const studentId = Number(id);
  const { data: student, isLoading } = useStudent(studentId);
  const deleteMutation = useDeleteStudent();
  const [activeTab, setActiveTab] = useState<Tab>('Overview');
  const [showDelete, setShowDelete] = useState(false);

  if (isLoading) {
    return <div className="space-y-4"><Skeleton className="h-32 w-full" /><Skeleton className="h-64 w-full" /></div>;
  }

  if (!student) {
    return <div className="py-12 text-center text-muted-foreground">Student not found</div>;
  }

  const initials = `${student.first_name[0]}${student.last_name?.[0] ?? ''}`.toUpperCase();
  const fullName = `${student.first_name} ${student.last_name ?? ''}`.trim();

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: 'Students', href: '/students' },
          { label: fullName },
        ]}
        title=""
      />

      {/* Header Card */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-lg font-bold text-primary">
                {initials}
              </div>
              <div>
                <h2 className="text-xl font-bold">{fullName}</h2>
                <p className="text-sm text-muted-foreground">
                  ADM-{student.admission_number} · {student.classroom?.name}-{student.classroom?.section} · {student.gender ? student.gender.charAt(0) + student.gender.slice(1).toLowerCase() : ''}
                </p>
                <div className="mt-1 flex gap-2">
                  <Badge variant="outline" className="text-xs">Active</Badge>
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              {can(PERMISSIONS.STUDENT_UPDATE) && (
                <Button variant="outline" size="sm" onClick={() => router.push(`/students/${studentId}/edit`)}>
                  <Pencil className="mr-1 size-3" /> Edit
                </Button>
              )}
              {can(PERMISSIONS.STUDENT_DELETE) && (
                <Button variant="destructive" size="sm" onClick={() => setShowDelete(true)}>
                  <Trash2 className="mr-1 size-3" /> Delete
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="mb-4 flex gap-0 border-b">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              'px-4 py-2 text-sm font-medium transition-colors',
              activeTab === tab
                ? 'border-b-2 border-primary text-primary'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'Overview' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Personal Information</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-y-3 text-sm">
              <div><span className="text-muted-foreground">Date of Birth</span><br />{student.date_of_birth ? new Date(student.date_of_birth).toLocaleDateString('en-IN') : '—'}</div>
              <div><span className="text-muted-foreground">Blood Group</span><br />{student.blood_group ?? '—'}</div>
              <div><span className="text-muted-foreground">Gender</span><br />{student.gender ? student.gender.charAt(0) + student.gender.slice(1).toLowerCase() : '—'}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Address</CardTitle></CardHeader>
            <CardContent className="text-sm">
              {student.address ? (
                <p>
                  {[student.address.street, student.address.landmark].filter(Boolean).join(', ')}<br />
                  {student.address.city}, {student.address.state} - {student.address.pincode}
                </p>
              ) : '—'}
            </CardContent>
          </Card>
          <Card className="md:col-span-2">
            <CardHeader><CardTitle>Quick Stats</CardTitle></CardHeader>
            <CardContent className="flex gap-8">
              <div><div className="text-2xl font-bold text-primary">—</div><div className="text-xs text-muted-foreground">Attendance</div></div>
              <div><div className="text-2xl font-bold text-green-600">—</div><div className="text-xs text-muted-foreground">Avg Marks</div></div>
              <div><div className="text-2xl font-bold text-orange-600">—</div><div className="text-xs text-muted-foreground">Fee Pending</div></div>
            </CardContent>
          </Card>
        </div>
      )}
      {activeTab === 'Attendance' && <Card><CardContent className="py-12 text-center text-muted-foreground">Attendance data coming in Phase B</CardContent></Card>}
      {activeTab === 'Marks' && <Card><CardContent className="py-12 text-center text-muted-foreground">Marks data coming in Phase C</CardContent></Card>}
      {activeTab === 'Fees' && <Card><CardContent className="py-12 text-center text-muted-foreground">Fee data coming in Phase D</CardContent></Card>}
      {activeTab === 'Parents' && <Card><CardContent className="py-12 text-center text-muted-foreground">Parent relationships coming soon</CardContent></Card>}

      <ConfirmDialog
        open={showDelete}
        onOpenChange={setShowDelete}
        title="Delete Student"
        description={`Are you sure you want to delete ${fullName}? This action cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={() => deleteMutation.mutate(studentId, { onSuccess: () => router.push('/students') })}
        isLoading={deleteMutation.isPending}
      />
    </>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/app/\(dashboard\)/students/\[id\]/page.tsx
git commit -m "feat: add student detail page with tabbed layout"
```

---

## Chunk 3: Teachers, Classrooms, Subjects Modules

### Task 9: Teachers API + Hooks + Validators + Pages

Same pattern as students. **Files:**
- Create: `frontend/src/lib/api/teachers.ts`
- Create: `frontend/src/hooks/useTeachers.ts`
- Create: `frontend/src/lib/validators/teacher.ts`
- Create: `frontend/src/app/(dashboard)/teachers/page.tsx`
- Create: `frontend/src/app/(dashboard)/teachers/new/page.tsx`
- Create: `frontend/src/app/(dashboard)/teachers/[id]/page.tsx`
- Create: `frontend/src/app/(dashboard)/teachers/[id]/edit/page.tsx`

- [ ] **Step 1: Create teachers API layer**

```typescript
// frontend/src/lib/api/teachers.ts
import { get, post, put, del } from '@/lib/api/client';
import type { Teacher } from '@/types/models';

export interface TeacherListParams {
  name?: string;
}

export interface CreateTeacherPayload {
  user_id: number;
  first_name: string;
  last_name: string;
  middle_name?: string;
  gender: string;
  type: string;
  department: string;
  qualification?: string;
  joining_date?: string;
  school_id?: number;
  address: {
    street?: string;
    landmark?: string;
    city: string;
    state: string;
    pincode: string;
    country?: string;
  };
}

export type UpdateTeacherPayload = Partial<CreateTeacherPayload>;

export const teacherApi = {
  list: (params: TeacherListParams = {}) =>
    get<Teacher[]>('/teacher/', { params }),

  get: (id: number) =>
    get<Teacher>(`/teacher/${id}`),

  create: (data: CreateTeacherPayload) =>
    post<Teacher>('/teacher/', data),

  update: (id: number, data: UpdateTeacherPayload) =>
    put<Teacher>(`/teacher/${id}`, data),

  delete: (id: number) =>
    del<void>(`/teacher/${id}`),
};
```

- [ ] **Step 2: Create teacher hooks**

```typescript
// frontend/src/hooks/useTeachers.ts
'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { teacherApi, type TeacherListParams } from '@/lib/api/teachers';
import { STALE_TIMES } from '@/lib/constants';

export function useTeachers(params: TeacherListParams = {}) {
  return useQuery({
    queryKey: ['teachers', 'list', params],
    queryFn: () => teacherApi.list(params),
    staleTime: STALE_TIMES.medium,
  });
}

export function useTeacher(id: number) {
  return useQuery({
    queryKey: ['teachers', 'detail', id],
    queryFn: () => teacherApi.get(id),
    staleTime: STALE_TIMES.medium,
    enabled: !!id,
  });
}

export function useCreateTeacher() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: teacherApi.create,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['teachers', 'list'] }); toast.success('Teacher created'); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateTeacher() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof teacherApi.update>[1] }) => teacherApi.update(id, data),
    onSuccess: (_, { id }) => { qc.invalidateQueries({ queryKey: ['teachers'] }); toast.success('Teacher updated'); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteTeacher() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: teacherApi.delete,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['teachers', 'list'] }); toast.success('Teacher deleted'); },
    onError: (e: Error) => toast.error(e.message),
  });
}
```

- [ ] **Step 3: Create teacher validator**

```typescript
// frontend/src/lib/validators/teacher.ts
import { z } from 'zod';

const addressSchema = z.object({
  street: z.string().max(255).optional(),
  landmark: z.string().max(255).optional(),
  city: z.string().min(1, 'City is required'),
  state: z.string().min(1, 'State is required'),
  pincode: z.string().regex(/^\d{6}$/, 'Pincode must be 6 digits'),
  country: z.string().optional(),
});

export const createTeacherSchema = z.object({
  user_id: z.coerce.number({ required_error: 'User is required' }).int().positive(),
  first_name: z.string().min(1, 'First name is required').trim(),
  last_name: z.string().min(1, 'Last name is required').trim(),
  middle_name: z.string().trim().optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER'], { required_error: 'Gender is required' }),
  type: z.enum(['PGT', 'TGT', 'NTT'], { required_error: 'Teacher type is required' }),
  department: z.string().min(1, 'Department is required'),
  qualification: z.string().optional(),
  joining_date: z.string().optional(),
  address: addressSchema,
});

export const updateTeacherSchema = createTeacherSchema.partial();
export type CreateTeacherFormData = z.infer<typeof createTeacherSchema>;
```

- [ ] **Step 4: Create all 4 teacher page files**

Follow the same pattern as students (list page with DataTable, create form page, edit form page with pre-fill, detail page with tabs: Overview, Subjects, Classes, Attendance). Key differences:

**Teachers list — handling non-paginated API with DataTable:**
The backend returns `Teacher[]` (no pagination). Pass these props to DataTable:
```tsx
const teachers = data ?? [];
<DataTable
  data={teachers}
  totalCount={teachers.length}
  page={1}
  limit={teachers.length || 20}
  onPageChange={() => {}}
  onLimitChange={() => {}}
  // ... other props
/>
```
This effectively shows all teachers in one page with no pagination controls (since totalCount = limit).

**Teacher form — `user_id` dropdown:**
Import `useUsers` from `@/hooks/useUsers`. Map to options:
```tsx
const { data: users } = useUsers();
const userOptions = (users ?? []).map(u => ({
  value: String(u.id),
  label: `${u.first_name} ${u.last_name} (${u.email})`,
}));
```

**Other differences:**
- Form: has `user_id` field (dropdown from useUsers), `type` (PGT/TGT/NTT), `department` (required)
- Detail tabs: Subjects, Classes, Attendance are placeholder tabs

- [ ] **Step 5: Commit**

```bash
git add frontend/src/lib/api/teachers.ts frontend/src/hooks/useTeachers.ts frontend/src/lib/validators/teacher.ts frontend/src/app/\(dashboard\)/teachers/
git commit -m "feat: add teachers module (API, hooks, validators, list/create/edit/detail pages)"
```

---

### Task 10: Classrooms API + Hooks + Validators + Pages

**Files:**
- Create: `frontend/src/lib/api/classrooms.ts`
- Create: `frontend/src/hooks/useClassrooms.ts`
- Create: `frontend/src/lib/validators/classroom.ts`
- Create: `frontend/src/app/(dashboard)/classrooms/page.tsx` (list + sheet create/edit)
- Create: `frontend/src/app/(dashboard)/classrooms/[id]/page.tsx` (simple detail)

- [ ] **Step 1: Create classrooms API**

```typescript
// frontend/src/lib/api/classrooms.ts
import { get, post, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';
import type { Classroom } from '@/types/models';

export interface ClassroomListParams {
  page?: number;
  limit?: number;
  name?: string;
  section?: string;
  academic_year?: string;
}

export interface CreateClassroomPayload {
  name: string;
  section: string;
  room_number: string;
  academic_year: string;
  class_teacher_id: number;
}

export type UpdateClassroomPayload = Partial<CreateClassroomPayload>;

export const classroomApi = {
  list: (params: ClassroomListParams = {}) =>
    get<PaginatedData<Classroom>>('/classroom/', { params }),

  get: (id: number) =>
    get<Classroom>(`/classroom/${id}`),

  create: (data: CreateClassroomPayload) =>
    post<Classroom>('/classroom/', data),

  update: (id: number, data: UpdateClassroomPayload) =>
    put<Classroom>(`/classroom/${id}`, data),

  delete: (id: number) =>
    del<void>(`/classroom/${id}`),
};
```

- [ ] **Step 2: Create classroom hooks**

Same pattern as students — `useClassrooms(params)`, `useClassroom(id)`, `useCreateClassroom()`, `useUpdateClassroom()`, `useDeleteClassroom()`.

- [ ] **Step 3: Create classroom validator**

```typescript
// frontend/src/lib/validators/classroom.ts
import { z } from 'zod';

export const createClassroomSchema = z.object({
  name: z.string().min(1, 'Class name is required').trim(),
  section: z.string().min(1, 'Section is required').trim(),
  room_number: z.string().min(1, 'Room number is required').trim(),
  academic_year: z.string().regex(/^\d{4}-\d{4}$/, 'Must be YYYY-YYYY format'),
  class_teacher_id: z.coerce.number({ required_error: 'Class teacher is required' }).int().positive(),
});

export const updateClassroomSchema = createClassroomSchema.partial();
export type CreateClassroomFormData = z.infer<typeof createClassroomSchema>;
```

- [ ] **Step 4: Create classrooms list page with sheet create/edit**

The list page has a DataTable. "Add Classroom" opens a `Sheet` (right slide-out) with the form. Edit also opens the same sheet pre-filled. The sheet uses `react-hook-form` + zod + the existing `Sheet*` components.

- [ ] **Step 5: Create classroom detail page (simple, no tabs)**

Shows: name, section, room number, academic year, class teacher link. Sections: student list (mini DataTable), assigned subjects list.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/lib/api/classrooms.ts frontend/src/hooks/useClassrooms.ts frontend/src/lib/validators/classroom.ts frontend/src/app/\(dashboard\)/classrooms/
git commit -m "feat: add classrooms module (API, hooks, list with sheet form, detail page)"
```

---

### Task 11: Subjects API + Hooks + Validators + Pages

Same structure as classrooms (slide-out sheet for create/edit, simple detail page).

**Files:**
- Create: `frontend/src/lib/api/subjects.ts`
- Create: `frontend/src/hooks/useSubjects.ts`
- Create: `frontend/src/lib/validators/subject.ts`
- Create: `frontend/src/app/(dashboard)/subjects/page.tsx`
- Create: `frontend/src/app/(dashboard)/subjects/[id]/page.tsx`

- [ ] **Step 1: Create subjects API**

```typescript
// frontend/src/lib/api/subjects.ts
import { get, post, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';
import type { Subject } from '@/types/models';

export interface SubjectListParams {
  page?: number;
  limit?: number;
  class_id?: number;
  teacher_id?: number;
}

export interface CreateSubjectPayload {
  subject_catalog_id: number;
  class_id: number;
  teacher_id: number;
  passing_marks: number;
}

export const subjectApi = {
  list: (params: SubjectListParams = {}) =>
    get<PaginatedData<Subject>>('/subject/', { params }),

  get: (id: number) =>
    get<Subject>(`/subject/${id}`),

  create: (data: CreateSubjectPayload) =>
    post<Subject>('/subject/', data),

  update: (id: number, data: Partial<CreateSubjectPayload>) =>
    put<Subject>(`/subject/${id}`, data),

  delete: (id: number) =>
    del<void>(`/subject/${id}`),
};
```

- [ ] **Step 2: Create subject hooks, validator, and pages**

Validator:
```typescript
// frontend/src/lib/validators/subject.ts
import { z } from 'zod';

export const createSubjectSchema = z.object({
  subject_catalog_id: z.coerce.number({ required_error: 'Subject is required' }).int().positive(),
  class_id: z.coerce.number({ required_error: 'Classroom is required' }).int().positive(),
  teacher_id: z.coerce.number({ required_error: 'Teacher is required' }).int().positive(),
  passing_marks: z.coerce.number({ required_error: 'Passing marks required' }).int().nonnegative(),
});

export const updateSubjectSchema = createSubjectSchema.partial();
export type CreateSubjectFormData = z.infer<typeof createSubjectSchema>;
```

List page: DataTable with class_id and teacher_id filters. Sheet create/edit.
Detail page: simple info (subject catalog name, code, classroom, teacher, passing marks).

Subject create sheet needs an additional API call: `GET /subject-catalog/` to populate the catalog dropdown. Add a `useSubjectCatalogs()` hook.

- [ ] **Step 3: Add subject catalog API and hook**

```typescript
// Add to frontend/src/lib/api/subjects.ts
import type { SubjectCatalog } from '@/types/models';

export const subjectCatalogApi = {
  list: () => get<SubjectCatalog[]>('/subject-catalog/'),
};
```

```typescript
// Add to frontend/src/hooks/useSubjects.ts
export function useSubjectCatalogs() {
  return useQuery({
    queryKey: ['subject-catalogs'],
    queryFn: subjectCatalogApi.list,
    staleTime: STALE_TIMES.long,
  });
}
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/lib/api/subjects.ts frontend/src/hooks/useSubjects.ts frontend/src/lib/validators/subject.ts frontend/src/app/\(dashboard\)/subjects/
git commit -m "feat: add subjects module (API, hooks, list with sheet form, detail page)"
```

---

### Task 12: Final Verification & Cleanup

- [ ] **Step 1: Run the dev server and verify all routes**

```bash
cd frontend && npm run dev
```

Visit each route and verify:
- `/students` — list loads, filters work, pagination works
- `/students/new` — form renders, validation fires, submit works
- `/students/1` — detail loads with tabs
- `/students/1/edit` — pre-fills data
- `/teachers` — same checks
- `/classrooms` — list + sheet create/edit
- `/subjects` — list + sheet create/edit

- [ ] **Step 2: Run lint**

```bash
cd frontend && npm run lint
```

Fix any ESLint errors.

- [ ] **Step 3: Final commit**

```bash
git add -A frontend/
git commit -m "fix: lint fixes and final cleanup for Phase A CRUD pages"
```

---

## Summary

| Task | What | Files | Commits |
|------|------|-------|---------|
| 1 | Fix middleware auth + AuthProvider guard | 3 modified | 1 |
| 2 | Fix types (Teacher, Classroom, Student) | 1 modified | 1 |
| 3 | Shared molecules (PageHeader, FormField, etc.) | 5 created | 1 |
| 4 | DataTable organism | 3 created | 1 |
| 5 | Students API/hooks/validators | 3 created | 1 |
| 5b | Classrooms API/hooks/validators | 3 created | 1 |
| 5c | Teachers API/hooks/validators | 3 created | 1 |
| 5d | Subjects + Users API/hooks/validators | 5 created | 1 |
| 6 | Students list page | 1 created | 1 |
| 7 | Student create/edit pages | 2 created | 1 |
| 8 | Student detail page (tabbed) | 1 created | 1 |
| 9 | Teachers pages (list/create/edit/detail) | 4 created | 1 |
| 10 | Classrooms pages (list+sheet/detail) | 2 created | 1 |
| 11 | Subjects pages (list+sheet/detail) | 2 created | 1 |
| 12 | Verify & lint | — | 1 |

**Total: ~38 new files, 4 modified, 15 commits**
