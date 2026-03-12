# EduSetu Backend Completion Plan

## Instructions for Cursor

You are implementing missing backend APIs for EduSetu — a multi-tenant school management system.

**READ THESE FILES FIRST before writing any code:**
- `CLAUDE.md` (root) — engineering rules (tenant isolation, no N+1, soft deletes, etc.)
- `.claude/CLAUDE.md` — full project context, models, architecture
- `Backend/prisma/schema.prisma` — current database schema
- `Backend/src/permissions/registry.ts` — permission definitions
- `Backend/src/seeds/systemRoles.ts` — role permission assignments

**FOLLOW EXISTING PATTERNS exactly. Reference these files for style:**
- Controller pattern: `Backend/src/controllers/studentControllers.ts`
- Route pattern: `Backend/src/routes/student.ts`
- Validator pattern: `Backend/src/validators/studentValidators.ts`
- Route registration: `Backend/src/routes/index.ts`

---

## MANDATORY RULES (Non-negotiable)

1. Every query MUST filter by `school_id` — no exceptions
2. Every query MUST filter `is_deleted: false`
3. Use `sendResponse()` for all responses
4. Use `APIError` for all errors (constructor: `{ status, message }`)
5. Use `createLog()` inside `$transaction()` for all CREATE/UPDATE/DELETE
6. Use `idParamSchema` from `commonValidators.ts` for all `:id` params
7. Validate all inputs with Zod schemas
8. Cross-resource references must verify they belong to same school
9. Use `requirePermission(PERMISSIONS.X)` middleware — never check role names
10. Add new ENTITY_TYPE enum values in schema for new entities
11. All new models need `is_deleted`, `created_at`, `updated_at`, `deleted_at`
12. Use `z.coerce.number()` for IDs from params/query, `z.coerce.date()` for dates

---

## STEP 1: Attendance System

### 1A. Add Prisma Models

Add to `Backend/prisma/schema.prisma`:

```prisma
enum ATTENDANCE_STATUS {
  PRESENT
  ABSENT
  LEAVE
  SICK
}

enum ATTENDANCE_TYPE {
  STUDENT
  TEACHER
}

model Attendance {
  id          Int               @id @default(autoincrement())
  school_id   Int
  school      School            @relation(fields: [school_id], references: [id])
  date        DateTime          @db.Date
  student_id  Int?
  student     Student?          @relation(fields: [student_id], references: [id])
  teacher_id  Int?
  teacher     Teacher?          @relation(fields: [teacher_id], references: [id])
  type        ATTENDANCE_TYPE
  status      ATTENDANCE_STATUS
  marked_by   Int
  marker      User              @relation("AttendanceMarker", fields: [marked_by], references: [id])
  notes       String?
  is_deleted  Boolean           @default(false)
  created_at  DateTime          @default(now())
  updated_at  DateTime          @updatedAt
  deleted_at  DateTime?

  @@unique([school_id, date, student_id, type])
  @@unique([school_id, date, teacher_id, type])
  @@index([school_id, date])
  @@index([school_id, student_id])
  @@index([school_id, teacher_id])
  @@index([date])
}

model Bus_Attendance {
  id          Int       @id @default(autoincrement())
  school_id   Int
  school      School    @relation(fields: [school_id], references: [id])
  route_id    Int
  route       Route     @relation(fields: [route_id], references: [id])
  student_id  Int
  student     Student   @relation(fields: [student_id], references: [id])
  date        DateTime  @db.Date
  boarded     Boolean   @default(false)
  marked_by   Int
  marker      User      @relation("BusAttendanceMarker", fields: [marked_by], references: [id])
  marked_at   DateTime  @default(now())
  is_deleted  Boolean   @default(false)
  created_at  DateTime  @default(now())
  updated_at  DateTime  @updatedAt
  deleted_at  DateTime?

  @@unique([school_id, route_id, student_id, date])
  @@index([school_id, date])
  @@index([route_id, date])
}
```

**Also update these existing models to add relations:**

