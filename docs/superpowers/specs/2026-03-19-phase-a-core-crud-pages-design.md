# Phase A: Core School Setup Pages — Design Spec

**Date:** 2026-03-19
**Status:** Approved
**Scope:** Students, Teachers, Classrooms, Subjects frontend CRUD pages

---

## 1. Overview

Build the first 4 CRUD module pages for the EduSetu frontend. These are the foundational entities every school needs before daily operations (attendance, marks, fees) can function.

**Modules:** Students, Teachers, Classrooms, Subjects
**Backend:** All 4 modules have complete APIs (5 endpoints each, 20 total)
**Frontend exists:** Auth (login/register), Dashboard shell (sidebar, header, stats), 13 UI components, auth store, API client, permissions hooks, middleware

---

## 2. UI Pattern Decisions

| Pattern | Students & Teachers | Classrooms & Subjects |
|---------|--------------------|-----------------------|
| List | DataTable (full-page, filters, pagination) | DataTable (same) |
| Create/Edit | Dedicated page (`/module/new`, `/module/:id/edit`) | Slide-out sheet |
| Detail/View | Tabbed page (Overview + related data tabs) | Simple info page |

---

## 3. Shared Infrastructure

### 3.1 DataTable Organism

Reusable table component wrapping `@tanstack/react-table` (already installed).

**Props interface:**
- `columns` — TanStack column definitions
- `data` — Row data array
- `totalCount` — Server total for pagination
- `page`, `limit` — Current pagination state
- `onPageChange`, `onLimitChange` — Pagination callbacks
- `searchValue`, `onSearchChange` — Search input
- `filters` — Array of filter configs `{ key, label, options }` rendered as dropdowns
- `onFilterChange` — Filter callback
- `isLoading` — Shows skeleton rows
- `emptyMessage` — Custom empty state text
- `actions` — Row action menu items (permission-gated)

**Built-in features:**
- Server-side pagination with page/limit controls
- Debounced search input (300ms, uses existing `useDebounce` hook)
- Filter dropdown bar
- Column header sorting (visual only — triggers server refetch)
- Loading skeleton (reuses existing `Skeleton` component)
- Empty state
- Row action dropdown (View, Edit, Delete with confirmation)
- Responsive: horizontal scroll on mobile

**File:** `src/components/organisms/DataTable.tsx`

**Sub-components:**
- `src/components/molecules/DataTablePagination.tsx` — page controls + "Showing X of Y"
- `src/components/molecules/DataTableFilters.tsx` — search + filter dropdowns bar
- `src/components/molecules/ConfirmDialog.tsx` — delete confirmation dialog

### 3.2 PageHeader Component

Consistent page header with breadcrumb, title, description, and action button.

**Props:** `title`, `description`, `breadcrumbs: { label, href }[]`, `action?: { label, onClick, permission }`

**File:** `src/components/molecules/PageHeader.tsx`

### 3.3 API Hook Pattern

Each module follows this file structure:

```
src/lib/api/{module}.ts        — Raw API functions (list, get, create, update, delete)
src/hooks/use{Module}.ts       — React Query hooks wrapping API functions
src/lib/validators/{module}.ts — Zod schemas for create/edit forms
```

**React Query conventions:**
- Query keys: `['{module}', 'list', filters]`, `['{module}', 'detail', id]`
- `useQuery` for reads, `useMutation` for writes
- On mutation success: invalidate list query, show toast, navigate
- Stale time: 5 min (uses existing `STALE_TIMES.medium`)

### 3.4 Form Pattern

All forms use React Hook Form + Zod resolver (already installed).

**Shared form utilities:**
- `src/components/molecules/FormField.tsx` — labeled input with error display
- `src/components/molecules/FormSelect.tsx` — labeled select dropdown with error
- `src/components/molecules/FormSection.tsx` — titled card section grouping related fields

---

## 4. Module Specifications

### 4.1 Students

**Route:** `/students`

**List page (`/students`):**
- DataTable columns: Name (avatar + full name), Classroom, Admission No, Gender, Status, Actions
- Filters: Classroom (dropdown from API), Gender (static: Male/Female/Other), Search (name/admission_no)
- Actions: View → `/students/:id`, Edit → `/students/:id/edit`, Delete (confirm dialog)
- "Add Student" button (permission: `student:create`)

**Create page (`/students/new`):**
- Sections:
  1. Personal Information: first_name*, last_name*, middle_name, gender* (select), date_of_birth* (date picker), blood_group
  2. Academic Details: classroom_id* (select from API), admission_number*, bus_id (select from API, optional), admission_date, joining_date
  3. Address*: street, landmark, city*, state*, pincode* (6 digits), country (default "India")
- Note: `school_id` is NOT in the payload — backend derives it from `req.user.schoolId`
- Submit → POST `/api/student/` → toast success → navigate to `/students`
- Cancel → navigate back

**Edit page (`/students/:id/edit`):**
- Same form as create, pre-filled with existing data
- Fetches student on mount via `useStudent(id)`
- Submit → PUT `/api/student/:id`

