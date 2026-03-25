# Design Spec: Platform Admin Dashboard + Notices + Transport

**Date:** 2026-03-25
**Status:** Approved (post-review v2)
**Scope:** 3 frontend features + backend changes

---

## 1. Platform Admin View

### Problem
SUPERADMIN currently sees school-level pages (Students, Teachers, etc.) which are irrelevant — they manage schools, not school data.

### Solution
Separate routing and sidebar based on `isPlatformAdmin`.

### Routing
- New route group: `(dashboard)/platform/` — SUPERADMIN only
- SUPERADMIN login → redirects to `/platform` (not `/`)
- Non-SUPERADMIN accessing `/platform/*` → redirect to `/`

### Sidebar Behavior
- `isPlatformAdmin === true` → Platform sidebar:
  - Dashboard (`/platform`)
  - Schools (`/platform/schools`)
  - Subject Catalog (`/platform/subject-catalog`)
- `isPlatformAdmin === false` → Current school sidebar (unchanged)

### Pages

#### Platform Dashboard (`/platform`)
- **Stat cards:** Total Schools (active/inactive), Total Students (all schools), Total Teachers (all schools), Schools by Plan (FREE_TRIAL count vs PRO count)
- **Recent registrations table:** Last 10 schools sorted by `created_at` DESC. Columns: Name, Type, Plan, Status, Created At

#### Schools List (`/platform/schools`)
- **DataTable** with columns: Name, Code, Type, Plan, Student Count, Teacher Count, Status (badge), Created At
- **Filters:** school_type, is_active (NOTE: `subscription_plan` filter not supported by backend — omit, or add to backend validator first)
- **Row click** → School detail page
- Uses existing `GET /api/school` (platformOnly) endpoint

#### School Detail (`/platform/schools/[id]`)
- **Info card:** name, code, school_type, email, mobile_number, address (full)
- **Stat cards:** Student count, Teacher count, Classroom count, Bus count
- **Actions (Platform Admin only):**
  - Approve/Deactivate toggle (`is_active` via `PUT /api/school/:id`)
  - Change subscription plan dropdown (`subscription_plan` via `PUT /api/school/:id`)
  - Delete school (soft delete via `DELETE /api/school/:id`, with confirmation dialog)
- **No edit** of school details — that's the school's responsibility

#### Subject Catalog (`/platform/subject-catalog`)
- **List page:** DataTable with Name, Code, Description, Created At. Client-side pagination (catalog is small).
- **Create page:** Form with name, code, description
- **Edit:** Separate page (`/platform/subject-catalog/[id]/edit`)
- Uses existing `GET/POST/PUT/DELETE /api/subject-catalog` (platformOnly) endpoints

### Backend Changes Required

#### 1. New Platform Stats Endpoint
Add `GET /api/school/stats` (platformOnly) returning pre-aggregated counts:
```json
{
  "totalSchools": 45,
  "activeSchools": 40,
  "inactiveSchools": 5,
  "totalStudents": 12500,
  "totalTeachers": 890,
  "schoolsByPlan": { "FREE_TRIAL": 30, "PRO": 15 }
}
```
This avoids loading all schools to compute dashboard cards.

#### 2. School List/Show `_count` Includes
`GET /api/school` (list) and `GET /api/school/:id` (show) need to return aggregate counts:
```
include: {
  _count: {
    select: {
      students: { where: { is_deleted: false } },
      teachers: { where: { is_deleted: false } },
      classrooms: { where: { is_deleted: false } },
      buses: { where: { is_deleted: false } },
    }
  }
}
```

#### 3. Fix `is_active` Guard in School Update
`schoolControllers.ts` `update()` uses `where: { id, is_active: true, is_deleted: false }` — this blocks reactivating a deactivated school. Fix: remove `is_active` from the lookup condition (only check `is_deleted: false`).

#### 4. Add `subscription_plan` Filter to School List (optional)
Add `subscription_plan` to `listSchema` in `schoolValidators.ts` and filter in controller. Not blocking — can ship without it.

#### 5. Security: Platform-Only Guard for Management Actions
Current `PUT /api/school/:id` uses `requirePermission(SCHOOL_UPDATE)`, not `platformOnly()`. This means a SCHOOL_ADMIN with `school:update` could change `is_active` or `subscription_plan`. Two options:
- **Option A:** Add backend validation that only SUPERADMIN can change `is_active` and `subscription_plan` fields
- **Option B:** Frontend-only guard (hide buttons). Acceptable for MVP since school admins have no reason to send these fields.
- **Decision:** Option A preferred. Add field-level check in controller.