In `User` model, add:
```prisma
  attendance_marked    Attendance[]      @relation("AttendanceMarker")
  bus_attendance_marked Bus_Attendance[] @relation("BusAttendanceMarker")
```

In `Student` model, add:
```prisma
  attendances      Attendance[]
  bus_attendances  Bus_Attendance[]
```

In `Teacher` model, add:
```prisma
  attendances Attendance[]
```

In `School` model, add:
```prisma
  attendances      Attendance[]
  bus_attendances  Bus_Attendance[]
```

In `Route` model, add:
```prisma
  bus_attendances Bus_Attendance[]
```

In `ENTITY_TYPE` enum, add:
```prisma
  ATTENDANCE
  BUS_ATTENDANCE
```

After editing schema, run: `npx prisma generate` (do NOT run migrate yet — user will do that)

---

### 1B. Add Permissions

In `Backend/src/permissions/registry.ts`, add inside the PERMISSIONS object:

```typescript
    // Attendance management
    ATTENDANCE_CREATE: 'attendance:create',
    ATTENDANCE_READ: 'attendance:read',
    ATTENDANCE_UPDATE: 'attendance:update',
    ATTENDANCE_LIST: 'attendance:list',

    // Bus attendance
    BUS_ATTENDANCE_CREATE: 'bus_attendance:create',
    BUS_ATTENDANCE_READ: 'bus_attendance:read',
    BUS_ATTENDANCE_LIST: 'bus_attendance:list',
```

---

### 1C. Update System Roles

In `Backend/src/seeds/systemRoles.ts`, update the role permission arrays:

**SCHOOL_ADMIN** — add:
```typescript
PERMISSIONS.ATTENDANCE_CREATE, PERMISSIONS.ATTENDANCE_READ, PERMISSIONS.ATTENDANCE_UPDATE, PERMISSIONS.ATTENDANCE_LIST,
PERMISSIONS.BUS_ATTENDANCE_CREATE, PERMISSIONS.BUS_ATTENDANCE_READ, PERMISSIONS.BUS_ATTENDANCE_LIST,
```

**TEACHER** — add:
```typescript
PERMISSIONS.ATTENDANCE_CREATE, PERMISSIONS.ATTENDANCE_READ, PERMISSIONS.ATTENDANCE_UPDATE, PERMISSIONS.ATTENDANCE_LIST,
```

**BUS_INCHARGE** — add:
```typescript
PERMISSIONS.BUS_ATTENDANCE_CREATE, PERMISSIONS.BUS_ATTENDANCE_READ, PERMISSIONS.BUS_ATTENDANCE_LIST,
```

**PARENT** — add:
```typescript
PERMISSIONS.ATTENDANCE_READ,
PERMISSIONS.BUS_ATTENDANCE_READ,
```

---

### 1D. Create Validators

Create `Backend/src/validators/attendanceValidators.ts`:

