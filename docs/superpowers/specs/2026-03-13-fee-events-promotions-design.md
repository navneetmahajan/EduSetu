# Design: Fee Management, Event Calendar & Student Promotions
# Date: 2026-03-13
# Status: Reviewed (spec review v2 — all critical/medium issues resolved)
# Priority: Fee Management (Critical), Events (Medium), Promotions (Medium)

---

## 1. Fee Management (Critical)

### Problem Statement
Schools need to track fee collection per student — broken into components (tuition, transport, lab, etc.) and installment periods (quarterly). No online payments — admin records payments offline and tracks paid/pending/overdue status.

### Data Model

#### New Enums

```prisma
enum PAYMENT_MODE {
  CASH
  UPI
  BANK_TRANSFER
  CHEQUE
  OTHER
}
```

Add to existing `ENTITY_TYPE` enum:
```
FEE_TEMPLATE
FEE_PAYMENT
```

#### New Prisma Models

```prisma
model Fee_Template {
  id             Int       @id @default(autoincrement())
  school_id      Int
  school         School    @relation(fields: [school_id], references: [id])
  name           String    // e.g., "Class 10 Fee Structure"
  academic_year  String    // e.g., "2025-2026"
  description    String?
  is_active      Boolean   @default(true)
  is_deleted     Boolean   @default(false)
  created_at     DateTime  @default(now())
  updated_at     DateTime  @updatedAt
  deleted_at     DateTime?

  components     Fee_Component[]
  installments   Fee_Installment[]
  assignments    Student_Fee_Assignment[]

  @@index([school_id])
  @@index([school_id, academic_year])
  @@unique([school_id, name, academic_year])
}

model Fee_Component {
  id           Int          @id @default(autoincrement())
  template_id  Int
  template     Fee_Template @relation(fields: [template_id], references: [id])
  name         String       // e.g., "Tuition", "Transport", "Lab"
  amount       Decimal      @db.Decimal(10, 2) // Use Decimal for financial data, not Float
  is_deleted   Boolean      @default(false)
  created_at   DateTime     @default(now())
  updated_at   DateTime     @updatedAt
  deleted_at   DateTime?

  @@index([template_id])
}

// Note: Fee_Component is NOT independently addressable via API.
// Components are always created/updated/deleted as part of the Fee_Template
// $transaction. Tenant isolation is enforced via template_id → Fee_Template.school_id.

model Fee_Installment {
  id           Int          @id @default(autoincrement())
  template_id  Int
  template     Fee_Template @relation(fields: [template_id], references: [id])
  label        String       // e.g., "Q1 (Apr-Jun)", "Q2 (Jul-Sep)"
  due_date     DateTime     @db.Date
  is_deleted   Boolean      @default(false)
  created_at   DateTime     @default(now())
  updated_at   DateTime     @updatedAt
  deleted_at   DateTime?

  payments     Fee_Payment[]

  @@index([template_id])
  @@index([due_date])
}

// Note: Fee_Installment is referenced by Fee_Payment. Controller MUST validate
// that installment.template_id === assignment.template_id when recording payments.

model Student_Fee_Assignment {
  id           Int          @id @default(autoincrement())
  student_id   Int
  student      Student      @relation(fields: [student_id], references: [id])
  template_id  Int
  template     Fee_Template @relation(fields: [template_id], references: [id])
  school_id    Int
  school       School       @relation(fields: [school_id], references: [id])
  is_deleted   Boolean      @default(false)
  created_at   DateTime     @default(now())
  updated_at   DateTime     @updatedAt
  deleted_at   DateTime?

  payments     Fee_Payment[]

  @@unique([student_id, template_id])
  @@index([school_id])
  @@index([student_id])
  @@index([template_id])
}

model Fee_Payment {
  id              Int                    @id @default(autoincrement())
  school_id       Int                    // Direct school_id for tenant isolation
  school          School                 @relation(fields: [school_id], references: [id])
  assignment_id   Int
  assignment      Student_Fee_Assignment @relation(fields: [assignment_id], references: [id])
  installment_id  Int
  installment     Fee_Installment        @relation(fields: [installment_id], references: [id])
  amount_paid     Decimal                @db.Decimal(10, 2) // Use Decimal for financial data
  payment_date    DateTime               @db.Date
  payment_mode    PAYMENT_MODE
  receipt_number  String?
  remarks         String?
  recorded_by     Int                    // User who recorded the payment
  is_deleted      Boolean                @default(false)
  created_at      DateTime               @default(now())
  updated_at      DateTime               @updatedAt
  deleted_at      DateTime?

  @@index([school_id])
  @@index([assignment_id])
  @@index([installment_id])
  @@index([assignment_id, installment_id])
  @@index([school_id, payment_date])
}
```

