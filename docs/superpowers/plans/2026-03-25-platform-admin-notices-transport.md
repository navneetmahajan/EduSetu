# Platform Admin + Notices + Transport Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Platform Admin dashboard (separate SUPERADMIN view), Notices CRUD, and Transport CRUD pages.

**Architecture:** Three independent feature groups. Group A (backend changes) must complete first. Groups B (Platform Admin), C (Notices), D (Transport) can run in parallel after A. All frontend pages follow existing patterns: API client → React Query hook → page component.

**Tech Stack:** Next.js 14 (App Router), React Query, Zod, shadcn/ui, Tailwind CSS, Express 5, Prisma 7

**Spec:** `docs/superpowers/specs/2026-03-25-platform-admin-notices-transport-design.md`

---

## File Structure

### Backend (Modify)
- `Backend/src/controllers/schoolControllers.ts` — add `_count` includes, add `stats()`, fix `is_active` guard
- `Backend/src/routes/school.ts` — add `GET /stats` route
- `Backend/src/validators/schoolValidators.ts` — add stats schema (empty, just for validation consistency)

### Frontend — New Files

**API Clients:**
- `frontend/src/lib/api/schools.ts` — platform school management API
- `frontend/src/lib/api/subject-catalog.ts` — subject catalog CRUD API
- `frontend/src/lib/api/notices.ts` — notice board CRUD API
- `frontend/src/lib/api/buses.ts` — bus CRUD API
- `frontend/src/lib/api/routes.ts` — route CRUD API
- `frontend/src/lib/api/bus-staff.ts` — bus staff CRUD API

**React Query Hooks:**
- `frontend/src/hooks/useSchools.ts` — school list/detail/stats hooks
- `frontend/src/hooks/useSubjectCatalog.ts` — catalog CRUD hooks
- `frontend/src/hooks/useNotices.ts` — notice CRUD hooks
- `frontend/src/hooks/useBuses.ts` — bus CRUD hooks
- `frontend/src/hooks/useRoutes.ts` — route CRUD hooks
- `frontend/src/hooks/useBusStaff.ts` — bus staff CRUD hooks

**Platform Admin Pages:**
- `frontend/src/app/(dashboard)/platform/page.tsx` — dashboard with stats + recent schools
- `frontend/src/app/(dashboard)/platform/schools/page.tsx` — schools DataTable
- `frontend/src/app/(dashboard)/platform/schools/[id]/page.tsx` — school detail + actions
- `frontend/src/app/(dashboard)/platform/subject-catalog/page.tsx` — catalog list + Sheet CRUD

**Notices Pages:**
- `frontend/src/app/(dashboard)/notices/page.tsx` — list + Sheet CRUD

**Transport Pages:**
- `frontend/src/app/(dashboard)/transport/page.tsx` — tab hub (Buses/Routes/Staff)
- `frontend/src/app/(dashboard)/transport/buses/[id]/page.tsx` — bus detail
- `frontend/src/app/(dashboard)/transport/routes/[id]/page.tsx` — route detail
- `frontend/src/app/(dashboard)/transport/staff/page.tsx` — staff create/edit Sheet
- `frontend/src/app/(dashboard)/transport/staff/[id]/page.tsx` — staff detail

### Frontend — Modify
- `frontend/src/components/organisms/Sidebar.tsx` — dual sidebar (platform vs school)
- `frontend/src/app/(dashboard)/layout.tsx` — SUPERADMIN redirect
- `frontend/src/types/models.ts` — add SchoolWithCounts, BusRoute, BusStaffFull types

---

## Group A: Backend Changes (must complete first)

### Task 1: Add `_count` to School List and Show

**Files:**
- Modify: `Backend/src/controllers/schoolControllers.ts`

- [ ] **Step 1: Add `_count` to `show()` endpoint**

In `Backend/src/controllers/schoolControllers.ts`, update the `show` function's Prisma query. Replace the `select` block:

```typescript
const school = await prisma.school.findFirst({
    where: { id, is_deleted: false },
    select: {
        id: true,
        name: true,
        code: true,
        affiliation_board: true,
        affiliation_number: true,
        school_type: true,
        establishment_year: true,
        mobile_number: true,
        email: true,
        subscription_plan: true,
        is_active: true,
        address: true,
        created_at: true,
        _count: {
            select: {
                students: { where: { is_deleted: false } },
                teachers: { where: { is_deleted: false } },
                classrooms: { where: { is_deleted: false } },
                buses: { where: { is_deleted: false } },
            }
        }
    }
});
```

Note: Field names must match Prisma relation names in schema (capitalized model names). Verify by checking `schema.prisma` for the School model's relation field names.

- [ ] **Step 2: Add `_count` to `allSchools()` endpoint**

In the same file, find the `allSchools` function and add `_count` to its Prisma query's `select` block (same `_count` object as above).