```typescript
import { z } from 'zod';

// Single attendance entry (used inside bulk array)
const attendanceEntrySchema = z.object({
    student_id: z.coerce.number().int().positive().optional(),
    teacher_id: z.coerce.number().int().positive().optional(),
    status: z.enum(['PRESENT', 'ABSENT', 'LEAVE', 'SICK']),
    notes: z.string().max(500).optional(),
}).refine(
    data => (data.student_id && !data.teacher_id) || (!data.student_id && data.teacher_id),
    { message: "Provide either student_id or teacher_id, not both" }
);

// Bulk mark attendance (teacher marks whole class)
export const bulkCreateSchema = z.object({
    date: z.coerce.date(),
    type: z.enum(['STUDENT', 'TEACHER']),
    classroom_id: z.coerce.number().int().positive().optional(), // for filtering/validation
    entries: z.array(attendanceEntrySchema).min(1, "At least one entry required").max(200, "Max 200 entries per request"),
});

// Single mark (for corrections)
export const createSchema = z.object({
    date: z.coerce.date(),
    type: z.enum(['STUDENT', 'TEACHER']),
    student_id: z.coerce.number().int().positive().optional(),
    teacher_id: z.coerce.number().int().positive().optional(),
    status: z.enum(['PRESENT', 'ABSENT', 'LEAVE', 'SICK']),
    notes: z.string().max(500).optional(),
}).refine(
    data => (data.student_id && !data.teacher_id) || (!data.student_id && data.teacher_id),
    { message: "Provide either student_id or teacher_id, not both" }
);

export const updateSchema = z.object({
    status: z.enum(['PRESENT', 'ABSENT', 'LEAVE', 'SICK']).optional(),
    notes: z.string().max(500).optional(),
});

export const listSchema = z.object({
    date: z.coerce.date().optional(),
    date_from: z.coerce.date().optional(),
    date_to: z.coerce.date().optional(),
    student_id: z.coerce.number().int().positive().optional(),
    teacher_id: z.coerce.number().int().positive().optional(),
    classroom_id: z.coerce.number().int().positive().optional(),
    type: z.enum(['STUDENT', 'TEACHER']).optional(),
    status: z.enum(['PRESENT', 'ABSENT', 'LEAVE', 'SICK']).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
});

export type BulkCreateInput = z.infer<typeof bulkCreateSchema>;
export type CreateAttendanceInput = z.infer<typeof createSchema>;
export type UpdateAttendanceInput = z.infer<typeof updateSchema>;
```

Create `Backend/src/validators/busAttendanceValidators.ts`:

```typescript
import { z } from 'zod';

const busAttendanceEntrySchema = z.object({
    student_id: z.coerce.number().int().positive(),
    boarded: z.boolean(),
});

// Bulk mark bus attendance (bus staff marks entire route)
export const bulkCreateSchema = z.object({
    date: z.coerce.date(),
    route_id: z.coerce.number().int().positive(),
    entries: z.array(busAttendanceEntrySchema).min(1).max(200),
});

export const listSchema = z.object({
    date: z.coerce.date().optional(),
    route_id: z.coerce.number().int().positive().optional(),
    student_id: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
});

export type BulkBusAttendanceInput = z.infer<typeof bulkCreateSchema>;
```

---

### 1E. Create Controllers

Create `Backend/src/controllers/attendanceControllers.ts`:

**Functions to implement:**
- `show(req, res, next)` — Get single attendance record by ID. Filter by school_id + is_deleted:false. Include student/teacher select (name only).
- `list(req, res, next)` — List attendance with filters (date, date_from/date_to range, student_id, teacher_id, classroom_id, type, status). If classroom_id provided, join through Student.classroom_id. Use pagination if page/limit provided.
- `create(req, res, next)` — Single attendance mark. Verify student/teacher belongs to same school. Use $transaction with createLog. Upsert pattern: if attendance for same (school_id, date, student_id/teacher_id, type) exists, update it instead of erroring.
- `bulkCreate(req, res, next)` — Bulk mark attendance. Validate all student_ids/teacher_ids belong to school. If classroom_id provided, verify all students are in that classroom. Use $transaction. Use Prisma `createMany` with `skipDuplicates: true` for performance, then log once with entity_type ATTENDANCE. For existing records on same date, update them.
- `update(req, res, next)` — Update status/notes of existing attendance record. Verify record belongs to school. Use $transaction with createLog (before_data + after_data).
- `remove(req, res, next)` — Soft delete. Verify belongs to school. Use $transaction with createLog.

**IMPORTANT patterns to follow:**
```typescript
import type { NextFunction, Request, Response } from "express";
import { idParamSchema } from "../validators/commonValidators.js";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { ACTION_TYPE, createLog } from "../utils/logs.js";
import { ENTITY_TYPE } from "@prisma/client";

interface AuthenticatedRequest extends Request {
    user?: { id: number; role: string; schoolId?: number };
}
```
- Always cast: `const user = (req as AuthenticatedRequest).user;`
- Always check: `if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });`
- Always scope queries with: `school_id: user.schoolId, is_deleted: false`