**Detail page (`/students/:id`):**
- Header card: avatar, name, admission no, classroom, status badge
- Tabs:
  - **Overview** (default): Personal info grid, Address, Quick stats (attendance %, avg marks, fee pending — placeholder for now)
  - **Attendance**: Placeholder tab (will connect in Phase B)
  - **Marks**: Placeholder tab
  - **Fees**: Placeholder tab
  - **Parents**: List parent relationships (from student detail API includes)
- Actions: Edit button, Delete button (permission-gated)

**API:** `src/lib/api/students.ts`
Note: The `get<T>()` helper in `client.ts` already unwraps the `ApiResponse` envelope, so API functions return the inner type directly.
```
studentApi.list(params: { page, limit, name, classroom_id, gender }) → PaginatedData<Student>
studentApi.get(id) → Student (with relations)
studentApi.create(data) → Student
studentApi.update(id, data) → Student
studentApi.delete(id) → void
```

**Hooks:** `src/hooks/useStudents.ts`
```
useStudents(filters) → { data, isLoading, meta }
useStudent(id) → { data, isLoading }
useCreateStudent() → mutation
useUpdateStudent() → mutation
useDeleteStudent() → mutation
```

**Validators:** `src/lib/validators/student.ts`
```
createStudentSchema — Zod schema matching API create payload
updateStudentSchema — Partial of create schema
```

### 4.2 Teachers

**Route:** `/teachers`

**Important:** Teacher is a domain profile linked to a User. The create form requires a `user_id` — meaning the User must exist first. Email/mobile live on the User record, not the Teacher model.

**List page (`/teachers`):**
- DataTable columns: Name (avatar + first_name + last_name), Department, Type (PGT/TGT/NTT badge), Qualification, Actions
- Filters: Search (name only — backend `getAllSchema` only supports `name` filter)
- Note: Backend teacher list does NOT support `type` filter or `page`/`limit` pagination params currently
- Actions: View, Edit, Delete
- "Add Teacher" button (permission: `teacher:create`)

**Create page (`/teachers/new`):**
- Sections:
  1. Link User: user_id* (searchable dropdown of existing Users — required)
  2. Personal Information: first_name*, last_name*, middle_name, gender* (select), joining_date
  3. Professional Details: type* (select: PGT/TGT/NTT), department*, qualification
  4. Address*: street, landmark, city*, state*, pincode* (6 digits), country (default "India")
- Note: `school_id` is in the backend validator but derived from auth context
- Submit → POST `/api/teacher/`

**Edit page (`/teachers/:id/edit`):**
- Same form, pre-filled

**Detail page (`/teachers/:id`):**
- Header card: avatar, name, department, type badge
- Tabs:
  - **Overview**: Personal info, Professional details, Address
  - **Subjects**: List of assigned subjects (from API)
  - **Classes**: Classrooms where teacher is class_teacher or teaches subjects
  - **Attendance**: Placeholder
- Actions: Edit, Delete

**API:** `src/lib/api/teachers.ts`
```
teacherApi.list(params: { name }) → Teacher[]
teacherApi.get(id) → Teacher (with relations)
teacherApi.create(data) → Teacher
teacherApi.update(id, data) → Teacher
teacherApi.delete(id) → void
```

**Hooks/Validators:** Same pattern as students

### 4.3 Classrooms

**Route:** `/classrooms`

**List page (`/classrooms`):**
- DataTable columns: Name (e.g., "10"), Section, Academic Year, Class Teacher, Student Count, Actions
- Filters: Academic Year (dropdown), Search (name)
- Actions: View, Edit, Delete

**Create (slide-out sheet):**
- Fields: name*, section*, room_number*, academic_year* (YYYY-YYYY format), class_teacher_id* (teacher dropdown)
- Opens as right-side Sheet component over list

**Edit (slide-out sheet):**
- Same sheet, pre-filled

**Detail page (`/classrooms/:id`):**
- Simple info page (no tabs)
- Shows: name, section, room number, year, class teacher link
- Sections: Student list (mini table), Assigned subjects list
- Actions: Edit, Delete

### 4.4 Subjects

**Route:** `/subjects`

**List page (`/subjects`):**
- DataTable columns: Subject Name (from catalog), Classroom, Teacher, Passing Marks, Actions
- Filters: class_id (dropdown), teacher_id (dropdown) — matches backend `listSchema`

**Create (slide-out sheet):**
- Fields: subject_catalog_id* (dropdown), class_id* (dropdown), teacher_id* (required — backend enforces), passing_marks*
- Catalog dropdown populated from `/api/subject-catalog/`

**Edit (slide-out sheet):**
- Same sheet, pre-filled

**Detail page (`/subjects/:id`):**
- Simple info page: subject name, code, classroom, teacher, passing marks

---

## 5. Permission Gating

All UI actions are gated by the existing `usePermission()` hook:

