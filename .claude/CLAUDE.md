# EduSetu — Master Project Context

## WHAT THIS IS
Multi-tenant School Management SaaS — one backend serving multiple schools with strict data isolation.
Each school is a tenant. Users belong to schools via memberships. Permissions are school-local.

**Owner**: Navneet
**Phase**: MVP (backend core done, frontend + AI next)

---

## TECH STACK

### Backend (Built)
- **Runtime**: Node.js + TypeScript (ESM)
- **Framework**: Express 5
- **ORM**: Prisma 7.4
- **Database**: PostgreSQL
- **Auth**: JWT (access 15min + refresh 7d) + bcrypt
- **Validation**: Zod 4
- **Port**: 4200

### Frontend (Planned)
- **Framework**: Next.js 14 (App Router) + TypeScript
- **UI**: shadcn/ui + Tailwind CSS
- **PWA**: next-pwa (offline support, installable)
- **State**: React Query + Zustand
- **Real-time**: Socket.io (transport status only)
- **Deploy**: Vercel

### AI Layer (Planned)
- **Architecture**: RAG (Retrieval Augmented Generation)
- **Vector DB**: Pinecone (namespace per school_id for tenant isolation)
- **Embeddings**: OpenAI text-embedding-3-small
- **LLM**: Claude (claude-sonnet-4) for response generation
- **What gets embedded**: Student profiles, attendance patterns, marks, teacher notes, notices

---

## PROJECT STRUCTURE

```
EduSetu/
├── Backend/
│   ├── src/
│   │   ├── controllers/       # 12 files — CRUD handlers per entity
│   │   ├── routes/            # 14 files — Express route definitions
│   │   ├── middlewares/       # authMiddleware, permissionMiddleware, validate
│   │   ├── validators/        # 14 files — Zod schemas per entity
│   │   ├── permissions/       # registry, engine, auditEmitter
│   │   ├── policies/          # subscriptionPolicy, departmentPolicy (stub)
│   │   ├── seeds/             # systemRoles.ts (4 system roles)
│   │   ├── types/             # express.d.ts, common.ts
│   │   ├── utils/             # prisma, tokenUtils, sendResponse, APIError, errorHandler, logs, paginate, auditRetention
│   │   ├── constants/         # Role constants
│   │   └── server.ts          # Express app entry point
│   ├── prisma/
│   │   └── schema.prisma      # All database models
│   ├── package.json
│   └── tsconfig.json
├── CLAUDE.md                  # Engineering rules & auth architecture (DO NOT MODIFY)
└── .claude/CLAUDE.md          # THIS FILE — master project context
```

---

## DATABASE MODELS (Prisma)

### Core Entities
| Model | Key Fields | Notes |
|-------|-----------|-------|
| **User** | id, email, mobile, role (SUPERADMIN/ADMIN/USER), is_deleted | Global identity, linked to domain profiles |
| **School** | id, name, code, school_type, subscription_plan, created_by, address_id | Tenant root entity |
| **Address** | id, city, state, pincode | Shared by School, Student, Teacher, Parent, BusStaff |
| **Classroom** | id, school_id, name, section, class_teacher_id | Sections within a school |
| **Teacher** | id, school_id, user_id (unique), type (PGT/TGT/NTT), address_id | Domain profile linked to User |
| **Student** | id, school_id, classroom_id, admission_number, bus_id?, address_id | Composite unique: [school_id, admission_number] |
| **Parent_Profile** | id, user_id? (unique), name, occupation, email?, mobile? | Can exist without User account |
| **Parent_Student_Relationship** | parent_profile_id, student_id, school_id, relationship, is_primary | Many-to-many with relationship type |
| **Subject** | id, subject_catalog_id, class_id, teacher_id, passing_marks | Instance of catalog in a class |
| **Subject_Catalog** | id, name, code (unique) | Platform-wide subject definitions |
| **Notice_Board** | id, school_id, title, message, audience, created_by | Audience enum controls visibility |