#### Relation additions to existing models

```prisma
// Student model — add:
fee_assignments  Student_Fee_Assignment[]

// School model — add:
fee_templates    Fee_Template[]
fee_assignments  Student_Fee_Assignment[]
fee_payments     Fee_Payment[]
```

### API Endpoints

#### Fee Template (`/api/fee-template`)
| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| POST | `/` | `fee_template:create` | Create template with components + installments |
| GET | `/` | `fee_template:list` | List templates (filter: academic_year, is_active) |
| GET | `/:id` | `fee_template:read` | Get template with components + installments |
| PUT | `/:id` | `fee_template:update` | Update template details |
| DELETE | `/:id` | `fee_template:delete` | Soft delete template |

**Create request shape:**
```json
{
  "name": "Class 10 Fee Structure",
  "academic_year": "2025-2026",
  "description": "Annual fee for Class 10",
  "components": [
    { "name": "Tuition", "amount": 5000 },
    { "name": "Transport", "amount": 2000 },
    { "name": "Lab", "amount": 1500 }
  ],
  "installments": [
    { "label": "Q1 (Apr-Jun)", "due_date": "2025-06-30" },
    { "label": "Q2 (Jul-Sep)", "due_date": "2025-09-30" },
    { "label": "Q3 (Oct-Dec)", "due_date": "2025-12-31" },
    { "label": "Q4 (Jan-Mar)", "due_date": "2026-03-31" }
  ]
}
```

**Key behavior:**
- Template + components + installments created in single `$transaction`
- `total_per_installment` = sum of all component amounts
- `total_annual` = total_per_installment * number of installments
- These are computed fields, not stored

#### Fee Assignment (`/api/fee-assignment`)
| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| POST | `/` | `fee_assignment:create` | Assign template to a student |
| POST | `/bulk` | `fee_assignment:create` | Bulk assign template to multiple students (e.g., entire class) |
| GET | `/` | `fee_assignment:list` | List assignments (filter: student_id, template_id, classroom_id) |
| GET | `/:id` | `fee_assignment:read` | Get single assignment with template + payment summary |
| DELETE | `/:id` | `fee_assignment:delete` | Soft delete assignment (only if no payments exist) |

**Bulk assign request:**
```json
{
  "template_id": 5,
  "student_ids": [101, 102, 103, 104]
}
```

**Key behavior:**
- Bulk assign supports up to 200 students per request
- Skip duplicates silently (idempotent)
- school_id validated from JWT, not client input

#### Fee Payment (`/api/fee-payment`)
| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| POST | `/` | `fee_payment:create` | Record a payment |
| GET | `/` | `fee_payment:list` | List payments (filter: student_id, installment_id, date range) |
| GET | `/:id` | `fee_payment:read` | Get payment detail |
| PUT | `/:id` | `fee_payment:update` | Update payment (correction) |
| DELETE | `/:id` | `fee_payment:delete` | Soft delete (void payment) |

**Record payment request:**
```json
{
  "assignment_id": 42,
  "installment_id": 7,
  "amount_paid": 8500,
  "payment_date": "2025-07-15",
  "payment_mode": "UPI",
  "receipt_number": "RCP-2025-001",
  "remarks": "Paid via PhonePe"
}
```