| Action | Permission |
|--------|-----------|
| View student list | `student:list` (`PERMISSIONS.STUDENT_LIST`) |
| View student detail | `student:read` (`PERMISSIONS.STUDENT_READ`) |
| Create student | `student:create` (`PERMISSIONS.STUDENT_CREATE`) |
| Edit student | `student:update` (`PERMISSIONS.STUDENT_UPDATE`) |
| Delete student | `student:delete` (`PERMISSIONS.STUDENT_DELETE`) |
| View teacher list | `teacher:list` (`PERMISSIONS.TEACHER_LIST`) |
| View teacher detail | `teacher:read` (`PERMISSIONS.TEACHER_READ`) |
| Create teacher | `teacher:create` (`PERMISSIONS.TEACHER_CREATE`) |
| Edit teacher | `teacher:update` (`PERMISSIONS.TEACHER_UPDATE`) |
| Delete teacher | `teacher:delete` (`PERMISSIONS.TEACHER_DELETE`) |
| View classroom list | `classroom:list` (`PERMISSIONS.CLASSROOM_LIST`) |
| View classroom detail | `classroom:read` (`PERMISSIONS.CLASSROOM_READ`) |
| Create classroom | `classroom:create` (`PERMISSIONS.CLASSROOM_CREATE`) |
| Edit classroom | `classroom:update` (`PERMISSIONS.CLASSROOM_UPDATE`) |
| Delete classroom | `classroom:delete` (`PERMISSIONS.CLASSROOM_DELETE`) |
| View subject list | `subject:list` (`PERMISSIONS.SUBJECT_LIST`) |
| View subject detail | `subject:read` (`PERMISSIONS.SUBJECT_READ`) |
| Create subject | `subject:create` (`PERMISSIONS.SUBJECT_CREATE`) |
| Edit subject | `subject:update` (`PERMISSIONS.SUBJECT_UPDATE`) |
| Delete subject | `subject:delete` (`PERMISSIONS.SUBJECT_DELETE`) |

- Buttons/actions hidden when user lacks permission
- Platform Admin and School Owner bypass all checks (existing hook handles this)

---

## 6. File Structure (new files)

```
src/
├── components/
│   ├── organisms/
│   │   └── DataTable.tsx
│   └── molecules/
│       ├── DataTablePagination.tsx
│       ├── DataTableFilters.tsx
│       ├── ConfirmDialog.tsx
│       ├── PageHeader.tsx
│       ├── FormField.tsx
│       ├── FormSelect.tsx
│       └── FormSection.tsx
├── app/(dashboard)/
│   ├── students/
│   │   ├── page.tsx              (list)
│   │   ├── new/page.tsx          (create form)
│   │   ├── [id]/page.tsx         (detail, tabbed)
│   │   └── [id]/edit/page.tsx    (edit form)
│   ├── teachers/
│   │   ├── page.tsx
│   │   ├── new/page.tsx
│   │   ├── [id]/page.tsx         (detail, tabbed)
│   │   └── [id]/edit/page.tsx
│   ├── classrooms/
│   │   ├── page.tsx              (list + sheet create/edit)
│   │   └── [id]/page.tsx         (simple detail)
│   └── subjects/
│       ├── page.tsx              (list + sheet create/edit)
│       └── [id]/page.tsx         (simple detail)
├── lib/
│   ├── api/
│   │   ├── students.ts
│   │   ├── teachers.ts
│   │   ├── classrooms.ts
│   │   └── subjects.ts
│   └── validators/
│       ├── student.ts
│       ├── teacher.ts
│       ├── classroom.ts
│       └── subject.ts
└── hooks/
    ├── useStudents.ts
    ├── useTeachers.ts
    ├── useClassrooms.ts
    └── useSubjects.ts
```

**Total new files: ~30**

---

## 7. Dependencies

No new npm packages needed. Everything is already installed:
- `@tanstack/react-table` — DataTable
- `react-hook-form` + `@hookform/resolvers` + `zod` — Forms
- `@tanstack/react-query` — Data fetching
- `sonner` — Toast notifications
- `lucide-react` — Icons

---

## 8. Pre-requisite Fix: Middleware Cookie/Token Mismatch

The existing `middleware.ts` checks `request.cookies.get('accessToken')` but the auth flow stores the token in `sessionStorage` (not cookies) and sends it as a `Bearer` header. This means the middleware will redirect authenticated users to `/login` on every server-side navigation.

**Fix:** Update the login flow to also set an `accessToken` cookie (httpOnly: false, since middleware needs to read it) alongside sessionStorage. The cookie is used only by middleware for route protection; the Authorization header remains the source of truth for API calls.

Alternatively, remove the cookie check from middleware and rely purely on client-side redirect from `AuthProvider`. The simpler option.

This must be fixed before any new dashboard pages will work.

---

## 9. Out of Scope

- Real dashboard stats (Phase B)
- Attendance, Marks, Fees tab content (placeholder only — built in later phases)
- Bulk operations (bulk delete, CSV import/export)
- Advanced filters (date range, multi-select)
- Card/grid view toggle (table only for MVP)