- [ ] **Step 3: Verify with curl**

```bash
curl -s http://localhost:4200/api/school/1 -H "Authorization: Bearer <token>" | jq '._count'
```

Expected: `{ "students": N, "teachers": N, "classrooms": N, "buses": N }`

- [ ] **Step 4: Commit**

```bash
git add Backend/src/controllers/schoolControllers.ts
git commit -m "feat: add student/teacher/classroom/bus counts to school endpoints"
```

---

### Task 2: Add Platform Stats Endpoint

**Files:**
- Modify: `Backend/src/controllers/schoolControllers.ts`
- Modify: `Backend/src/routes/school.ts`

- [ ] **Step 1: Add `stats()` controller**

Add to `Backend/src/controllers/schoolControllers.ts`:

```typescript
export const stats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const [schoolCounts, studentCount, teacherCount, planCounts] = await Promise.all([
            prisma.school.groupBy({
                by: ['is_active'],
                where: { is_deleted: false },
                _count: true,
            }),
            prisma.student.count({ where: { is_deleted: false } }),
            prisma.teacher.count({ where: { is_deleted: false } }),
            prisma.school.groupBy({
                by: ['subscription_plan'],
                where: { is_deleted: false },
                _count: true,
            }),
        ]);

        const activeSchools = schoolCounts.find(g => g.is_active === true)?._count ?? 0;
        const inactiveSchools = schoolCounts.find(g => g.is_active === false)?._count ?? 0;

        const schoolsByPlan: Record<string, number> = {};
        for (const g of planCounts) {
            schoolsByPlan[g.subscription_plan] = g._count;
        }

        sendResponse(res, {
            statusCode: 200,
            message: "Platform stats retrieved successfully",
            data: {
                totalSchools: activeSchools + inactiveSchools,
                activeSchools,
                inactiveSchools,
                totalStudents: studentCount,
                totalTeachers: teacherCount,
                schoolsByPlan,
            }
        });
    } catch (error) {
        next(error);
    }
};
```

- [ ] **Step 2: Add route**

In `Backend/src/routes/school.ts`, add BEFORE the `/:id` route (order matters):

```typescript
import { show, allSchools, create, update, remove, stats } from '../controllers/schoolControllers.js';

route.get('/stats', isAuth(), platformOnly(), stats);
```

- [ ] **Step 3: Verify**

```bash
curl -s http://localhost:4200/api/school/stats -H "Authorization: Bearer <token>" | jq
```

- [ ] **Step 4: Commit**

```bash
git add Backend/src/controllers/schoolControllers.ts Backend/src/routes/school.ts
git commit -m "feat: add GET /api/school/stats endpoint for platform dashboard"
```

---

### Task 3: Fix `is_active` Guard in School Update

**Files:**
- Modify: `Backend/src/controllers/schoolControllers.ts`

- [ ] **Step 1: Fix the update lookup**

In the `update()` function, find the line that looks up the school:
```typescript
const isSchoolExists = await prisma.school.findUnique({
    where: { id, is_active: true, is_deleted: false }
});
```

Change to:
```typescript
const isSchoolExists = await prisma.school.findFirst({
    where: { id, is_deleted: false }
});
```

This allows reactivating a deactivated school.

- [ ] **Step 2: Add field-level SUPERADMIN guard**

In the same `update()` function, after the existence check and before the Prisma update, add:

```typescript
const authReq = req as AuthenticatedRequest;
if (authReq.user?.role !== 'SUPERADMIN') {
    // Non-platform users cannot change is_active or subscription_plan
    if (body.is_active !== undefined) {
        throw new APIError({ status: 403, message: "Only platform admin can change school activation status" });
    }
    if (body.subscription_plan !== undefined) {
        throw new APIError({ status: 403, message: "Only platform admin can change subscription plan" });
    }
}
```

- [ ] **Step 3: Commit**

```bash
git add Backend/src/controllers/schoolControllers.ts
git commit -m "fix: allow reactivation of schools and restrict is_active/plan changes to SUPERADMIN"
```

---

## Group B: Platform Admin Frontend (depends on Group A)

### Task 4: Add Platform Types to models.ts

**Files:**
- Modify: `frontend/src/types/models.ts`

- [ ] **Step 1: Add SchoolWithCounts and PlatformStats types**

Add at the end of the "Core Entities" section in `frontend/src/types/models.ts`:

```typescript
export interface SchoolWithCounts extends School {
  _count: {
    students: number;
    teachers: number;
    classrooms: number;
    buses: number;
  };
}

export interface PlatformStats {
  totalSchools: number;
  activeSchools: number;
  inactiveSchools: number;
  totalStudents: number;
  totalTeachers: number;
  schoolsByPlan: Record<string, number>;
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/types/models.ts
git commit -m "feat: add SchoolWithCounts and PlatformStats types"
```