**Critical validation rules:**
1. Assignment must belong to `req.user.schoolId`
2. **`assignment.template_id === installment.template_id`** — prevents linking payment to installment from a different template/school
3. `school_id` on Fee_Payment is set from `req.user.schoolId`, never from client input
4. `recorded_by` is set from `req.user.id`
```

#### Fee Report (`/api/fee-report`)
| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| GET | `/student/:studentId` | `fee_report:read` | Per-student fee summary (all installments, paid/pending) |
| GET | `/classroom/:classroomId` | `fee_report:read` | Class-wide collection summary |
| GET | `/summary` | `fee_report:read` | School-level overview (total collected, total pending, overdue count) |

**Student report response:**
```json
{
  "student": { "id": 101, "name": "Aarav Sharma", "classroom": "10-A" },
  "template": { "id": 5, "name": "Class 10 Fee Structure" },
  "total_annual": 34000,
  "total_paid": 17000,
  "total_pending": 17000,
  "installments": [
    {
      "label": "Q1 (Apr-Jun)",
      "due_date": "2025-06-30",
      "amount_due": 8500,
      "amount_paid": 8500,
      "status": "PAID",
      "payments": [{ "amount": 8500, "date": "2025-06-15", "mode": "UPI", "receipt": "RCP-001" }]
    },
    {
      "label": "Q2 (Jul-Sep)",
      "due_date": "2025-09-30",
      "amount_due": 8500,
      "amount_paid": 8500,
      "status": "PAID",
      "payments": [{ "amount": 8500, "date": "2025-07-15", "mode": "CASH", "receipt": "RCP-002" }]
    },
    {
      "label": "Q3 (Oct-Dec)",
      "due_date": "2025-12-31",
      "amount_due": 8500,
      "amount_paid": 0,
      "status": "OVERDUE",
      "payments": []
    },
    {
      "label": "Q4 (Jan-Mar)",
      "due_date": "2026-03-31",
      "amount_due": 8500,
      "amount_paid": 0,
      "status": "PENDING",
      "payments": []
    }
  ]
}
```

**Status logic (computed, not stored):**
- `PAID` — amount_paid >= amount_due
- `PARTIAL` — amount_paid > 0 but < amount_due
- `OVERDUE` — amount_paid < amount_due AND due_date < today
- `PENDING` — amount_paid < amount_due AND due_date >= today

### RBAC Matrix

| Action | Platform Admin | School Owner | School Admin | Teacher | Parent |
|--------|:---:|:---:|:---:|:---:|:---:|
| Manage templates | - | Y | Y | - | - |
| Assign to students | - | Y | Y | - | - |
| Record payments | - | Y | Y | - | - |
| View reports (all) | - | Y | Y | - | - |
| View own child fee | - | - | - | - | Y (read-only) |

### Tenant Isolation
- `Fee_Template.school_id` — filtered in every query
- `Student_Fee_Assignment.school_id` — direct school_id for fast tenant-scoped queries
- `Fee_Payment.school_id` — direct school_id field, set from JWT, filtered in every query
- `Fee_Component` / `Fee_Installment` — no direct school_id (not independently addressable via API; always accessed through template)
- **Cross-reference validation**: when recording payment, controller MUST verify `assignment.template_id === installment.template_id` to prevent cross-template/cross-school linkage
- Parent access: only their own child's data via `parent_student_relationship` check in controller. Parent with `fee_report:read` can only access `/fee-report/student/:studentId` where studentId is their linked child

---

## 2. Event Calendar

### Problem Statement
Schools need to publish events (holidays, PTMs, annual day, sports day) targeted to specific audiences — all school, specific classes, teachers only, parents only. Simple and easy to use.

### Data Model

#### New Prisma Model

```prisma
model School_Event {
  id            Int             @id @default(autoincrement())
  school_id     Int
  school        School          @relation(fields: [school_id], references: [id])
  title         String
  description   String?         @db.Text
  event_date    DateTime        @db.Date
  start_time    String?         // "09:00" — nullable for all-day events
  end_time      String?         // "14:00"
  is_all_day    Boolean         @default(true)
  audience      NOTICE_AUDIENCE // Reuse existing enum
  classroom_id  Int?            // Only when audience = SPECIFIC_CLASS or SPECIFIC_SECTION
  classroom     Classroom?      @relation(fields: [classroom_id], references: [id])
  created_by    Int
  creator       User            @relation(fields: [created_by], references: [id])
  is_deleted    Boolean         @default(false)
  created_at    DateTime        @default(now())
  updated_at    DateTime        @updatedAt
  deleted_at    DateTime?

  @@index([school_id])
  @@index([school_id, event_date])
  @@index([school_id, classroom_id])
  @@index([audience])
}
```

Add `EVENT` to `ENTITY_TYPE` enum.

#### Relation additions

```prisma
// School model — add:
events  School_Event[]

