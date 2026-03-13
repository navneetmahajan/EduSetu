# Fee Management, Event Calendar & Student Promotions — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add three backend features — fee management (template-based with installments & payments), audience-targeted event calendar, and bulk student promotions with academic year on classrooms.

**Architecture:** All features follow the existing EduSetu controller/route/validator pattern. Fee management introduces 5 new Prisma models. Event calendar adds 1 model reusing `NOTICE_AUDIENCE` enum. Promotions modify the existing Classroom model (add `academic_year`) and add a new controller with no new model. All features enforce `school_id` tenant isolation, soft deletes, audit logging, and permission middleware.

**Tech Stack:** Express 5, TypeScript (ESM), Prisma 7.4, PostgreSQL, Zod 4

**Spec:** `docs/superpowers/specs/2026-03-13-fee-events-promotions-design.md`

**Important pattern notes:**
- **Follow `studentControllers.ts` as reference** — NOT `examControllers.ts` (exam controller has swapped `createLog` args and uses wrong `sendResponse` calling convention)
- **`createLog(data, tx)`** — data object first, transaction client second
- **`sendResponse(res, { statusCode, message, data })`** — takes an options object, NOT positional args

---

## Chunk 1: Schema Migration & Shared Setup

### Task 1: Update Prisma Schema — Enums & All New Models

**Files:**
- Modify: `Backend/prisma/schema.prisma`

- [ ] **Step 1: Add new enums and extend ENTITY_TYPE**

Add after the existing `EXAM_TYPE` enum (around line 486):

```prisma
enum PAYMENT_MODE {
  CASH
  UPI
  BANK_TRANSFER
  CHEQUE
  OTHER
}
```

Add to the existing `ENTITY_TYPE` enum:
```
FEE_TEMPLATE
FEE_PAYMENT
FEE_ASSIGNMENT
EVENT
```

- [ ] **Step 2: Add `academic_year` to Classroom model**

Add field `academic_year String @default("2025-2026")` to the Classroom model after `room_number`.

Add unique constraint and index:
```prisma
@@unique([school_id, name, section, academic_year])
@@index([school_id, academic_year])
```

- [ ] **Step 3: Add all Fee Management models**

Add these models after the existing `Exam` model:

```prisma
model Fee_Template {
  id             Int       @id @default(autoincrement())
  school_id      Int
  school         School    @relation(fields: [school_id], references: [id])
  name           String
  academic_year  String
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
  name         String
  amount       Decimal      @db.Decimal(10, 2)
  is_deleted   Boolean      @default(false)
  created_at   DateTime     @default(now())
  updated_at   DateTime     @updatedAt
  deleted_at   DateTime?

  @@index([template_id])
}

model Fee_Installment {
  id           Int          @id @default(autoincrement())
  template_id  Int
  template     Fee_Template @relation(fields: [template_id], references: [id])
  label        String
  due_date     DateTime     @db.Date
  is_deleted   Boolean      @default(false)
  created_at   DateTime     @default(now())
  updated_at   DateTime     @updatedAt
  deleted_at   DateTime?

  payments     Fee_Payment[]

  @@index([template_id])
  @@index([due_date])
}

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
  school_id       Int
  school          School                 @relation(fields: [school_id], references: [id])
  assignment_id   Int
  assignment      Student_Fee_Assignment @relation(fields: [assignment_id], references: [id])
  installment_id  Int
  installment     Fee_Installment        @relation(fields: [installment_id], references: [id])
  amount_paid     Decimal                @db.Decimal(10, 2)
  payment_date    DateTime               @db.Date
  payment_mode    PAYMENT_MODE
  receipt_number  String?
  remarks         String?
  recorded_by     Int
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

- [ ] **Step 4: Add School_Event model**

```prisma
model School_Event {
  id            Int             @id @default(autoincrement())
  school_id     Int
  school        School          @relation(fields: [school_id], references: [id])
  title         String
  description   String?         @db.Text
  event_date    DateTime        @db.Date
  start_time    String?
  end_time      String?
  is_all_day    Boolean         @default(true)
  audience      NOTICE_AUDIENCE
  classroom_id  Int?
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

- [ ] **Step 5: Add relation fields to existing models**

Add to `Student` model:
```prisma
fee_assignments  Student_Fee_Assignment[]
```

Add to `School` model:
```prisma
fee_templates    Fee_Template[]
fee_assignments  Student_Fee_Assignment[]
fee_payments     Fee_Payment[]
events           School_Event[]
```

Add to `Classroom` model:
```prisma
events  School_Event[]
```

Add to `User` model:
```prisma
events_created  School_Event[]
```

- [ ] **Step 6: Generate Prisma client and verify**

Run: `cd Backend && npx prisma generate`
Expected: Prisma client generated successfully without errors.

Note: Do NOT run `prisma migrate dev` — there is no live database in this project yet. Just verify the schema is valid with `prisma generate`.

- [ ] **Step 7: Commit**

```bash
git add Backend/prisma/schema.prisma
git commit -m "feat: add Prisma models for fee management, events, and promotions

Add Fee_Template, Fee_Component, Fee_Installment, Student_Fee_Assignment,
Fee_Payment, School_Event models. Add academic_year to Classroom.
Add PAYMENT_MODE enum and extend ENTITY_TYPE."
```

---

### Task 2: Register New Permissions

**Files:**
- Modify: `Backend/src/permissions/registry.ts`

- [ ] **Step 1: Add all new permission constants**

Add after the `LECTURE_LIST` entry (before `} as const`):

```typescript
    // Fee template management
    FEE_TEMPLATE_CREATE: 'fee_template:create',
    FEE_TEMPLATE_READ: 'fee_template:read',
    FEE_TEMPLATE_UPDATE: 'fee_template:update',
    FEE_TEMPLATE_DELETE: 'fee_template:delete',
    FEE_TEMPLATE_LIST: 'fee_template:list',

    // Fee assignment
    FEE_ASSIGNMENT_CREATE: 'fee_assignment:create',
    FEE_ASSIGNMENT_READ: 'fee_assignment:read',
    FEE_ASSIGNMENT_LIST: 'fee_assignment:list',
    FEE_ASSIGNMENT_DELETE: 'fee_assignment:delete',

    // Fee payment
    FEE_PAYMENT_CREATE: 'fee_payment:create',
    FEE_PAYMENT_READ: 'fee_payment:read',
    FEE_PAYMENT_UPDATE: 'fee_payment:update',
    FEE_PAYMENT_DELETE: 'fee_payment:delete',
    FEE_PAYMENT_LIST: 'fee_payment:list',

    // Fee reports
    FEE_REPORT_READ: 'fee_report:read',

    // Event calendar
    EVENT_CREATE: 'event:create',
    EVENT_READ: 'event:read',
    EVENT_UPDATE: 'event:update',
    EVENT_DELETE: 'event:delete',
    EVENT_LIST: 'event:list',

    // Student promotions
    PROMOTION_CREATE: 'promotion:create',
    PROMOTION_READ: 'promotion:read',
```

- [ ] **Step 2: Commit**

```bash
git add Backend/src/permissions/registry.ts
git commit -m "feat: register permissions for fee, event, and promotion modules"
```

---

### Task 3: Update System Roles with New Permissions

**Files:**
- Modify: `Backend/src/seeds/systemRoles.ts`

- [ ] **Step 1: Add permissions to SCHOOL_ADMIN**

Add after the `LECTURE_*` permissions line in `SCHOOL_ADMIN`:

```typescript
            // Fee management
            PERMISSIONS.FEE_TEMPLATE_CREATE, PERMISSIONS.FEE_TEMPLATE_READ, PERMISSIONS.FEE_TEMPLATE_UPDATE, PERMISSIONS.FEE_TEMPLATE_DELETE, PERMISSIONS.FEE_TEMPLATE_LIST,
            PERMISSIONS.FEE_ASSIGNMENT_CREATE, PERMISSIONS.FEE_ASSIGNMENT_READ, PERMISSIONS.FEE_ASSIGNMENT_LIST, PERMISSIONS.FEE_ASSIGNMENT_DELETE,
            PERMISSIONS.FEE_PAYMENT_CREATE, PERMISSIONS.FEE_PAYMENT_READ, PERMISSIONS.FEE_PAYMENT_UPDATE, PERMISSIONS.FEE_PAYMENT_DELETE, PERMISSIONS.FEE_PAYMENT_LIST,
            PERMISSIONS.FEE_REPORT_READ,
            // Event calendar
            PERMISSIONS.EVENT_CREATE, PERMISSIONS.EVENT_READ, PERMISSIONS.EVENT_UPDATE, PERMISSIONS.EVENT_DELETE, PERMISSIONS.EVENT_LIST,
            // Promotions
            PERMISSIONS.PROMOTION_CREATE, PERMISSIONS.PROMOTION_READ,
```

- [ ] **Step 2: Add permissions to TEACHER**

Add after the `LECTURE_*` permissions line in `TEACHER`:

```typescript
            // Event calendar (own class only — enforced in controller)
            PERMISSIONS.EVENT_CREATE, PERMISSIONS.EVENT_READ, PERMISSIONS.EVENT_UPDATE, PERMISSIONS.EVENT_DELETE, PERMISSIONS.EVENT_LIST,
```

- [ ] **Step 3: Add permissions to PARENT**

Add after the `MARKS_READ` line in `PARENT`:

```typescript
            // Fee reports (own child only — enforced in controller)
            PERMISSIONS.FEE_REPORT_READ,
            // Event calendar (filtered by audience — enforced in controller)
            PERMISSIONS.EVENT_READ, PERMISSIONS.EVENT_LIST,
```

- [ ] **Step 4: Add permissions to BUS_INCHARGE**

Add after the `BUS_ATTENDANCE_*` line in `BUS_INCHARGE`:

```typescript
            // Event calendar (read-only)
            PERMISSIONS.EVENT_READ, PERMISSIONS.EVENT_LIST,
```

- [ ] **Step 5: Commit**

```bash
git add Backend/src/seeds/systemRoles.ts
git commit -m "feat: assign fee, event, and promotion permissions to system roles"
```

---

### Task 4: Update Classroom Validators for academic_year

**Files:**
- Modify: `Backend/src/validators/classroomValidators.ts`

- [ ] **Step 1: Add academic_year to create and update schemas**

Update `createSchema`:
```typescript
export const createSchema = z.object({
    name: z.string().min(1, "Class name is required").trim(),
    section: z.string().min(1, "Section is required").trim(),
    room_number: z.string().min(1, "Room number is required").trim(),
    academic_year: z.string().regex(/^\d{4}-\d{4}$/, "Academic year must be in YYYY-YYYY format"),
    class_teacher_id: z.coerce.number().int().positive("Class teacher ID must be a positive number"),
});
```

Update `updateSchema`:
```typescript
export const updateSchema = z.object({
    name: z.string().min(1).trim().optional(),
    section: z.string().min(1).trim().optional(),
    room_number: z.string().min(1).trim().optional(),
    academic_year: z.string().regex(/^\d{4}-\d{4}$/).optional(),
    class_teacher_id: z.coerce.number().int().positive().optional(),
});
```

Add `academic_year` filter to `listSchema`:
```typescript
export const listSchema = z.object({
    name: z.string().optional(),
    section: z.string().optional(),
    academic_year: z.string().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});
```

- [ ] **Step 2: Update classroomControllers.ts to pass academic_year**

In `create` handler, add `academic_year: payload.academic_year` to the `prisma.classroom.create` data object.

In `list` handler, add `if (academic_year) _whereCondition.academic_year = academic_year;` to the filter logic.

- [ ] **Step 3: Commit**

```bash
git add Backend/src/validators/classroomValidators.ts Backend/src/controllers/classroomControllers.ts
git commit -m "feat: add academic_year to classroom create/update/list"
```

---

## Chunk 2: Fee Management (Critical)

### Task 5: Fee Template — Validators

**Files:**
- Create: `Backend/src/validators/feeTemplateValidators.ts`

- [ ] **Step 1: Create fee template validators**

```typescript
import { z } from 'zod';

const componentSchema = z.object({
    name: z.string().min(1, "Component name is required").trim(),
    amount: z.coerce.number().positive("Amount must be positive"),
});

const installmentSchema = z.object({
    label: z.string().min(1, "Installment label is required").trim(),
    due_date: z.coerce.date({ message: "Due date must be a valid date" }),
});

export const createSchema = z.object({
    name: z.string().min(1, "Template name is required").trim(),
    academic_year: z.string().regex(/^\d{4}-\d{4}$/, "Academic year must be in YYYY-YYYY format"),
    description: z.string().trim().optional(),
    components: z.array(componentSchema).min(1, "At least one fee component is required"),
    installments: z.array(installmentSchema).min(1, "At least one installment is required"),
});

export const updateSchema = z.object({
    name: z.string().min(1).trim().optional(),
    academic_year: z.string().regex(/^\d{4}-\d{4}$/).optional(),
    description: z.string().trim().optional(),
    is_active: z.boolean().optional(),
    components: z.array(componentSchema).optional(),
    installments: z.array(installmentSchema).optional(),
});

export const listSchema = z.object({
    academic_year: z.string().optional(),
    is_active: z.coerce.boolean().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});
```

- [ ] **Step 2: Commit**

```bash
git add Backend/src/validators/feeTemplateValidators.ts
git commit -m "feat: add Zod validators for fee template"
```

---

### Task 6: Fee Template — Controller

**Files:**
- Create: `Backend/src/controllers/feeTemplateControllers.ts`

- [ ] **Step 1: Create fee template controller**

Follow the exact pattern from `examControllers.ts`. Implement all 5 handlers:

- `show` — findFirst with school_id + is_deleted:false, include components and installments
- `list` — findMany with school_id filter, optional academic_year and is_active filters
- `create` — $transaction: create template + components + installments + audit log. Validate unique [school_id, name, academic_year]
- `update` — $transaction: update template fields, optionally upsert components/installments + audit log
- `remove` — soft delete template + audit log

Key details for `create`:
```typescript
const template = await prisma.$transaction(async (tx) => {
    const created = await tx.fee_Template.create({
        data: {
            school_id: user.schoolId!,
            name: payload.name,
            academic_year: payload.academic_year,
            description: payload.description ?? null,
        }
    });

    // Create components
    await tx.fee_Component.createMany({
        data: payload.components.map(c => ({
            template_id: created.id,
            name: c.name,
            amount: c.amount,
        }))
    });

    // Create installments
    await tx.fee_Installment.createMany({
        data: payload.installments.map(i => ({
            template_id: created.id,
            label: i.label,
            due_date: i.due_date,
        }))
    });

    await createLog({
        entity_id: created.id,
        entity_type: ENTITY_TYPE.FEE_TEMPLATE,
        action_type: ACTION_TYPE.CREATE,
        school_id: user.schoolId!,
        user_id: user.id,
        after_data: created,
    }, tx);

    return created;
});
```

- [ ] **Step 2: Commit**

```bash
git add Backend/src/controllers/feeTemplateControllers.ts
git commit -m "feat: add fee template controller with CRUD operations"
```

---

### Task 7: Fee Template — Route

**Files:**
- Create: `Backend/src/routes/feeTemplate.ts`
- Modify: `Backend/src/routes/index.ts`

- [ ] **Step 1: Create fee template route**

```typescript
import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { createSchema, updateSchema, listSchema } from '../validators/feeTemplateValidators.js';
import { show, list, create, update, remove } from '../controllers/feeTemplateControllers.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/:id', isAuth(), requirePermission(PERMISSIONS.FEE_TEMPLATE_READ), validate(idParamSchema, 'params'), show);
router.get('/', isAuth(), requirePermission(PERMISSIONS.FEE_TEMPLATE_LIST), validate(listSchema, 'query'), list);
router.post('/', isAuth(), requirePermission(PERMISSIONS.FEE_TEMPLATE_CREATE), validate(createSchema), create);
router.put('/:id', isAuth(), requirePermission(PERMISSIONS.FEE_TEMPLATE_UPDATE), validate(idParamSchema, 'params'), validate(updateSchema), update);
router.delete('/:id', isAuth(), requirePermission(PERMISSIONS.FEE_TEMPLATE_DELETE), validate(idParamSchema, 'params'), remove);

export default router;
```

- [ ] **Step 2: Register in routes/index.ts**

Add import: `import feeTemplateRouter from './feeTemplate.js';`
Add route: `router.use('/fee-template', feeTemplateRouter);`

- [ ] **Step 3: Commit**

```bash
git add Backend/src/routes/feeTemplate.ts Backend/src/routes/index.ts
git commit -m "feat: add fee template routes and register in router"
```

---

### Task 8: Fee Assignment — Validators, Controller, Route

**Files:**
- Create: `Backend/src/validators/feeAssignmentValidators.ts`
- Create: `Backend/src/controllers/feeAssignmentControllers.ts`
- Create: `Backend/src/routes/feeAssignment.ts`
- Modify: `Backend/src/routes/index.ts`

- [ ] **Step 1: Create fee assignment validators**

```typescript
import { z } from 'zod';

export const createSchema = z.object({
    student_id: z.coerce.number().int().positive(),
    template_id: z.coerce.number().int().positive(),
});

export const bulkCreateSchema = z.object({
    template_id: z.coerce.number().int().positive(),
    student_ids: z.array(z.coerce.number().int().positive()).min(1).max(200, "Maximum 200 students per bulk assign"),
});

export const listSchema = z.object({
    student_id: z.coerce.number().int().positive().optional(),
    template_id: z.coerce.number().int().positive().optional(),
    classroom_id: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});
```

- [ ] **Step 2: Create fee assignment controller**

Implement handlers:

- `show` — findFirst with school_id + is_deleted:false, include template (with components + installments where is_deleted:false) and payments (where is_deleted:false). Also include student select (id, first_name, last_name, admission_number). Return 404 if not found.
- `list` — findMany with school_id + is_deleted:false, optional filters (student_id, template_id). If classroom_id filter is provided, join through student.classroom_id
- `create` — validate template belongs to school, validate student belongs to school. Create with school_id from JWT. Audit log
- `bulkCreate` — validate template belongs to school, validate all student_ids belong to school. Use `createMany` with `skipDuplicates: true`. Audit log
- `remove` — check no payments exist (count payments where assignment_id and is_deleted:false). If payments exist, throw APIError 409 "Cannot remove assignment with existing payments". Otherwise soft delete + audit log

- [ ] **Step 3: Create fee assignment route**

Same pattern as fee template route, using `FEE_ASSIGNMENT_*` permissions. Add bulk endpoint:
```typescript
router.post('/bulk', isAuth(), requirePermission(PERMISSIONS.FEE_ASSIGNMENT_CREATE), validate(bulkCreateSchema), bulkCreate);
```

- [ ] **Step 4: Register in routes/index.ts**

Add: `import feeAssignmentRouter from './feeAssignment.js';`
Add: `router.use('/fee-assignment', feeAssignmentRouter);`

- [ ] **Step 5: Commit**

```bash
git add Backend/src/validators/feeAssignmentValidators.ts Backend/src/controllers/feeAssignmentControllers.ts Backend/src/routes/feeAssignment.ts Backend/src/routes/index.ts
git commit -m "feat: add fee assignment CRUD with bulk assign support"
```

---

### Task 9: Fee Payment — Validators, Controller, Route

**Files:**
- Create: `Backend/src/validators/feePaymentValidators.ts`
- Create: `Backend/src/controllers/feePaymentControllers.ts`
- Create: `Backend/src/routes/feePayment.ts`
- Modify: `Backend/src/routes/index.ts`

- [ ] **Step 1: Create fee payment validators**

```typescript
import { PAYMENT_MODE } from '@prisma/client';
import { z } from 'zod';

export const createSchema = z.object({
    assignment_id: z.coerce.number().int().positive(),
    installment_id: z.coerce.number().int().positive(),
    amount_paid: z.coerce.number().positive("Amount must be positive"),
    payment_date: z.coerce.date({ message: "Payment date must be a valid date" }),
    payment_mode: z.enum(PAYMENT_MODE),
    receipt_number: z.string().trim().optional(),
    remarks: z.string().trim().optional(),
});

export const updateSchema = z.object({
    amount_paid: z.coerce.number().positive().optional(),
    payment_date: z.coerce.date().optional(),
    payment_mode: z.enum(PAYMENT_MODE).optional(),
    receipt_number: z.string().trim().optional(),
    remarks: z.string().trim().optional(),
});

export const listSchema = z.object({
    student_id: z.coerce.number().int().positive().optional(),
    assignment_id: z.coerce.number().int().positive().optional(),
    installment_id: z.coerce.number().int().positive().optional(),
    from_date: z.coerce.date().optional(),
    to_date: z.coerce.date().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});
```

- [ ] **Step 2: Create fee payment controller**

Implement handlers (show, list, create, update, remove). The `create` handler has critical validation:

```typescript
export const create = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payload = createSchema.parse(req.body);
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        // 1. Validate assignment belongs to this school
        const assignment = await prisma.student_Fee_Assignment.findFirst({
            where: { id: payload.assignment_id, school_id: user.schoolId, is_deleted: false },
        });
        if (!assignment) throw new APIError({ status: 404, message: "Fee assignment not found" });

        // 2. Validate installment exists and belongs to SAME template as assignment
        const installment = await prisma.fee_Installment.findFirst({
            where: { id: payload.installment_id, template_id: assignment.template_id, is_deleted: false },
        });
        if (!installment) throw new APIError({ status: 404, message: "Installment not found for this fee template" });

        // 3. Create payment with school_id from JWT
        const payment = await prisma.$transaction(async (tx) => {
            const created = await tx.fee_Payment.create({
                data: {
                    school_id: user.schoolId!,
                    assignment_id: assignment.id,
                    installment_id: installment.id,
                    amount_paid: payload.amount_paid,
                    payment_date: payload.payment_date,
                    payment_mode: payload.payment_mode,
                    receipt_number: payload.receipt_number ?? null,
                    remarks: payload.remarks ?? null,
                    recorded_by: user.id,
                }
            });

            await createLog({
                entity_id: created.id,
                entity_type: ENTITY_TYPE.FEE_PAYMENT,
                action_type: ACTION_TYPE.CREATE,
                school_id: user.schoolId!,
                user_id: user.id,
                after_data: created,
            }, tx);

            return created;
        });

        sendResponse(res, { statusCode: 201, message: "Payment recorded successfully", data: payment });
    } catch (error) {
        next(error);
    }
};
```

- [ ] **Step 3: Create route and register**

Same pattern. Register as `router.use('/fee-payment', feePaymentRouter);` in index.ts.

- [ ] **Step 4: Commit**

```bash
git add Backend/src/validators/feePaymentValidators.ts Backend/src/controllers/feePaymentControllers.ts Backend/src/routes/feePayment.ts Backend/src/routes/index.ts
git commit -m "feat: add fee payment controller with cross-reference validation"
```

---

### Task 10: Fee Report — Controller & Route

**Files:**
- Create: `Backend/src/controllers/feeReportControllers.ts`
- Create: `Backend/src/routes/feeReport.ts`
- Modify: `Backend/src/routes/index.ts`

- [ ] **Step 1: Create fee report controller**

Three read-only handlers:

**`studentReport`** — GET `/student/:studentId`
- Validate student belongs to school (findFirst with school_id)
- Fetch assignment with template (include components + installments)
- Fetch all payments for that assignment
- Compute per-installment: amount_due (sum of components), amount_paid (sum of payments for that installment), status (PAID/PARTIAL/OVERDUE/PENDING)
- Status logic:
  ```typescript
  const today = new Date();
  if (amountPaid >= amountDue) status = 'PAID';
  else if (amountPaid > 0) status = dueDate < today ? 'OVERDUE' : 'PARTIAL';
  else status = dueDate < today ? 'OVERDUE' : 'PENDING';
  ```

**`classroomReport`** — GET `/classroom/:classroomId`
- Validate classroom belongs to school
- Fetch all students in classroom with their fee assignments + payments
- Aggregate: total_students, total_collected, total_pending, students_with_overdue

**`summaryReport`** — GET `/summary`
- School-wide: total_collected, total_pending, overdue_count (students with at least one overdue installment)

- [ ] **Step 2: Create fee report validators for param schemas**

Create `Backend/src/validators/feeReportValidators.ts`:
```typescript
import { z } from 'zod';

export const studentParamSchema = z.object({
    studentId: z.coerce.number().int().positive("Student ID is required"),
});

export const classroomParamSchema = z.object({
    classroomId: z.coerce.number().int().positive("Classroom ID is required"),
});
```

- [ ] **Step 3: Create route with report-specific paths**

```typescript
import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { validate } from '../middlewares/validate.js';
import { studentParamSchema, classroomParamSchema } from '../validators/feeReportValidators.js';
import { studentReport, classroomReport, summaryReport } from '../controllers/feeReportControllers.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/student/:studentId', isAuth(), requirePermission(PERMISSIONS.FEE_REPORT_READ), validate(studentParamSchema, 'params'), studentReport);
router.get('/classroom/:classroomId', isAuth(), requirePermission(PERMISSIONS.FEE_REPORT_READ), validate(classroomParamSchema, 'params'), classroomReport);
router.get('/summary', isAuth(), requirePermission(PERMISSIONS.FEE_REPORT_READ), summaryReport);

export default router;
```

Register as `router.use('/fee-report', feeReportRouter);`

- [ ] **Step 4: Commit**

```bash
git add Backend/src/controllers/feeReportControllers.ts Backend/src/validators/feeReportValidators.ts Backend/src/routes/feeReport.ts Backend/src/routes/index.ts
git commit -m "feat: add fee report endpoints (student, classroom, summary)"
```

---

## Chunk 3: Event Calendar & Student Promotions

### Task 11: Event Calendar — Validators

**Files:**
- Create: `Backend/src/validators/eventValidators.ts`

- [ ] **Step 1: Create event validators with conditional validation**

```typescript
import { NOTICE_AUDIENCE } from '@prisma/client';
import { z } from 'zod';

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const createSchema = z.object({
    title: z.string().min(1, "Title is required").trim(),
    description: z.string().trim().optional(),
    event_date: z.coerce.date({ message: "Event date must be a valid date" }),
    start_time: z.string().regex(timeRegex, "Time must be in HH:MM format").optional(),
    end_time: z.string().regex(timeRegex, "Time must be in HH:MM format").optional(),
    is_all_day: z.boolean().default(true),
    audience: z.enum(NOTICE_AUDIENCE),
    classroom_id: z.coerce.number().int().positive().optional(),
}).refine((data) => {
    // classroom_id required for class-specific audiences
    if ((data.audience === 'SPECIFIC_CLASS' || data.audience === 'SPECIFIC_SECTION') && !data.classroom_id) {
        return false;
    }
    return true;
}, { message: "classroom_id is required for class-specific events", path: ["classroom_id"] })
.refine((data) => {
    // classroom_id must NOT be provided for non-class audiences
    if (!['SPECIFIC_CLASS', 'SPECIFIC_SECTION'].includes(data.audience) && data.classroom_id) {
        return false;
    }
    return true;
}, { message: "classroom_id is only allowed for class-specific events", path: ["classroom_id"] })
.refine((data) => {
    // start_time/end_time required when not all-day
    if (!data.is_all_day && (!data.start_time || !data.end_time)) {
        return false;
    }
    return true;
}, { message: "start_time and end_time are required for non-all-day events", path: ["start_time"] });

export const updateSchema = z.object({
    title: z.string().min(1).trim().optional(),
    description: z.string().trim().optional(),
    event_date: z.coerce.date().optional(),
    start_time: z.string().regex(timeRegex).optional(),
    end_time: z.string().regex(timeRegex).optional(),
    is_all_day: z.boolean().optional(),
    audience: z.enum(NOTICE_AUDIENCE).optional(),
    classroom_id: z.coerce.number().int().positive().nullable().optional(),
});

export const listSchema = z.object({
    from_date: z.coerce.date().optional(),
    to_date: z.coerce.date().optional(),
    audience: z.enum(NOTICE_AUDIENCE).optional(),
    classroom_id: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});
```

- [ ] **Step 2: Commit**

```bash
git add Backend/src/validators/eventValidators.ts
git commit -m "feat: add event validators with conditional classroom/time validation"
```

---

### Task 12: Event Calendar — Controller & Route

**Files:**
- Create: `Backend/src/controllers/eventControllers.ts`
- Create: `Backend/src/routes/event.ts`
- Modify: `Backend/src/routes/index.ts`

- [ ] **Step 1: Create event controller**

Standard CRUD (show, list, create, update, remove) with:

- `create` — set `created_by` from `req.user.id`, set `school_id` from JWT. If `classroom_id` provided, validate it belongs to same school. **Teacher ABAC check**: if user is not admin/owner, verify audience is `SPECIFIC_CLASS`/`SPECIFIC_SECTION` and classroom is one of their assigned classrooms (class_teacher or has lectures in it)
- `list` — filter by school_id, optional from_date/to_date range, audience, classroom_id
- `show`, `update`, `remove` — standard pattern with school_id check

Teacher ABAC enforcement in create/update/remove:
```typescript
// Check if user is teacher (not admin/owner) trying to create non-class event
// This runs AFTER permission middleware (which only checks RBAC)
const membership = await prisma.user_School_Membership.findFirst({
    where: { user_id: user.id, school_id: user.schoolId, is_active: true },
});
const isAdminOrOwner = membership?.is_owner || false;
// Also check if user has SCHOOL_ADMIN role — simplified: check if they have promotion:create permission
// Alternatively, just check audience constraint for non-owners

if (!isAdminOrOwner) {
    // Teacher — can only create SPECIFIC_CLASS / SPECIFIC_SECTION events
    if (!['SPECIFIC_CLASS', 'SPECIFIC_SECTION'].includes(payload.audience)) {
        throw new APIError({ status: 403, message: "Teachers can only create class-specific events" });
    }
    // Verify teacher is assigned to this classroom
    const teacherProfile = await prisma.teacher.findFirst({
        where: { user_id: user.id, school_id: user.schoolId, is_deleted: false },
    });
    if (!teacherProfile) throw new APIError({ status: 403, message: "Teacher profile not found" });

    const isAssigned = await prisma.classroom.findFirst({
        where: {
            id: payload.classroom_id,
            school_id: user.schoolId,
            is_deleted: false,
            OR: [
                { class_teacher_id: teacherProfile.id },
                { lectures: { some: { teacher_id: teacherProfile.id, is_deleted: false } } },
            ],
        },
    });
    if (!isAssigned) throw new APIError({ status: 403, message: "You can only create events for your assigned classes" });
}
```

- [ ] **Step 2: Create event route**

```typescript
import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { createSchema, updateSchema, listSchema } from '../validators/eventValidators.js';
import { show, list, create, update, remove } from '../controllers/eventControllers.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/:id', isAuth(), requirePermission(PERMISSIONS.EVENT_READ), validate(idParamSchema, 'params'), show);
router.get('/', isAuth(), requirePermission(PERMISSIONS.EVENT_LIST), validate(listSchema, 'query'), list);
router.post('/', isAuth(), requirePermission(PERMISSIONS.EVENT_CREATE), validate(createSchema), create);
router.put('/:id', isAuth(), requirePermission(PERMISSIONS.EVENT_UPDATE), validate(idParamSchema, 'params'), validate(updateSchema), update);
router.delete('/:id', isAuth(), requirePermission(PERMISSIONS.EVENT_DELETE), validate(idParamSchema, 'params'), remove);

export default router;
```

Register as `router.use('/event', eventRouter);`

- [ ] **Step 3: Commit**

```bash
git add Backend/src/controllers/eventControllers.ts Backend/src/routes/event.ts Backend/src/routes/index.ts
git commit -m "feat: add event calendar with audience targeting and teacher ABAC"
```

---

### Task 13: Student Promotions — Validators, Controller, Route

**Files:**
- Create: `Backend/src/validators/promotionValidators.ts`
- Create: `Backend/src/controllers/promotionControllers.ts`
- Create: `Backend/src/routes/promotion.ts`
- Modify: `Backend/src/routes/index.ts`

- [ ] **Step 1: Create promotion validators**

```typescript
import { z } from 'zod';

export const bulkPromoteSchema = z.object({
    source_classroom_id: z.coerce.number().int().positive(),
    target_classroom_id: z.coerce.number().int().positive(),
    student_ids: z.array(z.coerce.number().int().positive()).min(1, "At least one student required"),
});

export const createNextYearSchema = z.object({
    source_academic_year: z.string().regex(/^\d{4}-\d{4}$/, "Must be in YYYY-YYYY format"),
    target_academic_year: z.string().regex(/^\d{4}-\d{4}$/, "Must be in YYYY-YYYY format"),
});

export const previewSchema = z.object({
    source_classroom_id: z.coerce.number().int().positive("Source classroom ID is required"),
});
```

- [ ] **Step 2: Create promotion controller**

Three handlers:

**`preview`** — GET `/preview?source_classroom_id=15`
```typescript
export const preview = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { source_classroom_id } = previewSchema.parse(req.query);
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const sourceClassroom = await prisma.classroom.findFirst({
            where: { id: source_classroom_id, school_id: user.schoolId, is_deleted: false },
            select: { id: true, name: true, section: true, academic_year: true },
        });
        if (!sourceClassroom) throw new APIError({ status: 404, message: "Classroom not found" });

        const students = await prisma.student.findMany({
            where: { classroom_id: source_classroom_id, school_id: user.schoolId, is_deleted: false },
            select: { id: true, admission_number: true, first_name: true, middle_name: true, last_name: true },
        });

        // Suggest target: name + 1, same section, next academic year
        const [startYear] = sourceClassroom.academic_year.split('-').map(Number);
        const targetAcademicYear = `${startYear + 1}-${startYear + 2}`;
        const nextClassName = String(Number(sourceClassroom.name) + 1);

        const suggestedTarget = isNaN(Number(sourceClassroom.name)) ? null :
            await prisma.classroom.findFirst({
                where: {
                    school_id: user.schoolId,
                    name: nextClassName,
                    section: sourceClassroom.section,
                    academic_year: targetAcademicYear,
                    is_deleted: false,
                },
                select: { id: true, name: true, section: true, academic_year: true },
            });

        sendResponse(res, { statusCode: 200, data: { source_classroom: sourceClassroom, students, suggested_target: suggestedTarget } });
    } catch (error) {
        next(error);
    }
};
```

**`createNextYearClassrooms`** — POST `/create-next-year-classrooms`
- Find all classrooms for source_academic_year in school
- For each, check if target year classroom exists (same name, section)
- Create missing ones. Use $transaction. Return list of created classrooms

**`bulkPromote`** — POST `/bulk`
- Validate source + target classrooms belong to school
- Validate source.academic_year !== target.academic_year
- Validate all student_ids are in source classroom + not deleted
- Filter out students already in target (skip silently)
- Update remaining students' classroom_id in $transaction
- Audit log per student (entity_type: STUDENT, action_type: UPDATE)
- Return { promoted_count, skipped_ids }

- [ ] **Step 3: Create promotion route**

```typescript
import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { validate } from '../middlewares/validate.js';
import { bulkPromoteSchema, createNextYearSchema, previewSchema } from '../validators/promotionValidators.js';
import { preview, createNextYearClassrooms, bulkPromote } from '../controllers/promotionControllers.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/preview', isAuth(), requirePermission(PERMISSIONS.PROMOTION_READ), validate(previewSchema, 'query'), preview);
router.post('/create-next-year-classrooms', isAuth(), requirePermission(PERMISSIONS.PROMOTION_CREATE), validate(createNextYearSchema), createNextYearClassrooms);
router.post('/bulk', isAuth(), requirePermission(PERMISSIONS.PROMOTION_CREATE), validate(bulkPromoteSchema), bulkPromote);

export default router;
```

Register as `router.use('/promotion', promotionRouter);`

- [ ] **Step 4: Commit**

```bash
git add Backend/src/validators/promotionValidators.ts Backend/src/controllers/promotionControllers.ts Backend/src/routes/promotion.ts Backend/src/routes/index.ts
git commit -m "feat: add student promotion with bulk promote and classroom cloning"
```

---

### Task 14: Final Verification

- [ ] **Step 1: Verify Prisma schema is valid**

Run: `cd Backend && npx prisma generate`
Expected: No errors

- [ ] **Step 2: Verify TypeScript compiles**

Run: `cd Backend && npx tsc --noEmit`
Expected: No type errors

- [ ] **Step 3: Verify all routes are registered**

Check `Backend/src/routes/index.ts` has these new entries:
- `/fee-template` → feeTemplateRouter
- `/fee-assignment` → feeAssignmentRouter
- `/fee-payment` → feePaymentRouter
- `/fee-report` → feeReportRouter
- `/event` → eventRouter
- `/promotion` → promotionRouter

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "feat: complete fee management, event calendar, and student promotions

Summary:
- Fee Management: template-based fee structures with components, installments,
  assignments, payments, and reports (student/classroom/school-level)
- Event Calendar: audience-targeted school events with teacher ABAC scoping
- Student Promotions: bulk promote with academic_year on classrooms,
  next-year classroom cloning, and suggested target class

New files: 18 (6 controllers, 6 validators, 6 routes)
Modified: schema.prisma, registry.ts, systemRoles.ts, routes/index.ts,
  classroomValidators.ts, classroomControllers.ts"
```