Create `Backend/src/controllers/busAttendanceControllers.ts`:

**Functions to implement:**
- `list(req, res, next)` — List bus attendance with filters (date, route_id, student_id). Include student name and route info. Paginate.
- `bulkCreate(req, res, next)` — Bulk mark boarding. Verify route belongs to school. Verify all students belong to school. Use upsert pattern (same date + route + student = update). Use $transaction with createLog.

---

### 1F. Create Routes

Create `Backend/src/routes/attendance.ts`:

```typescript
import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { createSchema, updateSchema, listSchema, bulkCreateSchema } from '../validators/attendanceValidators.js';
import { validate } from '../middlewares/validate.js';
import { show, list, create, bulkCreate, update, remove } from '../controllers/attendanceControllers.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/:id', isAuth(), requirePermission(PERMISSIONS.ATTENDANCE_READ), validate(idParamSchema, 'params'), show);
router.get('/', isAuth(), requirePermission(PERMISSIONS.ATTENDANCE_LIST), validate(listSchema, 'query'), list);
router.post('/', isAuth(), requirePermission(PERMISSIONS.ATTENDANCE_CREATE), validate(createSchema), create);
router.post('/bulk', isAuth(), requirePermission(PERMISSIONS.ATTENDANCE_CREATE), validate(bulkCreateSchema), bulkCreate);
router.put('/:id', isAuth(), requirePermission(PERMISSIONS.ATTENDANCE_UPDATE), validate(idParamSchema, 'params'), validate(updateSchema), update);
router.delete('/:id', isAuth(), requirePermission(PERMISSIONS.ATTENDANCE_UPDATE), validate(idParamSchema, 'params'), remove);

export default router;
```

Create `Backend/src/routes/busAttendance.ts`:

```typescript
import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { bulkCreateSchema, listSchema } from '../validators/busAttendanceValidators.js';
import { validate } from '../middlewares/validate.js';
import { list, bulkCreate } from '../controllers/busAttendanceControllers.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/', isAuth(), requirePermission(PERMISSIONS.BUS_ATTENDANCE_LIST), validate(listSchema, 'query'), list);
router.post('/bulk', isAuth(), requirePermission(PERMISSIONS.BUS_ATTENDANCE_CREATE), validate(bulkCreateSchema), bulkCreate);

export default router;
```

### 1G. Register Routes

In `Backend/src/routes/index.ts`, add:

```typescript
import attendanceRouter from './attendance.js';
import busAttendanceRouter from './busAttendance.js';

// ... inside the router registrations:
router.use('/attendance', attendanceRouter);
router.use('/bus-attendance', busAttendanceRouter);
```

---

## STEP 2: Exam System (New Model + API)

### 2A. Add Prisma Model

Add to schema:

```prisma
enum EXAM_TYPE {
  UNIT_TEST
  MID_TERM
  FINAL
  QUARTERLY
}

model Exam {
  id             Int       @id @default(autoincrement())
  school_id      Int
  school         School    @relation(fields: [school_id], references: [id])
  name           String
  exam_type      EXAM_TYPE
  academic_year  String
  start_date     DateTime  @db.Date
  end_date       DateTime  @db.Date
  is_deleted     Boolean   @default(false)
  created_at     DateTime  @default(now())
  updated_at     DateTime  @updatedAt
  deleted_at     DateTime?

  student_marks Student_Marks[]

  @@index([school_id])
  @@index([school_id, academic_year])
}
```

**Update `Student_Marks` model** — add exam relation:
```prisma
model Student_Marks {
  id             Int       @id @default(autoincrement())
  exam_id        Int
  exam           Exam      @relation(fields: [exam_id], references: [id])
  subject_id     Int
  subject        Subject   @relation(fields: [subject_id], references: [id])
  student_id     Int
  student        Student   @relation(fields: [student_id], references: [id])
  total_marks    Int
  marks_obtained Int
  percentage     Float
  is_deleted     Boolean   @default(false)
  created_at     DateTime  @default(now())
  updated_at     DateTime  @updatedAt
  deleted_at     DateTime?

  @@unique([exam_id, subject_id, student_id])
  @@index([student_id])
  @@index([exam_id])
  @@index([subject_id])
}
```