---

## 2. Notices (School-Level CRUD)

### Problem
Backend is complete. Sidebar item exists. No frontend pages.

### Pages

#### Notices List (`/notices`)
- **DataTable** with columns: Title, Audience (colored badge), Created By (name), Created At
- **Filter:** audience type dropdown — **only show to ADMIN/SUPERADMIN roles**. Non-admin users see a fixed filtered list (backend enforces `getAllowedAudiences()` server-side, so filter is meaningless for restricted roles).
- **Actions:** Create button, row click → detail
- Uses `GET /api/notice-board` with `?audience=` filter

#### Create Notice (`/notices/new`)
- **Form fields:**
  - Title (text input, required)
  - Message (textarea, required)
  - Audience (select: EVERYONE, ALL_STUDENTS, ALL_TEACHERS, ALL_PARENTS, SPECIFIC_CLASS, SPECIFIC_SECTION)
- Uses `POST /api/notice-board`

#### Notice Detail (`/notices/[id]`)
- Full notice: title, message, audience badge, created by, created at
- **Actions:** Edit button, Delete button (with confirmation)
- Uses `GET /api/notice-board/:id`

#### Edit Notice (`/notices/[id]/edit`)
- Same form as create, pre-filled with existing data
- Uses `PUT /api/notice-board/:id`

### Permissions
- List: `notice:list`
- Read: `notice:read`
- Create: `notice:create`
- Update: `notice:update`
- Delete: `notice:delete`

### Cache Strategy
`PUT` responses return `{ statusCode, message }` with no updated data. React Query hooks must **invalidate** the query cache after mutations, not optimistically update from the response. This pattern applies to all entities in this spec.

---

## 3. Transport (School-Level CRUD)

### Problem
Backend has Bus, Route, BusStaff APIs. Frontend has only bus-attendance page.

### Routing Structure
Single sidebar item "Transport" → `/transport`
Sub-pages:
- `/transport` — hub with tabs (Buses, Routes, Staff)
- `/transport/buses/new`, `/transport/buses/[id]`, `/transport/buses/[id]/edit`
- `/transport/routes/new`, `/transport/routes/[id]`, `/transport/routes/[id]/edit`
- `/transport/staff/new`, `/transport/staff/[id]`, `/transport/staff/[id]/edit`

### Pages

#### Transport Hub (`/transport`)
- **Tab navigation:** Buses | Routes | Staff
- Each tab renders its respective DataTable
- Default tab: Buses
- **Error handling:** Each tab loads independently. If one tab's API fails, show error in that tab only — other tabs remain functional.

#### Buses Tab
- **List columns:** Vehicle Reg Number, Routes Assigned (derived from `bus_routes.length`), Created At
- **Create form:** vehicle_reg_number (text input)
- **Detail page:** Bus info + list of assigned routes (read-only display from `bus_routes` include)
- **Edit form:** vehicle_reg_number
- Uses `GET/POST/PUT/DELETE /api/bus`

#### Routes Tab
- **List columns:** Starting Point, Ending Point, Distance (with unit), Buses Assigned (derived from `bus_routes.length`)
- **Create form:** starting_point, ending_point, route_distance, route_distance_in (km/miles select)
- **Detail page:** Route info + list of assigned buses (read-only display from `bus_routes` include)
- **Edit form:** same fields pre-filled
- Uses `GET/POST/PUT/DELETE /api/route`

#### Bus Staff Tab
- **List columns:** Name, Gender, Staff Type, License Number, License Expiry, Assigned Bus-Route
- **Create form:** name, gender, staff_type, user_id (user select), bus_route_id (**select from Bus_Routes records**, NOT from Route directly — see note below), license_number, license_expiry, joining_date, address fields (street, landmark, city, state, pincode, country)
- **Detail page:** Staff info + address + assigned bus-route details
- **Edit form:** same fields pre-filled
- Uses `GET/POST/PUT/DELETE /api/bus-staff`

### Bus-Route Assignment — DEFERRED

**Problem:** `Bus_Routes` is a join table with no dedicated CRUD endpoint. The bus and route controllers don't handle assignment either.

**Decision for MVP:** Display bus-route relationships as **read-only** on Bus detail and Route detail pages. Assignment must be done via direct DB or a future endpoint.

**Future:** Add `POST /api/bus/:id/routes` and `DELETE /api/bus/:id/routes/:busRouteId` endpoints. Not blocking for initial frontend release.