---

### Task 5: Create Schools API Client

**Files:**
- Create: `frontend/src/lib/api/schools.ts`

- [ ] **Step 1: Create the API client**

```typescript
import { get, put, del } from '@/lib/api/client';
import type { PaginatedData } from '@/types/api';
import type { SchoolWithCounts, PlatformStats } from '@/types/models';

export interface SchoolListParams {
  page?: number;
  limit?: number;
  name?: string;
  school_type?: string;
  is_active?: string;
}

export const schoolApi = {
  list: (params: SchoolListParams = {}) =>
    get<PaginatedData<SchoolWithCounts>>('/school/', { params }),
  get: (id: number) => get<SchoolWithCounts>(`/school/${id}`),
  stats: () => get<PlatformStats>('/school/stats'),
  update: (id: number, data: Record<string, unknown>) =>
    put<void>(`/school/${id}`, data),
  remove: (id: number) => del<void>(`/school/${id}`),
};
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/lib/api/schools.ts
git commit -m "feat: add schools API client for platform admin"
```

---

### Task 6: Create Subject Catalog API Client

**Files:**
- Create: `frontend/src/lib/api/subject-catalog.ts`

- [ ] **Step 1: Create the API client**

```typescript
import { get, post, put, del } from '@/lib/api/client';

export interface SubjectCatalogItem {
  id: number;
  name: string;
  code: string;
  description?: string;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateCatalogPayload {
  name: string;
  code: string;
  description?: string;
}

export type UpdateCatalogPayload = Partial<CreateCatalogPayload>;

export const subjectCatalogApi = {
  list: (params: { name?: string; code?: string } = {}) =>
    get<SubjectCatalogItem[]>('/subject-catalog/', { params }),
  get: (id: number) => get<SubjectCatalogItem>(`/subject-catalog/${id}`),
  create: (data: CreateCatalogPayload) =>
    post<SubjectCatalogItem>('/subject-catalog/', data),
  update: (id: number, data: UpdateCatalogPayload) =>
    put<void>(`/subject-catalog/${id}`, data),
  remove: (id: number) => del<void>(`/subject-catalog/${id}`),
};
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/lib/api/subject-catalog.ts
git commit -m "feat: add subject catalog API client"
```

---

### Task 7: Create useSchools and useSubjectCatalog Hooks

**Files:**
- Create: `frontend/src/hooks/useSchools.ts`
- Create: `frontend/src/hooks/useSubjectCatalog.ts`

- [ ] **Step 1: Create useSchools hook**

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { schoolApi } from '@/lib/api/schools';
import type { SchoolListParams } from '@/lib/api/schools';
import { STALE_TIMES } from '@/lib/constants';

export function useSchools(params: SchoolListParams = {}) {
  return useQuery({
    queryKey: ['schools', 'list', params],
    queryFn: () => schoolApi.list(params),
    staleTime: STALE_TIMES.short,
  });
}

export function useSchool(id: number) {
  return useQuery({
    queryKey: ['schools', 'detail', id],
    queryFn: () => schoolApi.get(id),
    enabled: !!id,
    staleTime: STALE_TIMES.short,
  });
}

export function usePlatformStats() {
  return useQuery({
    queryKey: ['platform', 'stats'],
    queryFn: () => schoolApi.stats(),
    staleTime: STALE_TIMES.short,
  });
}

export function useUpdateSchool() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Record<string, unknown> }) =>
      schoolApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['schools'] });
      qc.invalidateQueries({ queryKey: ['platform', 'stats'] });
    },
  });
}

export function useDeleteSchool() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => schoolApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['schools'] });
      qc.invalidateQueries({ queryKey: ['platform', 'stats'] });
    },
  });
}
```

- [ ] **Step 2: Create useSubjectCatalog hook**

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { subjectCatalogApi } from '@/lib/api/subject-catalog';
import type { CreateCatalogPayload, UpdateCatalogPayload } from '@/lib/api/subject-catalog';
import { STALE_TIMES } from '@/lib/constants';

export function useSubjectCatalogs(params: { name?: string; code?: string } = {}) {
  return useQuery({
    queryKey: ['subject-catalog', 'list', params],
    queryFn: () => subjectCatalogApi.list(params),
    staleTime: STALE_TIMES.long,
  });
}

export function useSubjectCatalog(id: number) {
  return useQuery({
    queryKey: ['subject-catalog', 'detail', id],
    queryFn: () => subjectCatalogApi.get(id),
    enabled: !!id,
    staleTime: STALE_TIMES.long,
  });
}

export function useCreateSubjectCatalog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateCatalogPayload) => subjectCatalogApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['subject-catalog'] });
    },
  });
}

export function useUpdateSubjectCatalog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateCatalogPayload }) =>
      subjectCatalogApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['subject-catalog'] });
    },
  });
}

export function useDeleteSubjectCatalog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => subjectCatalogApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['subject-catalog'] });
    },
  });
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/hooks/useSchools.ts frontend/src/hooks/useSubjectCatalog.ts
git commit -m "feat: add useSchools and useSubjectCatalog React Query hooks"
```