Add to `School` model: `exams Exam[]`
Add `EXAM` to `ENTITY_TYPE` enum.
Add `MARKS` to `ENTITY_TYPE` enum (if not present).

### 2B. Add Permissions

In registry.ts:
```typescript
    // Exam management
    EXAM_CREATE: 'exam:create',
    EXAM_READ: 'exam:read',
    EXAM_UPDATE: 'exam:update',
    EXAM_DELETE: 'exam:delete',
    EXAM_LIST: 'exam:list',

    // Marks management
    MARKS_CREATE: 'marks:create',
    MARKS_READ: 'marks:read',
    MARKS_UPDATE: 'marks:update',
    MARKS_DELETE: 'marks:delete',
    MARKS_LIST: 'marks:list',
```

### 2C. Update System Roles

**SCHOOL_ADMIN** — add all exam + marks permissions
**TEACHER** — add: `EXAM_READ, EXAM_LIST, MARKS_CREATE, MARKS_READ, MARKS_UPDATE, MARKS_LIST`
**PARENT** — add: `MARKS_READ`

### 2D. Create Files

Follow the exact same pattern as Step 1:
- `Backend/src/validators/examValidators.ts` — createSchema (name, exam_type, academic_year, start_date, end_date), updateSchema, listSchema (academic_year, exam_type filters)
- `Backend/src/controllers/examControllers.ts` — show, list, create, update, remove (standard CRUD, scope by school_id)
- `Backend/src/routes/exam.ts` — standard CRUD routes with requirePermission
- Register in `Backend/src/routes/index.ts`

---

## STEP 3: Student Marks API (Model exists, needs CRUD layer)

### 3A. Create Files

- `Backend/src/validators/studentMarksValidators.ts`:
  - `createSchema`: exam_id, subject_id, student_id, total_marks, marks_obtained (percentage auto-calculated)
  - `bulkCreateSchema`: exam_id, subject_id, entries[] (student_id, total_marks, marks_obtained) — teacher enters marks for whole class
  - `updateSchema`: total_marks, marks_obtained (both optional)
  - `listSchema`: exam_id, subject_id, student_id, classroom_id filters

- `Backend/src/controllers/studentMarksControllers.ts`:
  - `show` — by ID, scope to school via exam->school_id or subject->class->school_id
  - `list` — filter by exam_id, subject_id, student_id, classroom_id. Include student name, subject name, exam name.
  - `create` — verify exam, subject, student all belong to same school. Auto-calculate percentage. $transaction + createLog.
  - `bulkCreate` — teacher enters marks for multiple students at once. Verify all entities same school. Use createMany with upsert pattern. Auto-calculate percentage for each entry.
  - `update` — verify record's school matches user's school (through exam or subject relation). Recalculate percentage. $transaction + createLog.
  - `remove` — soft delete with audit log.

  **IMPORTANT: To scope marks by school_id**, query through relations since Student_Marks doesn't have direct school_id. Use:
  ```typescript
  where: {
      id,
      is_deleted: false,
      student: { school_id: user.schoolId, is_deleted: false }
  }
  ```

- `Backend/src/routes/studentMarks.ts` — standard CRUD + POST /bulk for bulkCreate
- Register as `/api/marks` in index.ts

---

## STEP 4: Lecture/Timetable API (Model exists, needs CRUD layer)

### 4A. Add Permissions

```typescript
    // Lecture/Timetable management
    LECTURE_CREATE: 'lecture:create',
    LECTURE_READ: 'lecture:read',
    LECTURE_UPDATE: 'lecture:update',
    LECTURE_DELETE: 'lecture:delete',
    LECTURE_LIST: 'lecture:list',
```

