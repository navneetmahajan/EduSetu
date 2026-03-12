# EduSetu — Project Rules & Architecture Context

## GLOBAL ENGINEERING RULES — PROJECT LIFETIME

These rules apply to ALL future changes, refactors, and features in this codebase. No exceptions.

### 1. Security First
- Tenant isolation is mandatory in every query
- Never trust client input
- Authorization must be centralized
- Deny by default
- Prefer 404 over 403 for cross-tenant access

### 2. No N+1 Queries
- No loop-based DB queries
- Use joins / includes / batching
- Measure query count in complex endpoints
- Performance regressions are not acceptable

### 3. Database Efficiency
- Always query with proper indexing in mind
- Avoid full table scans
- Never fetch more columns than needed
- Filter at DB level, never after fetch

### 4. Caching Strategy
- Cache read-heavy, low-volatility data (roles, permissions, plans)
- Do not cache sensitive or ownership-sensitive queries blindly
- Cache invalidation must be explicit and predictable
- Never introduce hidden stale-data bugs

### 5. Readability Over Cleverness
- No "smart" abstractions that reduce clarity
- Avoid premature optimization
- Production debugging must remain simple
- Code should be understandable in 6 months

### 6. No Logic Duplication
- Shared logic must be centralized
- No copy-paste authorization checks
- No repeated validation logic

### 7. Controlled Abstraction
- Do not introduce patterns (factory, builder, DSL, etc.) unless necessary
- Avoid overengineering
- Every abstraction must solve a real scaling problem

### 8. Backward Compatibility
- Refactors must not break APIs silently
- Introduce migrations gradually
- No massive rewrites without staging plan

### 9. Observability
- Log critical flows (auth decisions, subscription blocks, errors)
- Do not swallow errors
- Fail loudly in development, fail safely in production

### 10. Performance Awareness
- Avoid unnecessary JSON transformations
- Avoid deep object cloning
- Avoid heavy synchronous CPU operations
- Keep request latency predictable

### 11. Deterministic Behavior
- No hidden side effects
- No implicit global state mutation
- Functions should be predictable and testable

### 12. Simplicity Rule
- If a simpler solution exists, prefer it
- Do not design for hypothetical scale
- Build for current realistic load

**Goal:** Secure, scalable, readable, maintainable system — not clever code.

---

## AUTHORIZATION ARCHITECTURE

### Model: Hybrid RBAC + ABAC
- RBAC core for MVP (roles → permissions → users)
- ABAC layer activated incrementally (subscription gating, department scoping, data ownership)
- Evaluation engine is a pipeline of pluggable stages — extended, never replaced

### Two-Level Authority
- **Platform Level:** Platform Admin — manages all schools, global config
- **School Level:** School Owner — identity-level flag, NOT a role. Bypasses all RBAC/ABAC within their school

### Owner Rules
- One owner per school (structurally enforced at data layer)
- Owner cannot be deleted or demoted without explicit ownership transfer
- Owner is NOT a role — it is a boolean flag on UserSchoolMembership
- Owner bypasses all permission checks for their school

### Permission Model
- Permissions are atomic: `module:action` format (e.g., `fee:collect`, `bus_route:create`)
- Roles group permissions; users are assigned roles
- NO code should EVER check role names directly — all decisions flow through resolved permissions
- System roles are non-deletable, non-renameable, but extendable per school
- Schools can create fully custom roles
- Multi-role per user supported (permission sets are unioned)

### Permission Evaluation Order
```
Request → Extract (user_id, school_id, required_permission)
  → Is Platform Admin? → Platform rules → Allow/Deny
  → Is School Owner for this school_id? → Allow (bypass)
  → Resolve all roles for (user_id, school_id)
  → Aggregate permissions (union)
  → [ABAC] Subscription gate → Deny if module not in tier
  → [ABAC] Department scope → Deny if out of scope
  → [ABAC] Data ownership → Deny if not owner
  → Permission in set? → Allow / Deny
  → Emit audit event
```

### Tenant Safety
- school_id is MANDATORY in every query and permission check — never optional, never inferred
- A user's permissions in School A have zero visibility in School B
- User identity is global; membership and permissions are school-local

### Conflict Resolution
- Multi-role: Allow-wins (union of permissions)
- ABAC vs RBAC: Deny-overrides (ABAC filters, never grants)
- Subscription gate: Applies to role holders only, never to School Owner

---

## REFACTOR PHASES

### Phase 1 — Safe Refactors (no behavior change)
- Canonicalize role names
- Fix broken validators
- Delete dead permissions.ts
- Add is_deleted to Subject and Parent_Profile

### Phase 2 — Structural Changes
- Fix BOLA: school scope on all show() endpoints
- Add School Owner identity flag
- Introduce UserSchoolMembership table
- Convert hard deletes to soft deletes
- Fix cross-resource school boundary checks
- Scope Route model to school
- Enforce NoticeBoard audience

### Phase 3 — Policy Modularization (Permission Engine)
- Build permission registry (module:action)
- Build evaluation engine (pipeline)
- Build permission middleware (replaces isAuth(ROLE.X))
- Seed system roles
- Add multi-role support

### Phase 4 — Subscription Gating & ABAC
- Subscription gating layer
- Department scoping policy (stub)
- Audit log hardening