---

### Task 8: Update Sidebar for Platform vs School View

**Files:**
- Modify: `frontend/src/components/organisms/Sidebar.tsx`

- [ ] **Step 1: Add platform nav items and conditional rendering**

Add a `PLATFORM_NAV_ITEMS` array and switch sidebar based on `isPlatformAdmin`:

```typescript
// Add imports at top
import { Building2, BookMarked } from 'lucide-react';

// Add after NAV_ITEMS definition
const PLATFORM_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/platform', icon: <LayoutDashboard className="h-5 w-5" /> },
  { label: 'Schools', href: '/platform/schools', icon: <Building2 className="h-5 w-5" /> },
  { label: 'Subject Catalog', href: '/platform/subject-catalog', icon: <BookMarked className="h-5 w-5" /> },
];
```

In the `Sidebar` component, add:
```typescript
const isPlatformAdmin = useAuthStore((s) => s.isPlatformAdmin);
```

Change `visibleItems` logic:
```typescript
const visibleItems = isPlatformAdmin
  ? PLATFORM_NAV_ITEMS
  : NAV_ITEMS.filter((item) => !item.permission || can(item.permission));

const visibleBottom = isPlatformAdmin
  ? []
  : BOTTOM_ITEMS.filter((item) => !item.permission || can(item.permission));
```

Change the school branding text:
```typescript
{school?.name ?? (isPlatformAdmin ? 'EduSetu Platform' : 'EduSetu')}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/organisms/Sidebar.tsx
git commit -m "feat: add conditional platform sidebar for SUPERADMIN users"
```

---

### Task 9: Add SUPERADMIN Redirect in Dashboard Layout

**Files:**
- Modify: `frontend/src/app/(dashboard)/layout.tsx`
- Modify: `frontend/src/app/(dashboard)/page.tsx`

- [ ] **Step 1: Add redirect in layout**

Update `frontend/src/app/(dashboard)/layout.tsx`:

```typescript
'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Sidebar } from '@/components/organisms/Sidebar';
import { Header } from '@/components/organisms/Header';
import { useAuthStore } from '@/stores/authStore';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isPlatformAdmin = useAuthStore((s) => s.isPlatformAdmin);

  useEffect(() => {
    // Redirect SUPERADMIN away from school pages to platform dashboard
    if (isPlatformAdmin && pathname === '/') {
      router.replace('/platform');
    }
    // Redirect non-SUPERADMIN away from platform pages
    if (!isPlatformAdmin && pathname.startsWith('/platform')) {
      router.replace('/');
    }
  }, [isPlatformAdmin, pathname, router]);

  return (
    <TooltipProvider delay={0}>
      <div className="flex h-screen overflow-hidden bg-es-neutral-50">
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          <Header />
          <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
        </div>
      </div>
    </TooltipProvider>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/app/(dashboard)/layout.tsx
git commit -m "feat: add SUPERADMIN redirect logic in dashboard layout"
```

---

### Task 10: Build Platform Dashboard Page

**Files:**
- Create: `frontend/src/app/(dashboard)/platform/page.tsx`

- [ ] **Step 1: Create the platform dashboard**

Build a page with:
- Greeting header: "Platform Overview"
- 5 stat cards using `usePlatformStats()`: Total Schools, Active Schools, Inactive Schools, Total Students, Total Teachers
- Schools by Plan cards (FREE_TRIAL count, PRO count)
- Recent schools table: last 10 from `useSchools({ limit: 10 })`

Follow the `StatCard` component pattern from the existing dashboard. Use the same `Card`/`CardContent`/`CardHeader` components.

The page should import `usePlatformStats` and `useSchools` from `@/hooks/useSchools`, and render loading skeletons while data is fetching.

- [ ] **Step 2: Verify in browser**