**SCHOOL_ADMIN** — add all lecture permissions
**TEACHER** — add: `LECTURE_READ, LECTURE_LIST`

Add `LECTURE` to `ENTITY_TYPE` enum if not present.

### 4B. Create Files

- `Backend/src/validators/lectureValidators.ts`:
  - `createSchema`: classroom_id, teacher_id, subject_id, day_of_week (enum: MON/TUE/WED/THU/FRI/SAT), period_number (1-10)
  - `updateSchema`: all optional
  - `listSchema`: classroom_id, teacher_id, day_of_week filters

- `Backend/src/controllers/lectureControllers.ts`:
  - standard CRUD
  - **School scoping**: Lecture doesn't have school_id directly. Scope through classroom: `classroom: { school_id: user.schoolId }`
  - On create: verify classroom, teacher, subject all belong to same school
  - On create: check for conflict (same classroom + day_of_week + period_number must be unique)

- `Backend/src/routes/lecture.ts` — standard CRUD with requirePermission
- Register as `/api/lecture` in index.ts

---

## STEP 5: Seed Script Enhancement

Update `Backend/src/seeds/` — create a new file `Backend/src/seeds/demoData.ts`:

This should create:
1. A demo school with address
2. A demo admin user (User with SUPERADMIN role) — email: admin@edusetu.com, password: "Admin@123"
3. A school owner user with User_School_Membership (is_owner: true)
4. 3 classrooms (Class 6-A, 7-A, 8-A)
5. 5 teachers assigned to school
6. 2 subjects per classroom (from Subject_Catalog)
7. 10 students per classroom (30 total)
8. 2 parent profiles linked to students
9. 1 bus + 1 route + 1 bus staff
10. 5 notices

Make it idempotent — check before creating, skip if already exists.
Use a single transaction for all creates.
Hash passwords with bcrypt.

Create a runner in `Backend/src/seeds/index.ts`:
```typescript
import { seedSystemRoles } from './systemRoles.js';
import { seedDemoData } from './demoData.js';

async function seed() {
    await seedSystemRoles();
    await seedDemoData();
}

seed().catch(console.error);
```

Add to `package.json` scripts:
```json
"seed": "tsx src/seeds/index.ts"
```

---

## EXECUTION ORDER

Implement in this exact order. After each step, verify it compiles (`npm run build`):

1. Step 1A — Schema changes (Attendance + Bus_Attendance models + relations + enums)
2. Step 2A — Schema changes (Exam model + Student_Marks update)
3. Step 4A — Schema changes (Lecture ENTITY_TYPE)
4. Run `npx prisma generate` once after all schema changes
5. Step 1B + 2B + 4A(permissions) — All permission registry additions
6. Step 1C + 2C + 4A(roles) — All system role updates
7. Step 1D — Attendance validators
8. Step 1E — Attendance controllers
9. Step 1F + 1G — Attendance routes + registration
10. Step 2D — Exam validators + controllers + routes + registration
11. Step 3 — Student Marks validators + controllers + routes + registration
12. Step 4B — Lecture validators + controllers + routes + registration
13. Step 5 — Seed script
14. Final `npm run build` — must compile clean with zero errors

---

## VERIFICATION CHECKLIST

After all steps complete, verify:

- [ ] `npx prisma generate` succeeds
- [ ] `npm run build` compiles with zero errors
- [ ] All new routes registered in index.ts
- [ ] All new permissions exist in registry.ts
- [ ] All system roles updated with new permissions in systemRoles.ts
- [ ] Every controller scopes queries by school_id
- [ ] Every controller checks is_deleted: false
- [ ] Every CREATE/UPDATE/DELETE uses $transaction with createLog
- [ ] Every cross-resource reference validates same school
- [ ] No N+1 queries (no loops with DB calls inside)
- [ ] Bulk operations use createMany or single transaction, not loops
- [ ] ENTITY_TYPE enum has all new values (ATTENDANCE, BUS_ATTENDANCE, EXAM, MARKS, LECTURE)
