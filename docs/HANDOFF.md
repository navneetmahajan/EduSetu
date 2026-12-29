# Handoff: continue from here

Branch: `fix/backend-startup-and-timetable` (based on `kunalkewat`; there is no `main`).

## Done
- Backend starts again (type-only imports, exam validator, Prisma 7 `@prisma/adapter-pg`).
- Sign-in, token check, query validation (Express 5), audit logs and API responses fixed.
- Tenant isolation: users can only read/edit themselves, schools only themselves; platform admin can do both.
- Timetable backend added (models, validators, routes, controller, permissions).
- Frontend loads permissions from `GET /api/user/me/permissions`; the schedule page prefills the saved week.

Checked with a temporary 116-check API script (not in the repo) on a fresh PostgreSQL, plus type checks,
frontend lint and build. The UI has not been clicked through in a browser.

## Setup
1. `npm install` in `Backend/` and in `frontend/`.
2. Copy `Backend/.env.example` to `Backend/.env` and fill it in (needs PostgreSQL).
3. In `Backend/`: `npm run db:push`, `npm run db:generate`, `npm run seed`, `npm run dev`.

The repo has no Prisma migrations (they are git-ignored); the schema is applied with `db:push`.

## Next, in order
1. API and UI to assign a school owner and give members roles. Nothing creates `User_School_Membership`
   or `User_Role` rows today, so only a SUPERADMIN can use the app without editing the database.
   Follow the Owner Rules in `CLAUDE.md`.
2. Refresh-token and logout endpoints. Access tokens last 15 minutes and nothing renews them.
   The refresh cookie path is `/api/auth`, but the user routes are under `/api/user`.
3. Automated tests in the repo, starting with sign-in, tenant isolation and timetable.