### BusStaff `bus_route_id` Clarification
`bus_route_id` is a FK to `Bus_Routes` (the junction table), NOT to `Route`. The dropdown in the Bus Staff form must:
1. Fetch all `Bus_Routes` records (via bus list with `bus_routes` include)
2. Display as "Bus [reg_number] → Route [start → end]"
3. Submit the `Bus_Routes.id` as `bus_route_id`

### Permissions
- Buses: `bus:list`, `bus:read`, `bus:create`, `bus:update`, `bus:delete`
- Routes: `route:list`, `route:read`, `route:create`, `route:update`, `route:delete`
- Bus Staff: `bus_staff:list`, `bus_staff:read`, `bus_staff:create`, `bus_staff:update`, `bus_staff:delete`

---

## 4. Shared Patterns

All new pages follow existing frontend conventions:
- **DataTable** component for lists (sorting, filtering, pagination)
- **PageHeader** with title + action buttons
- **Zod + React Hook Form** for form validation
- **React Query** hooks for data fetching/mutations — **invalidate on mutation, never optimistic update from PUT response** (PUT returns no data)
- **usePermission()** for permission gating
- **ConfirmDialog** for destructive actions
- **Consistent styling** with es-primary/es-neutral tokens

---

## 5. Files to Create/Modify

### Backend Changes
- `Backend/src/controllers/schoolControllers.ts` — add `_count` includes, add stats endpoint, fix `is_active` guard, add field-level SUPERADMIN check for `is_active`/`subscription_plan`
- `Backend/src/routes/school.ts` — add `GET /stats` route (platformOnly)
- `Backend/src/validators/schoolValidators.ts` — (optional) add `subscription_plan` filter

### Frontend — New Files
**Platform Admin:**
- `src/app/(dashboard)/platform/page.tsx` — Platform dashboard
- `src/app/(dashboard)/platform/schools/page.tsx` — Schools list
- `src/app/(dashboard)/platform/schools/[id]/page.tsx` — School detail
- `src/app/(dashboard)/platform/subject-catalog/page.tsx` — Catalog list
- `src/app/(dashboard)/platform/subject-catalog/new/page.tsx` — Create catalog
- `src/app/(dashboard)/platform/subject-catalog/[id]/edit/page.tsx` — Edit catalog
- `src/hooks/useSchools.ts` — React Query hooks for school management
- `src/hooks/useSubjectCatalog.ts` — React Query hooks for subject catalog
- `src/lib/api/schools.ts` — API client for schools
- `src/lib/api/subject-catalog.ts` — API client for subject catalog

**Notices:**
- `src/app/(dashboard)/notices/page.tsx` — List
- `src/app/(dashboard)/notices/new/page.tsx` — Create
- `src/app/(dashboard)/notices/[id]/page.tsx` — Detail
- `src/app/(dashboard)/notices/[id]/edit/page.tsx` — Edit
- `src/hooks/useNotices.ts` — React Query hooks
- `src/lib/api/notices.ts` — API client
- `src/lib/validators/notice.ts` — Zod schemas

**Transport:**
- `src/app/(dashboard)/transport/page.tsx` — Hub with tabs
- `src/app/(dashboard)/transport/buses/new/page.tsx`
- `src/app/(dashboard)/transport/buses/[id]/page.tsx`
- `src/app/(dashboard)/transport/buses/[id]/edit/page.tsx`
- `src/app/(dashboard)/transport/routes/new/page.tsx`
- `src/app/(dashboard)/transport/routes/[id]/page.tsx`
- `src/app/(dashboard)/transport/routes/[id]/edit/page.tsx`
- `src/app/(dashboard)/transport/staff/new/page.tsx`
- `src/app/(dashboard)/transport/staff/[id]/page.tsx`
- `src/app/(dashboard)/transport/staff/[id]/edit/page.tsx`
- `src/hooks/useBuses.ts` — React Query hooks
- `src/hooks/useRoutes.ts` — React Query hooks
- `src/hooks/useBusStaff.ts` — React Query hooks
- `src/lib/api/buses.ts` — API client
- `src/lib/api/routes.ts` — API client
- `src/lib/api/bus-staff.ts` — API client
- `src/lib/validators/transport.ts` — Zod schemas

### Frontend — Modified Files
- `src/components/organisms/Sidebar.tsx` — Conditional platform vs school sidebar
- `src/app/(dashboard)/layout.tsx` — Redirect logic for SUPERADMIN
- `src/types/models.ts` — Add types for notices, transport entities, school counts