### Transport
| Model | Key Fields | Notes |
|-------|-----------|-------|
| **Bus** | id, school_id, vehicle_reg_number (unique) | Vehicle record |
| **Route** | id, school_id, starting_point, ending_point, route_distance | Bus route definition |
| **Bus_Routes** | id, bus_id, route_id | Many-to-many: bus ↔ route |
| **Bus_Staff** | id, user_id (unique), school_id, bus_route_id, license_number | Driver/attendant |

### Academic (Partial)
| Model | Key Fields | Notes |
|-------|-----------|-------|
| **Lecture** | id, classroom_id, teacher_id, subject_id, day_of_week, period_number | Timetable entry — **NO API YET** |
| **Student_Marks** | id, subject_id, student_id, total_marks, marks_obtained, percentage | **NO API YET** |

### Authorization
| Model | Key Fields | Notes |
|-------|-----------|-------|
| **App_Role** | id, school_id?, name, permissions[], is_system | System roles have school_id=null |
| **User_School_Membership** | user_id, school_id, is_owner, is_active | Unique: [user_id, school_id] |
| **User_Role** | membership_id, role_id | Links membership to App_Role |
| **Refresh_Token** | id (uuid), token (hashed), user_id, expires_at, revoked_at | Token rotation support |

### Audit
| Model | Key Fields | Notes |
|-------|-----------|-------|
| **Audit_Log** | user_id, school_id, action_type, entity_type, entity_id, before/after_data | Entity change tracking |
| **Auth_Audit_Log** | user_id, school_id, permission, decision, reason | Permission decision logging |
| **Ai_Query_Log** | user_id, school_id, query_text, response_text, tokens_used | **NO IMPLEMENTATION YET** |

### Enums
ROLE, TEACHER_TYPE, SCHOOL_TYPE, SUBSCRIPTION_PLAN, NOTICE_AUDIENCE, STUDENT_PARENT_RELATION, ENTITY_TYPE, GENDER

---

## API ROUTES

All routes prefixed with `/api`. All require `isAuth()` unless noted.

| Route | Endpoints | Auth |
|-------|-----------|------|
| `/api/user` | POST /sign_in, POST /register, GET /, GET /:id, PUT /:id, DELETE /:id | sign_in/register are public |
| `/api/school` | GET /, POST / (platformOnly), GET /:id, PUT /:id, DELETE /:id (platformOnly) | Mixed |
| `/api/student` | GET /, POST /, GET /:id, PUT /:id, DELETE /:id | requirePermission |
| `/api/teacher` | GET /, POST /, GET /:id, PUT /:id, DELETE /:id | requirePermission |
| `/api/classroom` | GET /, POST /, GET /:id, PUT /:id, DELETE /:id | requirePermission |
| `/api/bus` | GET /, POST /, GET /:id, PUT /:id, DELETE /:id | requirePermission |
| `/api/bus-staff` | GET /, POST /, GET /:id, PUT /:id, DELETE /:id | requirePermission |
| `/api/route` | GET /, POST /, GET /:id, PUT /:id, DELETE /:id | requirePermission |
| `/api/parent` | GET /, POST /, GET /:id, PUT /:id | requirePermission |
| `/api/subject` | GET /, POST /, GET /:id, PUT /:id, DELETE /:id | requirePermission |
| `/api/subject-catalog` | GET /, POST /, GET /:id, PUT /:id, DELETE /:id | platformOnly |
| `/api/notice-board` | GET /, POST /, GET /:id, PUT /:id, DELETE /:id | requirePermission |
| `/api/health` | GET /health | Public |

---

## AUTHORIZATION SYSTEM

### Permission Engine Pipeline
```
Request → Extract (user_id, school_id, required_permission)
  → Platform Admin (SUPERADMIN)? → Allow
  → School Owner (is_owner on membership)? → Allow (bypass all)
  → Resolve roles for (user_id, school_id) → union permissions
  → Subscription gate → Deny if module not in plan tier
  → Permission in set? → Allow / Deny
  → Emit audit event
```