// Classroom model — add:
events  School_Event[]

// User model — add:
events_created  School_Event[]
```

### API Endpoints (`/api/event`)

| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| POST | `/` | `event:create` | Create event |
| GET | `/` | `event:list` | List events (filter: date range, audience, classroom_id) |
| GET | `/:id` | `event:read` | Get event detail |
| PUT | `/:id` | `event:update` | Update event |
| DELETE | `/:id` | `event:delete` | Soft delete |

**Create request:**
```json
{
  "title": "Annual Sports Day",
  "description": "Inter-house sports competition",
  "event_date": "2025-12-15",
  "start_time": "09:00",
  "end_time": "14:00",
  "is_all_day": false,
  "audience": "EVERYONE",
  "classroom_id": null
}
```

**List filter params:**
- `from_date` / `to_date` — date range (default: current month)
- `audience` — filter by audience type
- `classroom_id` — filter class-specific events

**Key behavior:**
- `classroom_id` required when audience is `SPECIFIC_CLASS` or `SPECIFIC_SECTION`
- `classroom_id` must be null when audience is `EVERYONE`, `ALL_STUDENTS`, `ALL_TEACHERS`, `ALL_PARENTS`
- Validation enforces this in Zod schema using `.refine()`
- `start_time`/`end_time` required when `is_all_day` is false
- `start_time`/`end_time` format: `HH:MM` (24-hour) — Zod validates with `.regex(/^([01]\d|2[0-3]):[0-5]\d$/)`

### RBAC Matrix

| Action | Platform Admin | School Owner | School Admin | Teacher | Parent |
|--------|:---:|:---:|:---:|:---:|:---:|
| Create/Edit/Delete | - | Y | Y | Y (own class only) | - |
| View events | - | Y | Y | Y | Y (filtered by audience) |

### Tenant Isolation
- `School_Event.school_id` — filtered in every query
- Parent sees only events with matching audience (EVERYONE, ALL_PARENTS, or their child's class)
- Teacher sees EVERYONE, ALL_TEACHERS, and their assigned class events

---

## 3. Student Promotions

### Problem Statement
At year-end, admin needs to move students from one class to the next. Bulk operation with select-all + uncheck for exceptions. Academic year tracked on Classroom to prevent collision.

### Data Model Changes

#### Modify existing Classroom model

Add `academic_year` field:

```prisma
model Classroom {
  id               Int       @id @default(autoincrement())
  school_id        Int
  school           School    @relation(fields: [school_id], references: [id])
  name             String    // "10"
  section          String    // "A"
  room_number      String
  academic_year    String    // NEW: "2025-2026"
  class_teacher_id Int
  class_teacher    Teacher   @relation("ClassTeacher", fields: [class_teacher_id], references: [id])
  is_deleted       Boolean   @default(false)
  created_at       DateTime  @default(now())
  updated_at       DateTime  @updatedAt
  deleted_at       DateTime?

  // ... existing relations unchanged
}
```

Update unique constraint:
```prisma
@@unique([school_id, name, section, academic_year])  // Allows "10-A" in 2025-26 AND 2026-27
@@index([school_id, academic_year])
```

**Migration strategy for existing data:**
- `academic_year` is a new required field on an existing table
- Migration: add column with default value `'2025-2026'` first, then remove default
- All existing classrooms get backfilled to `'2025-2026'`
- SQL: `ALTER TABLE "Classroom" ADD COLUMN "academic_year" TEXT NOT NULL DEFAULT '2025-2026';`
- After backfill, add the unique constraint

Add `PROMOTION` to `ENTITY_TYPE` enum.

### API Endpoints (`/api/promotion`)

| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| POST | `/bulk` | `promotion:create` | Bulk promote selected students |
| POST | `/create-next-year-classrooms` | `promotion:create` | Clone current year's classrooms for next academic year |
| GET | `/preview` | `promotion:read` | Preview: list students in source class for selection |

#### Create Next Year Classrooms

```json
// POST /api/promotion/create-next-year-classrooms
{
  "source_academic_year": "2025-2026",
  "target_academic_year": "2026-2027"
}
```

**Behavior:**
- Finds all active (non-deleted) classrooms for source year in the school
- Creates matching classrooms for target year (same name, section, room_number, class_teacher_id)
- Skips if target year classrooms already exist (idempotent)
- Returns list of created classrooms

#### Preview (GET /api/promotion/preview)

```
Query params: ?source_classroom_id=15
```

**Response:**
```json
{
  "source_classroom": { "id": 15, "name": "10", "section": "A", "academic_year": "2025-2026" },
  "students": [
    { "id": 101, "admission_number": "ADM-001", "first_name": "Aarav", "last_name": "Sharma" },
    { "id": 102, "admission_number": "ADM-002", "first_name": "Priya", "last_name": "Patel" }
  ],
  "suggested_target": { "id": 28, "name": "11", "section": "A", "academic_year": "2026-2027" }
}
```

**`suggested_target` logic:**
- Find classroom in same school where `name` = source `name` + 1, same `section`, target academic year
- e.g., Source "10-A (2025-2026)" → suggests "11-A (2026-2027)"
- If not found, `suggested_target` is null — admin picks manually

#### Bulk Promote

```json
// POST /api/promotion/bulk
{
  "source_classroom_id": 15,
  "target_classroom_id": 28,
  "student_ids": [101, 102, 103, 104, 105]
}
```

**Behavior:**
- Validates source and target classrooms belong to same school (`req.user.schoolId`)
- Validates source and target are in **different academic years** (prevents same-year transfers via this endpoint)
- Validates all student_ids are in source classroom and not deleted
- Updates `classroom_id` to target for all selected students in single `$transaction`
- Audit log: one entry per student (`entity_type: STUDENT`, `action_type: UPDATE`, before_data: `{ classroom_id: old }`, after_data: `{ classroom_id: new }`)
- Students already in target class are skipped silently (idempotent)
- Returns count of promoted students and list of skipped student_ids

### RBAC Matrix

| Action | Platform Admin | School Owner | School Admin | Teacher | Parent |
|--------|:---:|:---:|:---:|:---:|:---:|
| Create next year classrooms | - | Y | Y | - | - |
| Preview students | - | Y | Y | - | - |
| Bulk promote | - | Y | Y | - | - |

### Tenant Isolation
- Source and target classrooms must belong to `req.user.schoolId`
- All student_ids validated against source classroom's school_id
- No cross-school promotion possible

---

## 4. New Permissions Summary

```typescript
// Fee Management
FEE_TEMPLATE_CREATE: 'fee_template:create',
FEE_TEMPLATE_READ: 'fee_template:read',
FEE_TEMPLATE_UPDATE: 'fee_template:update',
FEE_TEMPLATE_DELETE: 'fee_template:delete',
FEE_TEMPLATE_LIST: 'fee_template:list',