Navigate to `http://localhost:3000/platform` as SUPERADMIN. Should show stat cards and recent schools table.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/app/(dashboard)/platform/page.tsx
git commit -m "feat: add platform admin dashboard with stats and recent schools"
```

---

### Task 11: Build Schools List Page

**Files:**
- Create: `frontend/src/app/(dashboard)/platform/schools/page.tsx`

- [ ] **Step 1: Create the schools list page**

Build a DataTable page following the events page pattern (`frontend/src/app/(dashboard)/events/page.tsx`):
- PageHeader: title "Schools", breadcrumbs: [Platform, Schools]
- DataTable with columns: Name, Code, Type (badge), Plan (badge), Students (`_count.students`), Teachers (`_count.teachers`), Status (green/red badge for is_active), Created At
- Filters: school_type (K12/COACHING/COLLEGE/PRESCHOOL), is_active (Active/Inactive)
- Row click: `router.push(`/platform/schools/${school.id}`)`
- No create button (schools are created via separate flow)

Use `useSchools(params)` hook with pagination.

- [ ] **Step 2: Verify in browser**

Navigate to `http://localhost:3000/platform/schools`. Should show school list with counts.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/app/(dashboard)/platform/schools/page.tsx
git commit -m "feat: add platform schools list page with counts and filters"
```

---

### Task 12: Build School Detail Page

**Files:**
- Create: `frontend/src/app/(dashboard)/platform/schools/[id]/page.tsx`

- [ ] **Step 1: Create the school detail page**

Follow the event detail page pattern (`frontend/src/app/(dashboard)/events/[id]/page.tsx`):
- PageHeader: breadcrumbs [Platform, Schools, school.name]
- Info Card: name, code, school_type, email, mobile_number, address (city, state, pincode)
- Stat Cards row: Students, Teachers, Classrooms, Buses (from `_count`)
- Action buttons:
  - Approve/Deactivate toggle: Button that calls `useUpdateSchool` with `{ is_active: !school.is_active }`
  - Change Plan: Select dropdown (FREE_TRIAL / PRO) with save button
  - Delete: Red button with ConfirmDialog
- Loading skeleton state
- Not found state

- [ ] **Step 2: Verify in browser**

Navigate to `http://localhost:3000/platform/schools/1`. Should show school info + counts + action buttons.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/app/(dashboard)/platform/schools/[id]/page.tsx
git commit -m "feat: add platform school detail page with management actions"
```

---

### Task 13: Build Subject Catalog Page

**Files:**
- Create: `frontend/src/app/(dashboard)/platform/subject-catalog/page.tsx`

- [ ] **Step 1: Create the subject catalog page**

Single page with DataTable + Sheet for create/edit (same pattern as events page):
- PageHeader: title "Subject Catalog", breadcrumbs [Platform, Subject Catalog]
- DataTable columns: Name, Code, Description (truncated), Created At
- Create button → opens Sheet with form: name (required), code (required), description (optional)
- Edit button on each row → opens Sheet pre-filled
- Delete button with ConfirmDialog
- Client-side search on name/code (catalog is small, no server pagination)

Use `useSubjectCatalogs`, `useCreateSubjectCatalog`, `useUpdateSubjectCatalog`, `useDeleteSubjectCatalog` hooks.

Zod schema inline (simple):
```typescript
const catalogSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  code: z.string().min(1, 'Code is required').toUpperCase(),
  description: z.string().optional(),
});
```

- [ ] **Step 2: Verify in browser**

Navigate to `http://localhost:3000/platform/subject-catalog`. Should show list with CRUD via Sheet.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/app/(dashboard)/platform/subject-catalog/page.tsx
git commit -m "feat: add subject catalog CRUD page for platform admin"
```

---

## Group C: Notices Frontend (depends on Group A being done, parallel with B and D)

### Task 14: Create Notices API Client and Hook

**Files:**
- Create: `frontend/src/lib/api/notices.ts`
- Create: `frontend/src/hooks/useNotices.ts`

- [ ] **Step 1: Create API client**

```typescript
import { get, post, put, del } from '@/lib/api/client';
import type { NoticeAudience } from '@/types/models';