### 4 System Roles (seeded, non-deletable)
- **SCHOOL_ADMIN**: Full CRUD on all school entities
- **TEACHER**: Read students, classrooms, subjects, notices
- **BUS_INCHARGE**: Bus/route/bus_staff operations
- **PARENT**: Read-only student + notice access

### Key Rules
- Permissions are `module:action` format (e.g., `student:create`, `bus:read`)
- NEVER check role names in code — always check resolved permissions
- Multi-role: permissions are unioned (allow-wins)
- ABAC layers deny-override (never grant)
- Cross-tenant access returns 404 (not 403)
- school_id is MANDATORY in every query

---

## WHAT IS BUILT vs WHAT IS NEXT

### DONE
- [x] Multi-tenant architecture with school_id isolation
- [x] JWT auth with refresh token rotation
- [x] Full CRUD APIs: School, Student, Teacher, Classroom, Bus, BusStaff, Route, Parent, Subject, SubjectCatalog, NoticeBoard
- [x] Permission engine (RBAC + ABAC pipeline)
- [x] 4 system roles with 40+ atomic permissions
- [x] School Owner identity flag (bypasses all checks)
- [x] Subscription gating (FREE_TRIAL vs PRO)
- [x] Audit logging (entity + auth decisions)
- [x] Soft deletes throughout
- [x] Zod validation on all inputs
- [x] Standardized API responses + error handling

### NOT BUILT — NEXT PRIORITIES
- [ ] **Frontend** — Next.js 14 + shadcn/ui + Tailwind (PWA)
- [ ] **AI/RAG Layer** — Pinecone + OpenAI embeddings + Claude for insights
- [ ] **Attendance System** — No model or API yet (student, teacher, bus attendance)
- [ ] **Lecture API** — Model exists, needs controllers/routes
- [ ] **Student Marks API** — Model exists, needs controllers/routes
- [ ] **ReportCard** — Not in schema yet
- [ ] **Tests** — None exist
- [ ] **Email/Notifications** — Not started

### EXPLICITLY DEFERRED
- Department scoping (stub exists, not implementing now)
- Fee management / payments
- Parent-school messaging
- Government integration
- Staff payroll

---

## ROLE CAPABILITIES (Product Spec)

### School Admin
- Full CRUD on school entities (students, teachers, classrooms, buses, routes, notices)
- Configure roles and assignments
- Monitor dashboards (attendance, academic, transport)
- View audit logs

### Teacher
- Mark attendance for assigned classes
- Enter marks for assigned subjects
- View class rosters and student performance
- Post class-specific notices
- AI queries about class performance

### Parent (Read-Only)
- View own child's attendance, marks, report cards
- View child's bus route and boarding status
- View class notices
- AI queries about child's performance

### Bus Staff (Mobile-First)
- View assigned route and student roster
- Mark boarding attendance
- Update real-time bus status
- Report emergencies

---

## ENGINEERING RULES (Summary — full rules in /CLAUDE.md)

1. **Tenant isolation** — school_id in every query, no exceptions
2. **No N+1** — use joins/includes/batching
3. **Filter at DB** — never fetch then filter in JS
4. **Centralized auth** — permission engine only, no scattered checks
5. **Soft deletes** — is_deleted + deleted_at pattern
6. **404 over 403** — for cross-tenant access
7. **No role name checks** — always use resolved permissions
8. **Audit critical flows** — auth decisions, write operations
9. **Simple over clever** — no premature abstractions

---

## DEVELOPMENT CONVENTIONS

- Controllers follow CRUD pattern: `show`, `list`, `create`, `update`, `remove`
- All validators use Zod with `validate(schema, 'body'|'params'|'query')` middleware
- Responses via `sendResponse(res, statusCode, message, data)`
- Errors via `throw new APIError(message, statusCode)`
- Pagination via `paginate()` utility returning `{ data, meta: { totalCount, totalPages, currentPage, hasNextPage } }`
- Audit logs via `createLog()` utility within transactions
- Permission check: `requirePermission('module:action')` middleware
- Platform-only: `platformOnly()` middleware