FEE_ASSIGNMENT_CREATE: 'fee_assignment:create',
FEE_ASSIGNMENT_READ: 'fee_assignment:read',
FEE_ASSIGNMENT_LIST: 'fee_assignment:list',
FEE_ASSIGNMENT_DELETE: 'fee_assignment:delete',

FEE_PAYMENT_CREATE: 'fee_payment:create',
FEE_PAYMENT_READ: 'fee_payment:read',
FEE_PAYMENT_UPDATE: 'fee_payment:update',
FEE_PAYMENT_DELETE: 'fee_payment:delete',
FEE_PAYMENT_LIST: 'fee_payment:list',

FEE_REPORT_READ: 'fee_report:read',

// Event Calendar
EVENT_CREATE: 'event:create',
EVENT_READ: 'event:read',
EVENT_UPDATE: 'event:update',
EVENT_DELETE: 'event:delete',
EVENT_LIST: 'event:list',

// Promotions
PROMOTION_CREATE: 'promotion:create',
PROMOTION_READ: 'promotion:read',
```

## 5. System Roles Updates

### SCHOOL_ADMIN — gets all new permissions
### TEACHER — gets: EVENT_CREATE, EVENT_READ, EVENT_UPDATE, EVENT_DELETE, EVENT_LIST
**Teacher event scoping (ABAC enforcement in controller):** Teachers can only create/update/delete events where `audience` is `SPECIFIC_CLASS` or `SPECIFIC_SECTION` AND `classroom_id` is one of their assigned classrooms (classrooms where they are class_teacher or have lectures). School-wide events (EVERYONE, ALL_STUDENTS, etc.) can only be created by School Admin / Owner.
### PARENT — gets: FEE_REPORT_READ (own child only), EVENT_READ, EVENT_LIST
### BUS_INCHARGE — gets: EVENT_READ, EVENT_LIST

---

## 6. UX Principles (applies to all features)

Since the user emphasized easy-to-learn UX:

1. **Sensible defaults** — pre-fill academic year, suggest next class for promotion, default to quarterly installments
2. **Bulk operations** — select-all with individual uncheck (promotions, fee assignments)
3. **Status at a glance** — color-coded badges: green (PAID), yellow (PARTIAL), red (OVERDUE), grey (PENDING)
4. **Minimal clicks** — create template with components + installments in one form, not three separate screens
5. **Confirmation before destructive actions** — "Promote 45 students from 10-A to 11-A?" with student list preview
6. **Smart filters** — fee reports filterable by class, student, date range, payment status
7. **Mobile-friendly** — all tables horizontally scrollable, cards on small screens

---

## 7. Edge Cases

### Fee Management
1. Student transfers mid-year → admin manually adjusts assignment (remove old, add new with partial)
2. Partial payment → system tracks amount_paid vs amount_due per installment
3. Overpayment → allowed (amount_paid > amount_due), shows as credit
4. Template update rules:
   - Template name, description, academic_year: always updatable
   - Components: can add new ones. Existing components can be updated (name, amount) or soft-deleted only if no payments reference their template's installments. This is a safety check — don't silently change amounts on already-paid installments.
   - Installments: can add new ones. Existing installments can update label/due_date. Cannot delete an installment that has payments.
   - All updates are audit logged with before/after data
5. Duplicate receipt number → allowed across schools (unique only within school would need extra logic — skip for MVP)
6. Fee_Assignment delete: only allowed if no payments exist for that assignment. If payments exist, return 409 with message "Cannot remove assignment with existing payments"

### Event Calendar
1. Past-date events → allowed (for record-keeping)
2. Overlapping events → allowed (school can have sports day + PTM same day)
3. Class deleted → events with that classroom_id still visible but classroom shows as archived

### Promotions
1. Student already in target class → skip with warning (idempotent)
2. Source class has 0 students → return empty preview, block bulk promote
3. Target class doesn't exist yet → admin must create next year classrooms first
4. Promoting to same academic year → blocked by validation (target must be different year)
5. Class name not numeric (e.g., "Nursery", "LKG", "UKG") → no auto-suggestion for target, admin picks manually