export interface NoticeItem {
  id: number;
  school_id: number;
  title: string;
  message: string;
  audience: NoticeAudience;
  created_by: number;
  creator?: { id: number; first_name: string; last_name: string };
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface NoticeListParams {
  audience?: NoticeAudience;
}

export interface CreateNoticePayload {
  title: string;
  message: string;
  audience: NoticeAudience;
}

export type UpdateNoticePayload = Partial<CreateNoticePayload>;

export const noticeApi = {
  list: (params: NoticeListParams = {}) =>
    get<NoticeItem[]>('/notice-board/', { params }),
  get: (id: number) => get<NoticeItem>(`/notice-board/${id}`),
  create: (data: CreateNoticePayload) =>
    post<NoticeItem>('/notice-board/', data),
  update: (id: number, data: UpdateNoticePayload) =>
    put<void>(`/notice-board/${id}`, data),
  remove: (id: number) => del<void>(`/notice-board/${id}`),
};
```

- [ ] **Step 2: Create React Query hook**

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { noticeApi } from '@/lib/api/notices';
import type { NoticeListParams, CreateNoticePayload, UpdateNoticePayload } from '@/lib/api/notices';
import { STALE_TIMES } from '@/lib/constants';

export function useNotices(params: NoticeListParams = {}) {
  return useQuery({
    queryKey: ['notices', 'list', params],
    queryFn: () => noticeApi.list(params),
    staleTime: STALE_TIMES.short,
  });
}

export function useNotice(id: number) {
  return useQuery({
    queryKey: ['notices', 'detail', id],
    queryFn: () => noticeApi.get(id),
    enabled: !!id,
    staleTime: STALE_TIMES.short,
  });
}

export function useCreateNotice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateNoticePayload) => noticeApi.create(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['notices'] }); },
  });
}

export function useUpdateNotice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateNoticePayload }) =>
      noticeApi.update(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['notices'] }); },
  });
}

export function useDeleteNotice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => noticeApi.remove(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['notices'] }); },
  });
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/lib/api/notices.ts frontend/src/hooks/useNotices.ts
git commit -m "feat: add notices API client and React Query hooks"
```

---

### Task 15: Build Notices List Page

**Files:**
- Create: `frontend/src/app/(dashboard)/notices/page.tsx`

- [ ] **Step 1: Create the notices page**

Single page with DataTable + Sheet (same pattern as events page). Key differences:
- Notices API returns a flat array (not paginated) — set `totalCount` to `notices.length` and handle client-side
- Audience filter dropdown: only show to users with admin/owner permissions. Use `useAuthStore` to check `isPlatformAdmin || isOwner`, and if neither, hide the filter
- Columns: Title, Audience (badge with colors matching events pattern), Created By, Created At
- Sheet form: title (text, required), message (textarea, required), audience (select with 6 NOTICE_AUDIENCE values)
- Edit pre-fills from row data. Delete with ConfirmDialog.

Audience colors (inline constant):
```typescript
const AUDIENCE_COLORS: Record<NoticeAudience, string> = {
  EVERYONE: 'bg-green-100 text-green-700',
  ALL_STUDENTS: 'bg-blue-100 text-blue-700',
  ALL_TEACHERS: 'bg-purple-100 text-purple-700',
  ALL_PARENTS: 'bg-orange-100 text-orange-700',
  SPECIFIC_CLASS: 'bg-teal-100 text-teal-700',
  SPECIFIC_SECTION: 'bg-cyan-100 text-cyan-700',
};
```

Zod schema inline:
```typescript
const noticeSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  message: z.string().min(1, 'Message is required'),
  audience: z.enum(['EVERYONE', 'ALL_STUDENTS', 'ALL_TEACHERS', 'ALL_PARENTS', 'SPECIFIC_CLASS', 'SPECIFIC_SECTION'] as const),
});
```

- [ ] **Step 2: Verify in browser**

Navigate to `http://localhost:3000/notices`. Should show list, create via Sheet, edit, delete.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/app/(dashboard)/notices/page.tsx
git commit -m "feat: add notices list page with CRUD via Sheet"
```

---

## Group D: Transport Frontend (depends on Group A being done, parallel with B and C)

### Task 16: Create Transport API Clients

**Files:**
- Create: `frontend/src/lib/api/buses.ts`
- Create: `frontend/src/lib/api/routes.ts`
- Create: `frontend/src/lib/api/bus-staff.ts`

- [ ] **Step 1: Create buses API client**

```typescript
import { get, post, put, del } from '@/lib/api/client';

export interface BusRoute {
  id: number;
  bus_id: number;
  route_id: number;
  route?: { id: number; starting_point: string; ending_point: string; route_distance?: number; route_distance_in?: string };
  bus?: { id: number; vehicle_reg_number: string };
}

export interface BusItem {
  id: number;
  school_id: number;
  vehicle_reg_number: string;
  bus_routes: BusRoute[];
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface BusListParams {
  vehicle_reg_number?: string;
}

export const busApi = {
  list: (params: BusListParams = {}) =>
    get<BusItem[]>('/bus/', { params }),
  get: (id: number) => get<BusItem>(`/bus/${id}`),
  create: (data: { vehicle_reg_number: string }) =>
    post<BusItem>('/bus/', data),
  update: (id: number, data: { vehicle_reg_number: string }) =>
    put<void>(`/bus/${id}`, data),
  remove: (id: number) => del<void>(`/bus/${id}`),
};
```

- [ ] **Step 2: Create routes API client**

```typescript
import { get, post, put, del } from '@/lib/api/client';
import type { BusRoute } from '@/lib/api/buses';

export interface RouteItem {
  id: number;
  school_id: number;
  starting_point: string;
  ending_point: string;
  route_distance?: number;
  route_distance_in?: string;
  bus_routes: BusRoute[];
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface RouteListParams {
  starting_point?: string;
  ending_point?: string;
}

export interface CreateRoutePayload {
  starting_point: string;
  ending_point: string;
  route_distance: number;
  route_distance_in: string;
}

export type UpdateRoutePayload = Partial<CreateRoutePayload>;

export const routeApi = {
  list: (params: RouteListParams = {}) =>
    get<RouteItem[]>('/route/', { params }),
  get: (id: number) => get<RouteItem>(`/route/${id}`),
  create: (data: CreateRoutePayload) =>
    post<RouteItem>('/route/', data),
  update: (id: number, data: UpdateRoutePayload) =>
    put<void>(`/route/${id}`, data),
  remove: (id: number) => del<void>(`/route/${id}`),
};
```

- [ ] **Step 3: Create bus-staff API client**

```typescript
import { get, post, put, del } from '@/lib/api/client';
import type { Address } from '@/types/models';

export interface BusStaffItem {
  id: number;
  name: string;
  gender: string;
  user_id: number;
  school_id: number;
  bus_route_id?: number;
  bus_route?: {
    id: number;
    bus: { id: number; vehicle_reg_number: string };
    route: { id: number; starting_point: string; ending_point: string };
  };
  address?: Address;
  joining_date?: string;
  license_number: string;
  license_expiry?: string;
  staff_type?: string;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface BusStaffListParams {
  name?: string;
  staff_type?: string;
}

export interface CreateBusStaffPayload {
  name: string;
  gender: string;
  user_id: number;
  bus_route_id?: number;
  license_number: string;
  license_expiry?: string;
  staff_type?: string;
  joining_date?: string;
  address: {
    street?: string;
    landmark?: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
  };
}

export type UpdateBusStaffPayload = Partial<CreateBusStaffPayload>;

export const busStaffApi = {
  list: (params: BusStaffListParams = {}) =>
    get<BusStaffItem[]>('/bus-staff/', { params }),
  get: (id: number) => get<BusStaffItem>(`/bus-staff/${id}`),
  create: (data: CreateBusStaffPayload) =>
    post<BusStaffItem>('/bus-staff/', data),
  update: (id: number, data: UpdateBusStaffPayload) =>
    put<void>(`/bus-staff/${id}`, data),
  remove: (id: number) => del<void>(`/bus-staff/${id}`),
};
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/lib/api/buses.ts frontend/src/lib/api/routes.ts frontend/src/lib/api/bus-staff.ts
git commit -m "feat: add transport API clients (buses, routes, bus-staff)"
```

---

### Task 17: Create Transport React Query Hooks

**Files:**
- Create: `frontend/src/hooks/useBuses.ts`
- Create: `frontend/src/hooks/useRoutes.ts`
- Create: `frontend/src/hooks/useBusStaff.ts`

- [ ] **Step 1: Create useBuses hook**

Follow exact pattern from `useEvents.ts`: `useBuses(params)`, `useBus(id)`, `useCreateBus()`, `useUpdateBus()`, `useDeleteBus()`. Query key: `['buses']`. Stale time: `STALE_TIMES.short`.

- [ ] **Step 2: Create useRoutes hook**

Same pattern: `useRoutes(params)`, `useRoute(id)`, `useCreateRoute()`, `useUpdateRoute()`, `useDeleteRoute()`. Query key: `['routes']`.

- [ ] **Step 3: Create useBusStaff hook**

Same pattern: `useBusStaffList(params)`, `useBusStaff(id)`, `useCreateBusStaff()`, `useUpdateBusStaff()`, `useDeleteBusStaff()`. Query key: `['bus-staff']`.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/hooks/useBuses.ts frontend/src/hooks/useRoutes.ts frontend/src/hooks/useBusStaff.ts
git commit -m "feat: add transport React Query hooks (buses, routes, bus-staff)"
```

---

### Task 18: Build Transport Hub Page with Tabs

**Files:**
- Create: `frontend/src/app/(dashboard)/transport/page.tsx`

- [ ] **Step 1: Create the transport hub page**

Build a tabbed page with 3 tabs: Buses | Routes | Staff.

Use URL search params for tab state (`?tab=buses|routes|staff`, default `buses`). Use `useSearchParams` from next/navigation.

Tab implementation: simple div-based tabs with `cn()` for active styling (no external tab component needed — match the existing codebase which doesn't use a tab library):

```typescript
const TABS = ['buses', 'routes', 'staff'] as const;
type Tab = typeof TABS[number];
```

Each tab renders its own DataTable:
- **Buses tab:** columns: Vehicle Reg Number, Routes Assigned (`bus_routes.length`), Actions (View, Edit, Delete). Create button opens Sheet with single field `vehicle_reg_number`.
- **Routes tab:** columns: Starting Point, Ending Point, Distance, Buses Assigned (`bus_routes.length`), Actions. Create button opens Sheet with: starting_point, ending_point, route_distance, route_distance_in (select: km/miles).
- **Staff tab:** columns: Name, Staff Type, License Number, License Expiry, Route Info. Actions: View, Edit, Delete. Create redirects to `/transport/staff?new=true` (Staff form is complex, needs its own Sheet).

Each tab has independent error handling — if one API fails, other tabs still work.

Permission gates: `bus:create`/`bus:update`/`bus:delete` for bus actions, same pattern for routes and staff.

- [ ] **Step 2: Verify in browser**

Navigate to `http://localhost:3000/transport`. Should show 3 tabs, each with its list. Switch tabs via click.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/app/(dashboard)/transport/page.tsx
git commit -m "feat: add transport hub page with buses/routes/staff tabs"
```

---

### Task 19: Build Bus and Route Detail Pages

**Files:**
- Create: `frontend/src/app/(dashboard)/transport/buses/[id]/page.tsx`
- Create: `frontend/src/app/(dashboard)/transport/routes/[id]/page.tsx`

- [ ] **Step 1: Create bus detail page**

Follow event detail page pattern:
- PageHeader: breadcrumbs [Transport, Buses, bus.vehicle_reg_number]
- Info card: Vehicle Reg Number, Created At
- Assigned Routes list: table/list of routes from `bus.bus_routes` (read-only). Show starting_point → ending_point, distance.
- Edit button → opens Sheet (same as transport hub create Sheet, pre-filled)
- Delete button with ConfirmDialog → redirects to `/transport` on success

- [ ] **Step 2: Create route detail page**

Same pattern:
- PageHeader: breadcrumbs [Transport, Routes, route.starting_point → route.ending_point]
- Info card: Starting Point, Ending Point, Distance (with unit)
- Assigned Buses list: from `route.bus_routes` (read-only). Show vehicle_reg_number.
- Edit/Delete buttons

- [ ] **Step 3: Commit**

```bash
git add frontend/src/app/(dashboard)/transport/buses/[id]/page.tsx frontend/src/app/(dashboard)/transport/routes/[id]/page.tsx
git commit -m "feat: add bus and route detail pages with assigned entities"
```

---

### Task 20: Build Bus Staff Detail Page and Form

**Files:**
- Create: `frontend/src/app/(dashboard)/transport/staff/[id]/page.tsx`

- [ ] **Step 1: Create bus staff detail page**

Follow event detail page pattern:
- PageHeader: breadcrumbs [Transport, Staff, staff.name]
- Info card: Name, Gender, Staff Type, License Number, License Expiry, Joining Date
- Address card: street, landmark, city, state, pincode, country
- Assigned Bus-Route card: Show "Bus [reg_number] on Route [start → end]" from `bus_route` relation (read-only)
- Edit/Delete buttons

Bus Staff create/edit uses a Sheet on the transport hub `/transport?tab=staff` page (already built in Task 18). The Sheet form fields:
- name (text), gender (select: MALE/FEMALE/OTHER), staff_type (text), user_id (number input — ideally a user search, but for MVP just a numeric input), bus_route_id (select from bus routes — fetch buses list and flatten `bus_routes` into options labeled "Bus [reg] → Route [start → end]"), license_number (text), license_expiry (date), joining_date (date)
- Address section: city (required), state (required), pincode (required), country (required), street (optional), landmark (optional)

- [ ] **Step 2: Verify in browser**

Navigate to `http://localhost:3000/transport/staff/1`. Should show staff info, address, route assignment.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/app/(dashboard)/transport/staff/[id]/page.tsx
git commit -m "feat: add bus staff detail page"
```

---

### Task 21: Update Sidebar Transport Link

**Files:**
- Modify: `frontend/src/components/organisms/Sidebar.tsx`

- [ ] **Step 1: Update the Transport nav item href**

The sidebar currently points Transport to `/transport` — verify this is correct (it should be, since we built the hub at `/transport`). If it pointed elsewhere, fix it.

- [ ] **Step 2: Verify all navigation works**

Click through: Transport → each tab → detail pages → back. All links should work.

- [ ] **Step 3: Commit (if changes needed)**

```bash
git add frontend/src/components/organisms/Sidebar.tsx
git commit -m "fix: ensure transport sidebar link points to /transport hub"
```

---

### Task 22: Final Verification

- [ ] **Step 1: Test Platform Admin flow**

Login as SUPERADMIN → should redirect to `/platform` → see stats → click Schools → see list with counts → click a school → see detail → toggle is_active → change plan → verify updates

- [ ] **Step 2: Test Notices flow**

Login as School Admin → click Notices → create a notice → edit it → delete it → verify audience filter works

- [ ] **Step 3: Test Transport flow**

Login as School Admin → click Transport → Buses tab → create bus → view detail → Routes tab → create route → view detail → Staff tab → create staff → view detail → verify all CRUD works

- [ ] **Step 4: Test access guards**

SUPERADMIN cannot access `/students`, `/teachers`, etc. (redirected to `/platform`). School Admin cannot access `/platform/*` (redirected to `/`).

- [ ] **Step 5: Final commit**

If any fixes were needed during verification, commit them:
```bash
git add -A
git commit -m "fix: address issues found during final verification"
```
