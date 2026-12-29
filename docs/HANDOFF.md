# Handoff: continue from here

Branch: `fix/backend-startup-and-timetable` (based on `kunalkewat`; there is no `main`).

## Done
- Backend starts again (type-only imports, exam validator, Prisma 7 `@prisma/adapter-pg`).
- Sign-in, token check, query validation (Express 5), audit logs and API responses fixed.
- Tenant isolation: users can only read/edit themselves, schools only themselves; platform admin can do both.
- Timetable backend added (models, validators, routes, controller, permissions).
- Frontend loads permissions from `GET /api/user/me/permissions`; the schedule page prefills the saved week.

- School owner and members: `/api/school/:id/members`, `/roles` and `/owner`, with a Members page for schools and a
  members panel on the platform's school page. Users must register first, and sign in again after being added.
  Existing databases need `db:push` and `seed` again (new index, enum value and permissions).

Everything before the members work was checked with a temporary 116-check API script (not in the repo) on a
fresh PostgreSQL; the members work with a similar 68-check script and a browser click-through. Type checks,
frontend lint and build pass. The rest of the UI has not been clicked through in a browser.

## Setup
1. `npm install` in `Backend/` and in `frontend/`.
2. Copy `Backend/.env.example` to `Backend/.env` and fill it in (needs PostgreSQL).
3. In `Backend/`: `npm run db:push`, `npm run db:generate`, `npm run seed`, `npm run dev`.

The repo has no Prisma migrations (they are git-ignored); the schema is applied with `db:push`.

## Next, in order
1. Refresh-token and logout endpoints. Access tokens last 15 minutes and nothing renews them.
   The refresh cookie path is `/api/auth`, but the user routes are under `/api/user`.
2. Automated tests in the repo, starting with sign-in, tenant isolation, members and timetable.

## Known gaps
- No UI to create a school, and no way to create the first SUPERADMIN without editing the database.
- A user in several schools always signs in to the same one; there is no school switch in the API.
- Reloading a `/platform/...` page redirects to `/platform`; the sidebar links `/fees` and `/settings` have no page.
